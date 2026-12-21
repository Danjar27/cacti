import type { Extension } from '@codemirror/state';
import { EditorView, GutterMarker, gutter, ViewPlugin } from '@codemirror/view';
import type { BlameLine } from '../bindings/BlameLine';

const DAY = 86400;
const LANES = 8;

/** Compact age: now, 5m, 3h, 2d, 3w, 4mo, 2y. */
export function ago(time: number, now = Date.now() / 1000) {
	const s = Math.max(0, now - time);
	const steps: [number, string][] = [
		[365 * DAY, 'y'],
		[30 * DAY, 'mo'],
		[7 * DAY, 'w'],
		[DAY, 'd'],
		[3600, 'h'],
		[60, 'm'],
	];
	const hit = steps.find(([n]) => s >= n);
	return hit ? `${Math.floor(s / hit[0])}${hit[1]}` : 'now';
}

/** Bar strength by age: brightest this week, faintest after half a year. */
const strength = (time: number) => {
	const days = (Date.now() / 1000 - time) / DAY;
	const cut = [7, 30, 180].findIndex((d) => days < d);
	return [90, 60, 35][cut] ?? 15;
};

const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0].toUpperCase())
		.join('');

const lane = (name: string) => [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0) % LANES;

type Run = { line: BlameLine; start: number; end: number };

/** The label of a run: avatar on the left, age on the right. Also used for the pinned copy. */
function label(run: Run) {
	const b = run.line;
	const el = document.createElement('div');
	el.className = 'cm-blame-label';
	const av = el.appendChild(document.createElement('span'));
	av.className = 'cm-blame-av';
	av.textContent = b.committed ? initials(b.author) : '+';
	av.style.background = b.committed ? `var(--color-lane-${lane(b.author) + 1})` : 'var(--color-warn)';
	const age = el.appendChild(document.createElement('span'));
	age.className = 'cm-blame-age';
	age.textContent = b.committed ? ago(b.time) : 'now';
	return el;
}

const tip = (b: BlameLine) =>
	b.committed
		? `${b.author}\n${new Date(b.time * 1000).toLocaleDateString('en-GB')} · ${b.hash}\n${b.summary}`
		: 'Not committed yet';

const barColor = (b: BlameLine) =>
	b.committed ? `color-mix(in srgb, var(--color-accent) ${strength(b.time)}%, transparent)` : 'var(--color-warn)';

class Cell extends GutterMarker {
	constructor(
		readonly run: Run,
		readonly line: number,
	) {
		super();
	}
	eq(o: Cell) {
		return o.run === this.run && o.line === this.line;
	}
	toDOM() {
		const el = document.createElement('div');
		el.className = 'cm-blame';
		el.classList.toggle('cm-blame-first', this.line === this.run.start);
		el.classList.toggle('cm-blame-last', this.line === this.run.end);
		el.style.setProperty('--bar', barColor(this.run.line));
		el.title = tip(this.run.line);
		if (this.line === this.run.start) {
			el.appendChild(label(this.run));
		}
		return el;
	}
}

/** Consecutive lines from one commit, 1-based and inclusive. */
function runsOf(blame: BlameLine[]) {
	const runs: Run[] = [];
	blame.forEach((b, i) => {
		const last = runs[runs.length - 1];
		if (last && last.line.hash === b.hash && last.line.committed === b.committed) {
			last.end = i + 1;
		} else {
			runs.push({ line: b, start: i + 1, end: i + 1 });
		}
	});
	return runs;
}

