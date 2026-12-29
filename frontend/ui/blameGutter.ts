import type { Extension } from '@codemirror/state';
import { EditorView, GutterMarker, gutter, ViewPlugin } from '@codemirror/view';
import type { BlameLine } from '../bindings/BlameLine';

const DAY = 86400;
const LANES = 8;
/** Fits the avatar, the age box and the bar. */
const WIDTH = '76px';

/** Compact age: now, 5 m, 3 h, 2 d, 3 w, 4 mo, 2 y. */
function ago(time: number, now = Date.now() / 1000) {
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
	return hit ? `${Math.floor(s / hit[0])} ${hit[1]}` : 'now';
}

/** Bar strength by age: brightest this week, faintest after half a year. */
const strength = (time: number) => {
	const days = (Date.now() / 1000 - time) / DAY;
	const cut = [7, 30, 180].findIndex((d) => days < d);
	return [90, 60, 35][cut] ?? 15;
};

// One letter: two do not fit the circle at a readable size, and the card names the author.
const initial = (name: string) => name.trim().charAt(0).toUpperCase();

const lane = (name: string) => [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0) % LANES;

/** `avatar` is false when the run above is by the same author: the bar gap and age tell them apart. */
type Run = { line: BlameLine; start: number; end: number; avatar: boolean };

/** The label of a run: the avatar, then the age. Also used for the pinned copy. */
function label(run: Run) {
	const b = run.line;
	const el = document.createElement('div');
	el.className = 'cm-blame-label';
	el.addEventListener('mouseenter', () => showTip(el, b));
	el.addEventListener('mouseleave', hideTip);
	const av = el.appendChild(document.createElement('span'));
	av.className = 'cm-blame-av';
	if (run.avatar) {
		av.textContent = b.committed ? initial(b.author) : '+';
		av.style.background = b.committed ? `var(--color-lane-${lane(b.author) + 1})` : 'var(--color-caution)';
	}
	const age = el.appendChild(document.createElement('span'));
	age.className = 'cm-blame-age';
	age.textContent = b.committed ? ago(b.time) : 'now';
	return el;
}

// One shared card for the whole app: shown at once, unlike the native title tooltip.
let card: HTMLDivElement | null = null;

function showTip(anchor: HTMLElement, b: BlameLine) {
	if (!card) {
		card = document.createElement('div');
		card.className =
			'pointer-events-none fixed z-50 flex max-w-80 flex-col rounded-card bg-neutral-container-high px-4 py-2 text-body text-on-neutral shadow-popover';
	}
	const lines = b.committed
		? [b.author, `${new Date(b.time * 1000).toLocaleDateString('en-GB')} · ${b.hash.slice(0, 7)}`, b.summary]
		: ['Not committed yet'];
	card.replaceChildren(
		...lines.map((t, i) => {
			const el = document.createElement('span');
			el.textContent = t;
			el.className = ['font-medium text-on-neutral', 'text-caption text-on-neutral-variant', 'mt-1'][i];
			return el;
		}),
	);
	const r = anchor.getBoundingClientRect();
	card.style.left = `${r.right + 8}px`;
	card.style.top = `${r.top - 4}px`;
	document.body.appendChild(card);
}

function hideTip() {
	card?.remove();
}

const barColor = (b: BlameLine) =>
	b.committed ? `color-mix(in srgb, var(--color-primary) ${strength(b.time)}%, transparent)` : 'var(--color-caution)';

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
			const same = last?.line.committed && b.committed && last.line.author === b.author;
			runs.push({ line: b, start: i + 1, end: i + 1, avatar: !same });
		}
	});
	return runs;
}

/**
 * Pins the label of the run at the top of the viewport. It slides away only when the author changes:
 * across their back-to-back commits the avatar holds still and just the age and bar update.
 */
