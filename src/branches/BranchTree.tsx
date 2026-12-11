import { ArrowDownIcon, ArrowUpIcon, PushPinIcon, StarIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Branch } from '../bindings/Branch';
import type { Worktree } from '../bindings/Worktree';
import Caret from '../ui/Caret';
import { cn } from '../ui/cn';
import { count as countBadge, field, list, row, rowBadge, sectionHeader, small, toolbar } from '../ui/styles';
import { buildTree, type TreeNode } from './buildTree';
import { loadSectionOpen, saveSectionOpen } from './pins';

type Props = {
	refs: Branch[];
	/** Root of the open repository; its own worktree is not listed. */
	root: string;
	worktrees: Worktree[];
	selected: string | null;
	/** Keys of the branches listed first in their section. */
	pins: string[];
	/** The branch the log is limited to, if any. */
	isolated: string | null;
	onSelect: (b: Branch) => void;
	/** Double-click: show only this branch in the log, or all branches again. */
	onActivate?: (b: Branch) => void;
	onBranchContext?: (b: Branch, e: React.MouseEvent) => void;
	onWorktreeContext?: (w: Worktree, e: React.MouseEvent) => void;
	worktreeAction?: React.ReactNode;
};

export default function BranchTree({
	refs,
	root,
	worktrees,
	selected,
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
	const wts = worktrees.filter((w) => w.path !== root && match(w.path + (w.branch ?? '')));

	const section = (title: 'Local' | 'Remote' | 'Tags', kind: Branch['kind']) => {
		const list = of(kind);
		const names = list.map((b) => b.name);
		// The checked-out branch leads its folder. At the top level it sits above the pinned ones, which come before the folders, under their full names.
		const current = list.find((b) => b.is_current)?.name;
		const pinned = names
			.filter((n) => pins.includes(kind + n) || (n === current && !n.includes('/')))
			.sort((a, b) => Number(b === current) - Number(a === current));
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
						{...{ byName, selected, pins, isolated, onSelect, onActivate, onBranchContext }}
					/>
				))}
			</Section>
		);
	};

	return (
		<>
			<div className={toolbar}>
				<input
					className={cn(field, 'flex-1')}
					placeholder="Branch or tag"
					value={q}
					onChange={(e) => setQ(e.target.value)}
				/>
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
							className={cn(row, 'hover:bg-row-hover')}
							style={{ paddingLeft: 24 }}
							title={w.path}
							onContextMenu={(e) => {
								e.preventDefault();
								onWorktreeContext?.(w, e);
							}}
						>
							<span>{w.path.split('/').pop()}</span>
							{w.is_main && <span className={cn(small, 'text-muted')}>main</span>}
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
	return (
		<>
			<div className={sectionHeader}>
				<button type="button" className="flex items-center gap-1" onClick={() => setOpen(!open)}>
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
	selected: string | null;
	pins: string[];
	isolated: string | null;
	onSelect: Props['onSelect'];
	onActivate?: Props['onActivate'];
	onBranchContext?: Props['onBranchContext'];
}) {
	const [open, setOpen] = useState(true);
	const pad = { paddingLeft: 24 + p.depth * 16 };
	if (!p.node.fullName) {
		return (
			<>
				<button
					type="button"
					className={cn(row, 'opacity-60 hover:bg-row-hover')}
					style={pad}
					onClick={() => setOpen(!open)}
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
	return (
		<button
			type="button"
			className={cn(row, {
				'bg-selection text-fg-strong': p.selected === key,
				'hover:bg-row-hover': p.selected !== key,
			})}
			style={pad}
			onClick={() => p.onSelect(b)}
			onDoubleClick={() => p.onActivate?.(b)}
			onContextMenu={(e) => {
				e.preventDefault();
				p.onBranchContext?.(b, e);
			}}
			title={b.upstream ? `${b.name} → ${b.upstream}` : b.name}
		>
			{b.is_current ? <StarIcon className="flex-none text-warn" weight="fill" aria-label="Current branch" /> : null}
			<span
				className={cn('truncate', { 'text-fg-strong': b.is_current, 'text-accent': p.isolated === b.name })}
				title={p.isolated === b.name ? 'Only this branch is shown in the log' : undefined}
			>
				{p.node.label}
			</span>
			{p.pins.includes(key) && <PushPinIcon className="flex-none text-muted" aria-label="Pinned" />}
			<span className={rowBadge}>
				{b.upstream_gone && <span className="text-muted">gone</span>}
				{b.ahead > 0 && (
					<span className="flex items-center text-added">
						<ArrowUpIcon aria-label="ahead" />
						{b.ahead}
					</span>
				)}
				{b.behind > 0 && (
					<span className="flex items-center text-warn">
						<ArrowDownIcon aria-label="behind" />
						{b.behind}
					</span>
				)}
			</span>
		</button>
	);
}
