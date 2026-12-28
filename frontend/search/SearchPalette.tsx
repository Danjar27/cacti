import {
	GearIcon,
	GitBranchIcon,
	GitCommitIcon,
	MagnifyingGlassIcon,
	StackIcon,
	TextAlignLeftIcon,
} from '@phosphor-icons/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '../ui/cn';
import FileIcon from '../ui/FileIcon';
import { mono, overlay } from '../ui/styles';
import { type Go, type Kind, type Result, SCOPES, type Scope, useSearch } from './useSearch';

const ICONS: Record<Kind, (r: Result) => ReactNode> = {
	Files: (r) => <FileIcon path={r.path ?? ''} />,
	'Text in files': () => <TextAlignLeftIcon size={16} />,
	Settings: () => <GearIcon size={16} />,
	Branches: () => <GitBranchIcon size={16} className="text-branch" />,
	Commits: () => <GitCommitIcon size={16} />,
	Stashes: () => <StackIcon size={16} />,
};

/** The matched words, marked. */
function Marked({ text, words }: { text: string; words: string[] }) {
	if (!words.length) {
		return text;
	}
	const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
	return text.split(re).map((part, i) =>
		i % 2 ? (
			// biome-ignore lint/suspicious/noArrayIndexKey: the split is positional.
			<mark key={i} className="rounded-sm bg-caution-container text-on-neutral">
				{part}
			</mark>
		) : (
			part
		),
	);
}

const kbd = 'rounded-sm bg-neutral-container-high px-2 font-mono text-caption text-on-neutral-variant';

/** Spotlight-style search over the open project, centred over the window. */
export default function SearchPalette({ root, go, onClose }: { root: string; go: Go; onClose: () => void }) {
	const [scope, setScope] = useState<Scope>('all');
	const [q, setQ] = useState('');
	const [at, setAt] = useState(0);
	const { results, words } = useSearch(root, scope, q, go);
	const active = useRef<HTMLButtonElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new search starts at the top.
	useEffect(() => {
		setAt(0);
	}, [q, scope]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: the selection moved, so scroll to it.
	useEffect(() => {
		active.current?.scrollIntoView({ block: 'nearest' });
	}, [at]);

	const step = (by: number) => setAt((i) => Math.max(0, Math.min(results.length - 1, i + by)));
	const cycle = (by: number) => {
		const i = SCOPES.findIndex((s) => s.id === scope);
		setScope(SCOPES[(i + by + SCOPES.length) % SCOPES.length].id);
	};
	const run = (r: Result | undefined) => {
		if (r) {
			onClose();
			r.open();
		}
	};
	const onKey = (e: React.KeyboardEvent) => {
		const keys: Record<string, () => void> = {
			ArrowDown: () => step(1),
			ArrowUp: () => step(-1),
			Enter: () => run(results[at]),
			Tab: () => cycle(e.shiftKey ? -1 : 1),
			Escape: onClose,
		};
		const act = keys[e.key];
		if (act) {
			e.preventDefault();
			e.stopPropagation();
			act();
		}
	};

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: a click on the backdrop closes it; keys go through the input.
		<div className={overlay} data-overlay onMouseDown={onClose}>
			<div
				role="dialog"
				aria-label="Search"
				className="flex h-95 w-150 max-w-[92vw] flex-col overflow-hidden rounded-lg border border-outline bg-neutral-container shadow-popover"
				onMouseDown={(e) => e.stopPropagation()}
				onKeyDown={onKey}
			>
				<div className="flex items-center gap-2 border-outline-variant border-b px-4 py-4">
					<MagnifyingGlassIcon size={18} className="flex-none text-on-neutral-variant" aria-hidden="true" />
					<input
						autoFocus
						className="min-w-0 flex-1 bg-transparent text-title font-normal text-on-neutral outline-none placeholder:text-on-neutral-variant"
						placeholder="Search this project…"
						value={q}
						onChange={(e) => setQ(e.target.value)}
					/>
					<div className="flex rounded-full bg-neutral-container-high p-1" role="tablist">
						{SCOPES.map((s) => (
							<button
								type="button"
								role="tab"
								aria-selected={scope === s.id}
								key={s.id}
								tabIndex={-1}
								className={cn('rounded-full px-4 py-1 text-body', {
									'bg-outline text-on-neutral': scope === s.id,
									'text-on-neutral-variant hover:text-on-neutral': scope !== s.id,
								})}
								onClick={() => setScope(s.id)}
							>
								{s.label}
							</button>
						))}
					</div>
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto px-2 py-1">
					{results.map((r, i) => (
						<div key={r.id}>
							{results[i - 1]?.kind !== r.kind && (
								<div className="px-2 pt-2 pb-1 text-caption text-on-neutral-variant">{r.kind}</div>
							)}
							<button
								type="button"
								ref={at === i ? active : undefined}
								tabIndex={-1}
								className={cn('flex w-full items-center gap-2 rounded-md px-2 py-2 text-left', {
									'bg-on-neutral/10 text-on-neutral': at === i,
									'hover:bg-on-neutral/5': at !== i,
								})}
								onMouseMove={() => setAt(i)}
								onClick={() => run(r)}
							>
								<span className="flex w-4 flex-none justify-center text-on-neutral-variant">{ICONS[r.kind](r)}</span>
								<span className={cn('min-w-0 truncate', { [mono]: r.kind === 'Text in files', 'flex-1': !!r.line })}>
									<Marked text={r.label} words={words} />
								</span>
								{r.detail && <span className="flex-none truncate text-body text-on-neutral-variant">{r.detail}</span>}
							</button>
						</div>
					))}
					{!results.length && (
						<div className="p-6 text-center text-on-neutral-variant">
							{q.trim() ? 'No results.' : 'Type to search.'}
						</div>
					)}
				</div>
				<div className="flex gap-4 border-outline-variant border-t px-4 py-2 text-caption text-on-neutral-variant">
					<span>
						<kbd className={kbd}>↑↓</kbd> move
					</span>
					<span>
						<kbd className={kbd}>↵</kbd> open
					</span>
					<span>
						<kbd className={kbd}>⇥</kbd> switch scope
					</span>
					<span>
						<kbd className={kbd}>esc</kbd> close
					</span>
				</div>
			</div>
		</div>
	);
}