const pin = (runOfLine: Run[], groupOfLine: Run[], onOpen: (hash: string) => void) =>
	ViewPlugin.fromClass(
		class {
			box = document.createElement('div');
			current: Run | null = null;
			constructor(readonly view: EditorView) {
				this.box.className = 'cm-blame-pin';
				this.box.addEventListener(
					'click',
					() => this.current && this.current.line.committed && onOpen(this.current.line.hash),
				);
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
						const group = groupOfLine[line - 1];
						if (!run || !group) {
							return null;
						}
						// Only once the group's own label has scrolled past the top; otherwise it would sit beside it.
						const start = v.lineBlockAt(v.state.doc.line(group.start).from);
						if (v.documentTop + start.top >= top) {
							return null;
						}
						const end = v.lineBlockAt(v.state.doc.line(group.end).from);
						const y = Math.min(0, v.documentTop + end.bottom - top - end.height);
						return { run, offset: v.scrollDOM.offsetTop, y, h: end.height };
					},
					write: (m) => {
						this.box.hidden = !m;
						if (!m) {
							this.current = null;
							this.box.replaceChildren();
							return;
						}
						if (m.run !== this.current) {
							this.current = m.run;
							this.box.replaceChildren(label({ ...m.run, avatar: true }));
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
				hideTip();
			}
		},
	);

// Built once: a theme per editor piles up style rules, and stale ones win after a hot reload.
const theme = EditorView.baseTheme({
	'.cm-blame-gutter .cm-gutterElement': { padding: '0', cursor: 'pointer' },
	'.cm-blame': { position: 'relative', width: WIDTH, height: '100%', padding: '0 8px' },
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
		gap: '4px',
		height: '100%',
		// Set here, not inherited: the pinned copy sits outside the gutter.
		fontFamily: 'var(--font-mono)',
		lineHeight: '1.4',
		fontSize: 'var(--text-caption)',
		color: 'var(--color-on-neutral-variant)',
	},
	'.cm-blame-av': {
		width: '16px',
		height: '16px',
		borderRadius: 'var(--radius-item)',
		font: '700 10px/16px var(--font-sans)',
		textAlign: 'center',
		color: 'var(--color-neutral-container)',
		flex: 'none',
	},
	// Wide enough for "11 mo", so every age centers on the same axis.
	'.cm-blame-age': { width: '40px', textAlign: 'center', whiteSpace: 'nowrap', flex: 'none' },
	// The pinned copy sits over the gutter's first visible row and slides up as its run ends.
	'.cm-blame-pin': {
		cursor: 'pointer',
		position: 'absolute',
		left: '0',
		zIndex: '3',
		width: WIDTH,
		overflow: 'hidden',
	},
	// Only the label is opaque, so the slot it slides out of shows the next author's label.
	'.cm-blame-pin > .cm-blame-label': {
		backgroundColor: 'var(--color-neutral-container)',
		transform: 'translateY(var(--y))',
		padding: '0 8px',
		boxShadow: 'inset -3px 0 0 var(--bar)',
	},
});

/** Avatar and age on the first line of each commit run, a bar shaded by age, and the top label pinned. */
/** `onOpen` gets the full hash of the commit whose label or bar was clicked. */
export function blameGutter(blame: BlameLine[], onOpen: (hash: string) => void): Extension {
	const runs = runsOf(blame);
	const runOfLine = runs.flatMap((r) => Array.from({ length: r.end - r.start + 1 }, () => r));
	// Back-to-back runs by one author pin as one, so the pinned avatar holds still across them.
	const groups = runs.reduce<Run[]>((g, r) => {
		const last = g[g.length - 1];
		if (last && !r.avatar) {
			last.end = r.end;
		} else {
			g.push({ ...r });
		}
		return g;
	}, []);
	const groupOfLine = groups.flatMap((r) => Array.from({ length: r.end - r.start + 1 }, () => r));
	return [
		gutter({
			class: 'cm-blame-gutter',
			domEventHandlers: {
				click: (view, line) => {
					const b = runOfLine[view.state.doc.lineAt(line.from).number - 1]?.line;
					if (b?.committed) {
						onOpen(b.hash);
					}
					return !!b?.committed;
				},
			},
			lineMarker: (view, line) => {
				const n = view.state.doc.lineAt(line.from).number;
				return runOfLine[n - 1] ? new Cell(runOfLine[n - 1], n) : null;
			},
			initialSpacer: () => new Cell({ line: blame[0], start: 0, end: 0, avatar: true }, -1),
		}),
		pin(runOfLine, groupOfLine, onOpen),
		theme,
	];
}
