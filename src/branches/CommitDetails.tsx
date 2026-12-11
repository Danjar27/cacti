import { useEffect, useState } from 'react';
import * as api from '../api';
import type { CommitDetails as Details } from '../bindings/CommitDetails';
import type { FileChange } from '../bindings/FileChange';
import FileTree from '../ui/FileTree';
import { formatDate } from './LogTable';

export default function CommitDetails({
	hash,
	onOpenFile,
}: {
	hash: string | null;
	onOpenFile: (f: FileChange) => void;
}) {
	const [d, setD] = useState<Details | null>(null);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		if (!hash) {
			return setD(null);
		}
		let live = true;
		api.getCommitDetails(hash).then(
			(x) => live && (setD(x), setError(null)),
			(e) => live && setError(String(e)),
		);
		return () => {
			live = false;
		};
	}, [hash]);

	if (!hash) {
		return <div className="empty">Select a commit</div>;
	}
	if (error) {
		return <div className="empty error">{error}</div>;
	}
	if (!d || d.hash !== hash) {
		return <div className="empty">Loading…</div>;
	}
	return (
		<>
			<div className="details-files scroll">
				<div className="sec">
					{d.files.length} {d.files.length === 1 ? 'file' : 'files'}
				</div>
				<FileTree files={d.files} onSelect={onOpenFile} />
			</div>
			<div className="details-msg scroll">
				<pre className="mono message">{d.message}</pre>
				<div className="meta">
					<div>
						<span className="mono">{d.hash.slice(0, 8)}</span> {d.author_name}{' '}
						<span className="muted">&lt;{d.author_email}&gt;</span>
					</div>
					<div className="muted">
						on {formatDate(d.timestamp)}
						{d.committer_name !== d.author_name ? ` · committed by ${d.committer_name}` : ''}
					</div>
					{d.contained_in.length > 0 && (
						<div className="muted">
							In {d.contained_in.length === 1 ? 'branch' : `${d.contained_in.length} branches`}:{' '}
							{d.contained_in.join(', ')}
						</div>
					)}
				</div>
			</div>
		</>
	);
}
