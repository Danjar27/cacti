import { ArrowDownIcon, ArrowUpIcon, LinkBreakIcon, LinkSimpleIcon, StarIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { Branch } from '../bindings/Branch';
import type { Worktree } from '../bindings/Worktree';
import Caret from '../ui/Caret';
import { cn } from '../ui/cn';
import SearchField, { searchBar } from '../ui/SearchField';
import { count as countBadge, list, row, rowBadge, sectionHeader, small } from '../ui/styles';
import { buildTree, type TreeNode } from './buildTree';
import { loadSectionOpen, saveSectionOpen } from './pins';

/** Cmd-click on a caret applies to every node of the same level; each listens for its level. */
const toggles = new EventTarget();

function useSiblingToggle(level: string, setOpen: (open: boolean) => void) {
	useEffect(() => {
		const on = (e: Event) => {
			const d = (e as CustomEvent<{ level: string; open: boolean }>).detail;
			if (d.level === level) {
				setOpen(d.open);
			}
		};
		toggles.addEventListener('toggle', on);
		return () => toggles.removeEventListener('toggle', on);
	}, [level, setOpen]);
}

function toggleLevel(level: string, open: boolean, e: React.MouseEvent) {
	if (e.metaKey) {
		toggles.dispatchEvent(new CustomEvent('toggle', { detail: { level, open } }));
	}
}

type Props = {
	refs: Branch[];
	/** Root of the open repository; its own worktree is not listed. */
	root: string;
	worktrees: Worktree[];
	selected: string | null;
	/** Keys of the branches picked with ⌘-click, besides the selected one. */
	marked: string[];
	/** Keys of the branches listed first in their section. */
	pins: string[];
	/** The branch the log is limited to, if any. */
	isolated: string | null;
	/** `order`: the keys of every branch as listed, for picking a range with Shift. */
	onSelect: (b: Branch, e: React.MouseEvent, order: string[]) => void;
	/** Double-click: show only this branch in the log, or all branches again. */
	onActivate?: (b: Branch) => void;
	onBranchContext?: (b: Branch, e: React.MouseEvent) => void;
	onWorktreeContext?: (w: Worktree, e: React.MouseEvent) => void;
	worktreeAction?: React.ReactNode;
};

/** The branches, tags and worktrees of a repository as collapsible, searchable folders. Pinned branches come first. */
export default function BranchTree({
	refs,
	root,
	worktrees,
	selected,
	marked,
	pins,
	isolated,
	onSelect,
	onActivate,
	onBranchContext,
	onWorktreeContext,
	worktreeAction,
}: Props) {
	const [q, setQ] = useState('');
	const match = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase());
	const of = (kind: Branch['kind']) => refs.filter((r) => r.kind === kind && match(r.name));
	const byName = new Map(refs.map((r) => [r.kind + r.name, r]));
	// Branch keys in the order they are listed.
	const order = (['LocalBranch', 'RemoteBranch', 'Tag'] as const).flatMap((kind) => {
		const names = of(kind).map((b) => b.name);
		const pinned = names.filter((n) => pins.includes(kind + n));
		const rest = buildTree(
			names.filter((n) => !pinned.includes(n)),
			of(kind).find((b) => b.is_current)?.name,
		);
		return [
			...pinned,
			...rest.flatMap(function leaves(n: TreeNode): string[] {
				return n.fullName ? [n.fullName] : n.children.flatMap(leaves);
			}),
		].map((n) => kind + n);
	});
	const wts = worktrees.filter((w) => w.path !== root && match(w.path + (w.branch ?? '')));

	const section = (title: 'Local' | 'Remote' | 'Tags', kind: Branch['kind']) => {
		const list = of(kind);
		const names = list.map((b) => b.name);
		// Pinned branches come first, under their full names, then folders, then the other branches; the checked-out one leads its siblings.
		const current = list.find((b) => b.is_current)?.name;
		const pinned = names.filter((n) => pins.includes(kind + n));
		const nodes = [
			...pinned.map((n): TreeNode => ({ label: n, fullName: n, children: [] })),
			...buildTree(
				names.filter((n) => !pinned.includes(n)),
				current,
			),
		];
		return (
			<Section title={title} count={list.length} searching={!!q}>
				{nodes.map((n) => (
					<Node
						key={n.label + (n.fullName ?? '/')}
						node={n}
						depth={0}
						kind={kind}
						{...{ byName, order, selected, marked, pins, isolated, onSelect, onActivate, onBranchContext }}
					/>
				))}
			</Section>
		);
	};

	return (
		<>
			<div className={searchBar}>
				<SearchField placeholder="Branch or tag" value={q} onChange={(e) => setQ(e.target.value)} />
			</div>
			<div className={list}>
				{section('Local', 'LocalBranch')}
				{section('Remote', 'RemoteBranch')}
				{section('Tags', 'Tag')}
				<Section title="Worktrees" count={wts.length} action={worktreeAction} searching={!!q}>
					{wts.map((w) => (
						<button
							type="button"
							key={w.path}
							className={cn(row, 'hover:bg-on-neutral/5')}
							style={{ paddingLeft: 24 }}
							title={w.path}
							onContextMenu={(e) => {
								e.preventDefault();
								onWorktreeContext?.(w, e);
							}}
						>
							<span>{w.path.split('/').pop()}</span>
							{w.is_main && <span className={cn(small, 'text-on-neutral-variant')}>main</span>}
							<span className={rowBadge}>{w.branch ?? w.head.slice(0, 8)}</span>
						</button>
					))}
				</Section>
			</div>
		</>
	);
}

