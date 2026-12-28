import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import Checkbox from '../ui/Checkbox';
import { cn } from '../ui/cn';
import { button, card, field } from '../ui/styles';
import { HIDDEN_CHANGED, loadHidden, type Scope, saveHidden, setUntrackedShown, untrackedShown } from './hidden';

const heading = 'px-1 pb-2 font-head text-heading text-on-neutral';
const row = 'flex items-center gap-4 px-4 py-4';
const SCOPES: { id: Scope; label: string }[] = [
	{ id: 'project', label: 'This project' },
	{ id: 'global', label: 'Everywhere' },
];

/** Files tab settings: which paths to hide, for one project or for all, and whether untracked files show. */
export default function FilesSettings({ root, name }: { root: string | null; name: string | null }) {
	const [scope, setScope] = useState<Scope>(root ? 'project' : 'global');
	const [shown, setShown] = useState(untrackedShown);
	const [draft, setDraft] = useState('');
	const [, bump] = useState(0);
	useEffect(() => {
		const sync = () => bump((n) => n + 1);
		window.addEventListener(HIDDEN_CHANGED, sync);
		return () => window.removeEventListener(HIDDEN_CHANGED, sync);
	}, []);
	const dir = root ?? '';
	const items = SCOPES.filter((s) => root || s.id === 'global').flatMap((s) =>
		loadHidden(s.id, dir).map((path) => ({ path, scope: s })),
	);
	const add = () => {
		const path = draft.trim().replace(/^\/+|\/+$/g, '');
		if (path && !loadHidden(scope, dir).includes(path)) {
			saveHidden(scope, dir, [...loadHidden(scope, dir), path]);
		}
		setDraft('');
	};
	return (
		<section>
			<h2 className={heading}>Files</h2>
			<div className="mb-4 flex items-center gap-4 px-1">
				<div className="inline-flex rounded-full border border-outline-variant bg-neutral-container p-1">
					{SCOPES.map((s) => (
						<button
							key={s.id}
							type="button"
							disabled={!root && s.id === 'project'}
							className={cn('rounded-full px-4 py-1 text-body text-on-neutral-variant disabled:opacity-40', {
								'bg-neutral-container-high text-on-neutral': scope === s.id,
							})}
							onClick={() => setScope(s.id)}
						>
							{s.label}
						</button>
					))}
				</div>
				<span className="flex-1" />
				<span className="text-body text-on-neutral-variant">{name}</span>
			</div>
			<div className="mb-4 flex gap-2">
				<input
					className={cn(field, 'flex-1')}
					placeholder="Add a path or name, e.g. dist"
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === 'Enter') {
							e.preventDefault();
							add();
						}
					}}
				/>
				<button type="button" className={button.base} onClick={add} disabled={!draft.trim()}>
					Hide
				</button>
			</div>
			<div className={cn(card, 'divide-y divide-outline-variant')}>
				{items.map(({ path, scope: s }) => (
					<div key={`${s.id}:${path}`} className={cn(row, 'py-2')}>
						<span className="min-w-0 flex-1 truncate font-mono text-code">{path}</span>
						<span className="rounded-full bg-neutral-container-high px-2 text-caption text-on-neutral-variant">
							{s.id === 'global' ? 'everywhere' : 'project'}
						</span>
						<button
							type="button"
							className="text-on-neutral-variant hover:text-on-neutral"
							aria-label={`Unhide ${path}`}
							onClick={() =>
								saveHidden(
									s.id,
									dir,
									loadHidden(s.id, dir).filter((h) => h !== path),
								)
							}
						>
							<XIcon size={14} aria-hidden="true" />
						</button>
					</div>
				))}
				{items.length === 0 && (
					<div className={cn(row, 'text-on-neutral-variant')}>
						Nothing hidden. Right-click a file in the tree to hide it.
					</div>
				)}
			</div>
			<div className={cn(card, 'mt-4')}>
				<label className={cn(row, 'cursor-pointer')}>
					<span className="flex-1">Show untracked and ignored files</span>
					<Checkbox
						checked={shown}
						onChange={(e) => {
							setShown(e.target.checked);
							setUntrackedShown(e.target.checked);
						}}
					/>
				</label>
			</div>
		</section>
	);
}
