import { GitBranchIcon, XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import * as api from '../api';
import type { CommitDetails as Details } from '../bindings/CommitDetails';
import type { FileChange } from '../bindings/FileChange';
import { cn } from '../ui/cn';
import FileTree from '../ui/FileTree';
import { empty, errorText, list, mono, scroll, sectionHeader, sectionIcon } from '../ui/styles';
import { formatDate } from './LogTable';

export default function CommitDetails({
	hash,
	onOpenFile,
	onClose,
}: {
	hash: string;
	onOpenFile: (f: FileChange) => void;
	onClose: () => void;
}) {
	const [d, setD] = useState<Details | null>(null);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		let live = true;
		api.getCommitDetails(hash).then(
			(x) => live && (setD(x), setError(null)),
			(e) => live && setError(String(e)),
		);
		return () => {
			live = false;
		};
	}, [hash]);

	if (error) {
		return <div className={cn(empty, errorText)}>{error}</div>;
	}
	if (!d || d.hash !== hash) {
		return <div className={empty}>Loading…</div>;
	}
	const [subject, ...rest] = d.message.split('\n');
	const body = rest.join('\n').trim();
	return (
		<>
			<div className={cn(list, 'flex-3 border-b border-border')}>
				<div className={sectionHeader}>
					{d.files.length} {d.files.length === 1 ? 'file' : 'files'}
					<span className="flex-1" />
					<button type="button" className={sectionIcon} title="Close" aria-label="Close" onClick={onClose}>
						<XIcon aria-hidden="true" />
					</button>
				</div>
				<FileTree files={d.files} onSelect={onOpenFile} />
			</div>
			<div className={cn(scroll, 'select-text p-4')}>
				<h2 className="break-words text-lg font-semibold text-fg-strong">{subject}</h2>
				{body && <p className="mt-2 whitespace-pre-wrap break-words text-subtle">{body}</p>}
				{/* No field titles: weight, color and spacing tell the data apart. */}
				<div className="mt-4 border-t border-border pt-4">
					<div className="font-medium text-fg-strong">{d.author_name}</div>
					<div className="break-all text-sm text-muted">{d.author_email}</div>
					<div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-subtle">
						<span className={cn(mono, 'rounded-full bg-control px-2')}>{d.hash.slice(0, 8)}</span>
						{formatDate(d.timestamp)}
					</div>
					{d.committer_name !== d.author_name && (
						<div className="mt-1 text-sm text-muted">committed by {d.committer_name}</div>
					)}
					{d.contained_in.length > 0 && <Branches key={d.hash} names={d.contained_in} />}
				</div>
			</div>
		</>
	);
}

const SHOWN_BRANCHES = 3;

/** The branches containing the commit, on one row until expanded; main's can number in the hundreds. */
function Branches({ names }: { names: string[] }) {
	const [all, setAll] = useState(false);
	const hidden = names.length - SHOWN_BRANCHES;
	return (
		<div className={cn('mt-4 flex items-center gap-1.5 text-sm', { 'flex-wrap': all })}>
			{(all ? names : names.slice(0, SHOWN_BRANCHES)).map((n) => (
				// Long names shrink and truncate, so the row never wraps.
				<span key={n} className="flex min-w-0 items-center gap-1 rounded-full bg-control px-2 text-subtle" title={n}>
					<GitBranchIcon className="flex-none text-muted" aria-label="Branch" />
					<span className="truncate">{n}</span>
				</span>
			))}
			{hidden > 0 && (
				<button
					type="button"
					className="flex-none font-medium text-accent hover:underline"
					onClick={() => setAll(!all)}
				>
					{all ? 'Show less' : `+${hidden} ${hidden === 1 ? 'branch' : 'branches'}`}
				</button>
			)}
		</div>
	);
}
