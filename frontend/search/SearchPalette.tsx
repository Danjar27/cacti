import { GearIcon, GitBranchIcon, GitCommitIcon, StackIcon, TextAlignLeftIcon } from '@phosphor-icons/react';
import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '../ui/cn';
import FileIcon from '../ui/FileIcon';
import Modal from '../ui/Modal';
import { Nav, NavItem } from '../ui/Nav';
import { PaneBar } from '../ui/Pane';
import { quiet, Row, RowList } from '../ui/Row';
import SearchField from '../ui/SearchField';
import { SectionHeader } from '../ui/Section';
import { mono } from '../ui/styles';
import Tag from '../ui/Tag';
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
			<mark key={i} className="bg-caution-container text-on-neutral">
				{part}
			</mark>
		) : (
			part
		),
	);
}

/** Spotlight-style search over the open project, centred over the window. */
export default function SearchPalette({ root, go, onClose }: { root: string; go: Go; onClose: () => void }) {
	const [scope, setScope] = useState<Scope>('all');
	const [q, setQ] = useState('');
	const [at, setAt] = useState(0);
	const { results, words } = useSearch(root, scope, q, go);
	const active = useRef<HTMLElement>(null);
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
		};
		const act = keys[e.key];
		if (act) {
			e.preventDefault();
			e.stopPropagation();
			act();
		}
	};

	return (
		<Modal onClose={onClose} label="Search" className="h-95 w-150">
			{/* biome-ignore lint/a11y/noStaticElementInteractions: keys go through the input */}
			<div className="flex min-h-0 flex-1 flex-col" onKeyDown={onKey}>
				<PaneBar>
					<SearchField autoFocus placeholder="Search this project…" value={q} onChange={(e) => setQ(e.target.value)} />
					<Nav label="Search scope">
						{SCOPES.map((s) => (
							<NavItem key={s.id} current={scope === s.id} tabIndex={-1} onClick={() => setScope(s.id)}>
								{s.label}
							</NavItem>
						))}
					</Nav>
				</PaneBar>
				<RowList>
					{results.map((r, i) => (
						<Fragment key={r.id}>
							{results[i - 1]?.kind !== r.kind && <SectionHeader>{r.kind}</SectionHeader>}
							<Row
								ref={at === i ? active : undefined}
								tabIndex={-1}
								selected={at === i}
								onMouseMove={() => setAt(i)}
								onClick={() => run(r)}
							>
								<span className="flex w-4 flex-none justify-center text-on-neutral-variant">{ICONS[r.kind](r)}</span>
								<span className={cn('min-w-0 truncate', { [mono]: r.kind === 'Text in files', 'flex-1': !!r.line })}>
									<Marked text={r.label} words={words} />
								</span>
								{r.detail && <span className={cn('flex-none truncate text-body', quiet)}>{r.detail}</span>}
							</Row>
						</Fragment>
					))}
					{!results.length && (
						<div className="p-6 text-center text-on-neutral-variant">
							{q.trim() ? 'No results.' : 'Type to search.'}
						</div>
					)}
				</RowList>
				<div className="flex flex-none gap-4 px-4 py-2 text-caption text-on-neutral-variant">
					<span className="flex items-center gap-2">
						<Tag tone="neutral">↑↓</Tag> move
					</span>
					<span className="flex items-center gap-2">
						<Tag tone="neutral">↵</Tag> open
					</span>
					<span className="flex items-center gap-2">
						<Tag tone="neutral">⇥</Tag> switch scope
					</span>
					<span className="flex items-center gap-2">
						<Tag tone="neutral">esc</Tag> close
					</span>
				</div>
			</div>
		</Modal>
	);
}