/** Keeps the label of the run at the top of the viewport pinned there until the run scrolls away. */
const pin = (runOfLine: Run[]) =>
	ViewPlugin.fromClass(
		class {
			box = document.createElement('div');
			current: Run | null = null;
			constructor(readonly view: EditorView) {
				this.box.className = 'cm-blame-pin';
				view.dom.appendChild(this.box);
				view.scrollDOM.addEventListener('scroll', this.measure);
				this.measure();
			}
			measure = () =>
				this.view.requestMeasure({
					read: (v) => {
						const top = v.scrollDOM.getBoundingClientRect().top;
						const line = v.state.doc.lineAt(v.lineBlockAtHeight(top - v.documentTop).from).number;
						const run = runOfLine[line - 1];
						if (!run) {
							return null;
						}
						const start = v.lineBlockAt(v.state.doc.line(run.start).from);
						const end = v.lineBlockAt(v.state.doc.line(run.end).from);
						const y = Math.min(
							Math.max(0, v.documentTop + start.top - top),
							v.documentTop + end.bottom - top - end.height,
						);
						return { run, offset: v.scrollDOM.offsetTop, y, h: end.height };
					},
					write: (m) => {
						this.box.hidden = !m;
						if (!m) {
							return;
						}
						if (m.run !== this.current) {
							this.current = m.run;
							this.box.replaceChildren(label(m.run));
							this.box.title = tip(m.run.line);
							this.box.style.setProperty('--bar', barColor(m.run.line));
						}
						this.box.style.top = `${m.offset}px`;
						this.box.style.height = `${m.h}px`;
						this.box.style.setProperty('--y', `${m.y}px`);
					},
				});
			update() {
				this.measure();
			}
			destroy() {
				this.view.scrollDOM.removeEventListener('scroll', this.measure);
				this.box.remove();
			}
		},
	);

/** Avatar and age on the first line of each commit run, a bar shaded by age, and the top label pinned. */
export function blameGutter(blame: BlameLine[]): Extension {
	const runs = runsOf(blame);
	const runOfLine = runs.flatMap((r) => Array.from({ length: r.end - r.start + 1 }, () => r));
	return [
		gutter({
			class: 'cm-blame-gutter',
			lineMarker: (view, line) => {
				const n = view.state.doc.lineAt(line.from).number;
				return runOfLine[n - 1] ? new Cell(runOfLine[n - 1], n) : null;
			},
			initialSpacer: () => new Cell({ line: blame[0], start: 0, end: 0 }, -1),
		}),
		pin(runOfLine),
		EditorView.baseTheme({
			'.cm-blame-gutter .cm-gutterElement': { padding: '0' },
			'.cm-blame': { position: 'relative', width: '76px', height: '100%', padding: '0 11px 0 8px' },
			'.cm-blame::before': {
				content: '""',
				position: 'absolute',
				right: '0',
				top: '0',
				bottom: '0',
				width: '3px',
				background: 'var(--bar)',
			},
			'.cm-blame-first::before': { top: '2px', borderTopLeftRadius: '2px', borderTopRightRadius: '2px' },
			'.cm-blame-last::before': { bottom: '2px', borderBottomLeftRadius: '2px', borderBottomRightRadius: '2px' },
			'.cm-blame-label': {
				display: 'flex',
				alignItems: 'center',
				gap: '6px',
				height: '100%',
				fontSize: 'var(--text-xs)',
				color: 'var(--color-dim)',
			},
			'.cm-blame-av': {
				width: '14px',
				height: '14px',
				borderRadius: '3px',
				font: '600 7px/14px var(--font-sans)',
				textAlign: 'center',
				color: 'var(--color-editor)',
				flex: 'none',
			},
			'.cm-blame-age': { marginLeft: 'auto' },
			// The pinned copy sits over the gutter's first visible row and slides up as its run ends.
			'.cm-blame-pin': {
				position: 'absolute',
				left: '0',
				zIndex: '3',
				width: '76px',
				overflow: 'hidden',
				backgroundColor: 'var(--color-editor)',
			},
			'.cm-blame-pin > .cm-blame-label': {
				transform: 'translateY(var(--y))',
				padding: '0 11px 0 8px',
				boxShadow: 'inset -3px 0 0 var(--bar)',
			},
		}),
	];
}
