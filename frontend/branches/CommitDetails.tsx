import { GitBranchIcon, XIcon } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as api from '../api';
import type { CommitDetails as Details } from '../bindings/CommitDetails';
import type { FileChange } from '../bindings/FileChange';
import { openInFiles } from '../files/openInFiles';
import Button from '../ui/Button';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import FileTree from '../ui/FileTree';
import { MenuSeparator } from '../ui/Popover';
import { RowList } from '../ui/Row';
import { SectionHeader } from '../ui/Section';
import { empty, errorText, mono, scroll } from '../ui/styles';
import Tag from '../ui/Tag';
import { formatDate } from './LogTable';

/** One commit: its message, author, containing branches and changed files. */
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
	const details = useRef<HTMLDivElement>(null);
	const [menu, setMenu] = useState<MenuState>(null);
	// Set while the message is expanded: the section's height at that moment.
	const [frozen, setFrozen] = useState<number | null>(null);
	// The file last opened stays highlighted until another is opened or the commit changes.
	const [opened, setOpened] = useState<string | null>(null);
	useEffect(() => {
		setFrozen(null);
		setOpened(null);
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
	// Local git answers in milliseconds, so the previous commit stays up until the next one lands:
	// a loader would only flash. It shows only before the very first commit arrives.
	if (!d) {
		return <div className={empty}>Loading…</div>;
	}
	const [subject, ...rest] = d.message.split('\n');
	const body = rest.join('\n').trim();
	return (
		<>
			<div className="flex min-h-0 flex-1 flex-col pt-2">
				<SectionHeader
					actions={
						<Button variant="quiet" icon title="Close" aria-label="Close" onClick={onClose}>
							<XIcon aria-hidden="true" />
						</Button>
					}
				>
					{`${d.files.length} ${d.files.length === 1 ? 'file' : 'files'}`}
				</SectionHeader>
				<RowList>
					<FileTree
						files={d.files}
						lines={new Map(d.lines.map((l) => [l.path, l]))}
						selected={opened}
						onSelect={(f) => {
							setOpened(f.path);
							onOpenFile(f);
						}}
						onContext={(f, e) => setMenu({ x: e.clientX, y: e.clientY, items: [openInFiles(f)] })}
					/>
				</RowList>
			</div>
			<MenuSeparator />
			{/* Fits its content (title, three lines of message, author, details); only a longer one scrolls. */}
			<div
				ref={details}
				style={{ height: frozen ?? undefined }}
				className={cn(scroll, 'max-h-[min(20rem,60%)] flex-none select-text p-4')}
			>
				<h2 className="break-words text-title font-semibold text-on-neutral">{subject}</h2>
				{body && (
					<Body
						key={d.hash}
						text={body}
						// Expanding keeps the section's height; the extra text scrolls.
						onToggle={(all) => setFrozen(all ? (details.current?.offsetHeight ?? null) : null)}
					/>
				)}
				{/* No field titles: weight, color and spacing tell the data apart. */}
				<div className="mt-6">
					<div className="font-medium text-on-neutral">{d.author_name}</div>
					<div className="break-all text-body text-on-neutral-variant">{d.author_email}</div>
					<div className="mt-2 flex flex-wrap items-center gap-2 text-body text-on-neutral-variant">
						<Tag tone="neutral">
							<span className={mono}>{d.hash.slice(0, 8)}</span>
						</Tag>
						{formatDate(d.timestamp)}
					</div>
					{d.committer_name !== d.author_name && (
						<div className="mt-1 text-body text-on-neutral-variant">committed by {d.committer_name}</div>
					)}
					{d.contained_in.length > 0 && <Branches key={d.hash} names={d.contained_in} />}
				</div>
			</div>
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</>
	);
}

/** The commit message, three lines until expanded. */
function Body({ text, onToggle }: { text: string; onToggle: (all: boolean) => void }) {
	const ref = useRef<HTMLParagraphElement>(null);
	const [all, setAll] = useState(false);
	const [clipped, setClipped] = useState(false);
	// Resizing the panel rewraps the text, so measure again whenever the box changes.
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) {
			return;
		}
		const size = new ResizeObserver(() => !all && setClipped(el.scrollHeight > el.clientHeight));
		size.observe(el);
		return () => size.disconnect();
	}, [all]);
	return (
		<div className="mt-2">
			<p ref={ref} className={cn('whitespace-pre-wrap break-words text-on-neutral-variant', { 'line-clamp-3': !all })}>
				{text}
			</p>
			{clipped && (
				<Button
					variant="quiet"
					className="text-body text-on-neutral"
					onClick={() => {
						setAll(!all);
						onToggle(!all);
					}}
				>
					{all ? 'Show less' : '… show more'}
				</Button>
			)}
		</div>
	);
}

const SHOWN_BRANCHES = 3;

/** The branches containing the commit, on one row until expanded; main's can number in the hundreds. */
function Branches({ names }: { names: string[] }) {
	const ref = useRef<HTMLDivElement>(null);
	const [all, setAll] = useState(false);
	const [fit, setFit] = useState({ width: 0, count: SHOWN_BRANCHES });
	// Start over at every new width, then drop pills until the full names fit.
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) {
			return;
		}
		const size = new ResizeObserver(() => {
			const width = el.clientWidth;
			setFit((f) => (f.width === width ? f : { width, count: SHOWN_BRANCHES }));
		});
		size.observe(el);
		return () => size.disconnect();
	}, []);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) {
			return;
		}
		if (!all && fit.count > 1 && el.scrollWidth > el.clientWidth) {
			setFit({ ...fit, count: fit.count - 1 });
		}
	}, [all, fit]);
	const shown = all ? names : names.slice(0, fit.count);
	// A lone name wider than the panel breaks onto more lines rather than being cut.
	const wraps = all || shown.length === 1;
	const hidden = names.length - fit.count;
	return (
		<div ref={ref} className={cn('mt-4 flex items-center gap-2 text-body', { 'flex-wrap': all })}>
			{shown.map((n) => (
				<span key={n} title={n} className={cn('flex', { 'min-w-0': wraps, 'flex-none': !wraps })}>
					<Tag tone="branch" icon={<GitBranchIcon aria-label="Branch" />}>
						{n}
					</Tag>
				</span>
			))}
			{hidden > 0 && (
				<Button variant="quiet" className="text-primary whitespace-nowrap" onClick={() => setAll(!all)}>
					{all ? 'Show less' : `+${hidden} ${hidden === 1 ? 'branch' : 'branches'}`}
				</Button>
			)}
		</div>
	);
}