function Section({
	title,
	count,
	children,
	action,
	searching,
}: {
	title: string;
	count: number;
	children: React.ReactNode;
	action?: React.ReactNode;
	/** A search shows its matches even in collapsed sections. */
	searching: boolean;
}) {
	const [expanded, setExpanded] = useState(() => loadSectionOpen(title));
	const open = expanded || searching;
	const setOpen = (next: boolean) => {
		setExpanded(next);
		saveSectionOpen(title, next);
	};
	useSiblingToggle('section', setOpen);
	return (
		<>
			<div className={sectionHeader}>
				<button
					type="button"
					className="flex items-center gap-1"
					onClick={(e) => {
						setOpen(!open);
						toggleLevel('section', !open, e);
					}}
				>
					<Caret open={open} /> {title}
				</button>
				<span className={countBadge}>{count}</span>
				<span className="flex-1" />
				{action}
			</div>
			{open && children}
		</>
	);
}

function Node(p: {
	node: TreeNode;
	depth: number;
	kind: Branch['kind'];
	byName: Map<string, Branch>;
	order: string[];
	selected: string | null;
	marked: string[];
	pins: string[];
	isolated: string | null;
	onSelect: Props['onSelect'];
	onActivate?: Props['onActivate'];
	onBranchContext?: Props['onBranchContext'];
}) {
	const [open, setOpen] = useState(true);
	const pad = { paddingLeft: 24 + p.depth * 16 };
	const level = `${p.kind}${p.depth}`;
	useSiblingToggle(level, setOpen);
	if (!p.node.fullName) {
		return (
			<>
				<button
					type="button"
					className={cn(row, 'mb-1 opacity-60 hover:bg-on-neutral/5')}
					style={pad}
					onClick={(e) => {
						setOpen(!open);
						toggleLevel(level, !open, e);
					}}
				>
					<Caret open={open} /> <span className="truncate">{p.node.label}</span>
				</button>
				{open &&
					p.node.children.map((c) => <Node key={c.label + (c.fullName ?? '/')} {...p} node={c} depth={p.depth + 1} />)}
			</>
		);
	}
	const b = p.byName.get(p.kind + p.node.fullName)!;
	const key = b.kind + b.name;
	const picked = p.selected === key || p.marked.includes(key);
	return (
		<button
			type="button"
			className={cn(row, 'mb-1', {
				'bg-on-neutral/10 text-on-neutral': picked,
				'hover:bg-on-neutral/5': !picked,
				'bg-primary-container': p.isolated === b.name,
			})}
			style={pad}
			onClick={(e) => p.onSelect(b, e, p.order)}
			onDoubleClick={() => p.onActivate?.(b)}
			onContextMenu={(e) => {
				e.preventDefault();
				p.onBranchContext?.(b, e);
			}}
			title={b.upstream ? `${b.name} → ${b.upstream}` : b.name}
		>
			{b.is_current || p.pins.includes(key) ? (
				<StarIcon
					className={cn('flex-none text-caution', { 'text-primary': p.isolated === b.name })}
					weight={p.pins.includes(key) ? 'fill' : 'regular'}
					aria-label={p.pins.includes(key) ? 'Pinned' : 'Current branch'}
				/>
			) : null}
			<span
				className={cn('truncate', { 'text-on-neutral': b.is_current, 'text-primary': p.isolated === b.name })}
				title={p.isolated === b.name ? 'Only this branch is shown in the log' : undefined}
			>
				{p.node.label}
			</span>
			<span className={rowBadge}>
				{b.kind === 'LocalBranch' && <UpstreamHint upstream={b.upstream} gone={b.upstream_gone} />}
				{b.ahead > 0 && (
					<span className="flex items-center text-added">
						<ArrowUpIcon aria-label="ahead" />
						{b.ahead}
					</span>
				)}
				{b.behind > 0 && (
					<span className="flex items-center text-caution">
						<ArrowDownIcon aria-label="behind" />
						{b.behind}
					</span>
				)}
			</span>
		</button>
	);
}

function UpstreamHint({ upstream, gone }: { upstream: string | null; gone: boolean }) {
	if (upstream && !gone) {
		return <LinkSimpleIcon className="text-on-neutral-variant" aria-label="Has upstream" />;
	}
	// A branch that never had an upstream shows nothing; only a deleted one is worth a mark.
	return gone && <LinkBreakIcon className="text-on-neutral-variant" aria-label="Upstream was deleted on the remote" />;
}
