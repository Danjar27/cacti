import { XIcon } from '@phosphor-icons/react';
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
	return (
		<>
			<div className={cn(list, 'border-b border-border')}>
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
				<pre className="mb-3 whitespace-pre-wrap font-sans font-medium text-fg-strong">{d.message}</pre>
				<div className="flex flex-col gap-1 text-sm">
					<div>
						<span className={mono}>{d.hash.slice(0, 8)}</span> {d.author_name}{' '}
						<span className="text-muted">&lt;{d.author_email}&gt;</span>
					</div>
					<div className="text-muted">
						on {formatDate(d.timestamp)}
						{d.committer_name !== d.author_name ? ` · committed by ${d.committer_name}` : ''}
					</div>
					{d.contained_in.length > 0 && (
						<div className="text-muted">
							In {d.contained_in.length === 1 ? 'branch' : `${d.contained_in.length} branches`}:{' '}
							{d.contained_in.join(', ')}
						</div>
					)}
				</div>
			</div>
		</>
	);
}
