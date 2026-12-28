import { ArrowLeftIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import type { FileChange } from '../bindings/FileChange';
import type { LineChange } from '../bindings/LineChange';
import { buildTree, compactTree, type TreeNode } from '../branches/buildTree';
import Caret from './Caret';
import { cn } from './cn';
import FileIcon from './FileIcon';
import { quiet, Row } from './Row';
import { fileStatus, small } from './styles';

type Props = {
	files: FileChange[];
	selected?: string | null;
	onSelect: (f: FileChange) => void;
	onContext?: (f: FileChange, e: React.MouseEvent) => void;
	prefix?: (f: FileChange) => React.ReactNode;
	/** Lines gained and lost, by path, shown at the end of each file's row. */
	lines?: Map<string, LineChange>;
};

/** The lines a changed file gained and lost, at the end of its row. */
export function LineCounts({ change }: { change?: LineChange }) {
	if (!change) {
		return null;
	}
	return (
		<span className={cn(small, 'ml-auto flex flex-none gap-1')}>
			{change.added > 0 && <span className="text-added">+{change.added}</span>}
			{change.removed > 0 && <span className="text-error">−{change.removed}</span>}
		</span>
	);
}

/** Changed files grouped into folders, with status colors. */
export default function FileTree({ files, selected, onSelect, onContext, prefix, lines }: Props) {
	const byPath = new Map(files.map((f) => [f.path, f]));
	const tree = compactTree(buildTree(files.map((f) => f.path)));
	return (
		<>
			{tree.map((n) => (
				<Node
					key={n.label + (n.fullName ?? '/')}
					node={n}
					depth={0}
					{...{ byPath, selected, onSelect, onContext, prefix, lines }}
				/>
			))}
		</>
	);
}

function Node(p: {
	node: TreeNode;
	depth: number;
	byPath: Map<string, FileChange>;
	selected?: string | null;
	onSelect: Props['onSelect'];
	onContext?: Props['onContext'];
	prefix?: Props['prefix'];
	lines?: Props['lines'];
}) {
	const [open, setOpen] = useState(true);
	const { node, depth } = p;
	if (node.fullName) {
		const f = p.byPath.get(node.fullName)!;
		return (
			<Row
				selected={p.selected === f.path}
				depth={depth}
				onClick={() => p.onSelect(f)}
				onContextMenu={(e) => {
					e.preventDefault();
					p.onContext?.(f, e);
				}}
				title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
			>
				{p.prefix?.(f)}
				<FileIcon path={f.path} />
				<span className={cn('min-w-0 truncate', fileStatus[f.status])}>{node.label}</span>
				{f.old_path && (
					<span className={cn(small, 'flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap', quiet)}>
						<ArrowLeftIcon aria-hidden="true" /> {f.old_path.split('/').pop()}
					</span>
				)}
				<LineCounts change={p.lines?.get(f.path)} />
			</Row>
		);
	}
	const count = countLeaves(node);
	return (
		<>
			<Row depth={depth} onClick={() => setOpen(!open)}>
				<Caret open={open} /> <span className="min-w-0 truncate">{node.label}</span>
				<span className={cn(small, quiet)}>
					{count} {count === 1 ? 'file' : 'files'}
				</span>
			</Row>
			{open && node.children.map((c) => <Node key={c.label + (c.fullName ?? '/')} {...p} node={c} depth={depth + 1} />)}
		</>
	);
}

const countLeaves = (n: TreeNode): number => (n.fullName ? 1 : n.children.reduce((s, c) => s + countLeaves(c), 0));
