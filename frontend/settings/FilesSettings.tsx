import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import Button from '../ui/Button';
import { cn } from '../ui/cn';
import { Field } from '../ui/Field';
import { Nav, NavItem } from '../ui/Nav';
import { Card } from '../ui/Pane';
import Switch from '../ui/Switch';
import { mono } from '../ui/styles';
import Tag from '../ui/Tag';
import { HIDDEN_CHANGED, loadHidden, type Scope, saveHidden, setUntrackedShown, untrackedShown } from './hidden';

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
		<div className="flex flex-col gap-4">
			<div className="flex items-center gap-4">
				<Nav label="Hidden paths scope">
					{SCOPES.map((s) => (
						<NavItem
							key={s.id}
							current={scope === s.id}
							disabled={!root && s.id === 'project'}
							onClick={() => setScope(s.id)}
						>
							{s.label}
						</NavItem>
					))}
				</Nav>
				<span className="flex-1" />
				<span className="text-body text-on-neutral-variant">{name}</span>
			</div>
			<div className="flex gap-2">
				<Field
					className="flex-1"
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
				<Button onClick={add} disabled={!draft.trim()}>
					Hide
				</Button>
			</div>
			<Card>
				{items.map(({ path, scope: s }) => (
					<div key={`${s.id}:${path}`} className={cn(row, 'py-2')}>
						<span className={cn('min-w-0 flex-1 truncate', mono)}>{path}</span>
						<Tag tone="neutral">{s.id === 'global' ? 'everywhere' : 'project'}</Tag>
						<Button
							variant="quiet"
							size="sm"
							icon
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
						</Button>
					</div>
				))}
				{items.length === 0 && (
					<div className={cn(row, 'text-on-neutral-variant')}>
						Nothing hidden. Right-click a file in the tree to hide it.
					</div>
				)}
			</Card>
			<Card>
				<label htmlFor="setting-untracked" className={cn(row, 'cursor-pointer')}>
					<span className="flex-1">Show untracked and ignored files</span>
					<Switch
						id="setting-untracked"
						checked={shown}
						onChange={(e) => {
							setShown(e.target.checked);
							setUntrackedShown(e.target.checked);
						}}
					/>
				</label>
			</Card>
		</div>
	);
}
