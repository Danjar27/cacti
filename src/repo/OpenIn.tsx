import { CaretDownIcon, CheckIcon } from '@phosphor-icons/react';
import { useId, useState } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import { cn } from '../ui/cn';
import { toast } from '../ui/Toast';

const APPS = [
	{ id: 'cursor', label: 'Cursor' },
	{ id: 'vscode', label: 'VS Code' },
	{ id: 'webstorm', label: 'WebStorm' },
	{ id: 'intellij', label: 'IntelliJ IDEA' },
	{ id: 'finder', label: 'Finder' },
];
const KEY = 'cacti:open-in';
const btn = 'flex h-8.5 items-center gap-1.5 text-subtle hover:bg-row-hover hover:text-fg-strong';

/** A split button: opens the repository in the last-used editor, the caret picks another one. */
export default function OpenIn() {
	// Every open project mounts its own button; a shared id would point the popover at a hidden tab's menu.
	const ID = useId();
	const [id, setId] = useState(() => localStorage.getItem(KEY) ?? 'finder');
	const current = APPS.find((a) => a.id === id) ?? APPS[APPS.length - 1];

	// Picking from the menu only changes the app; the main button opens it.
	const choose = (app: string) => {
		localStorage.setItem(KEY, app);
		setId(app);
	};
	const open = (app: string) => api.openIn(app).catch((e) => toast(cleanError(e), 'error'));

	return (
		<div className="flex">
			<button
				type="button"
				className={cn(btn, 'rounded-l-lg pr-2 pl-3')}
				title={`Open in ${current.label}`}
				aria-label={`Open in ${current.label}`}
				onClick={() => open(current.id)}
			>
				<AppIcon id={current.id} />
			</button>
			<button
				type="button"
				className={cn(btn, 'rounded-r-lg px-2')}
				aria-label="Choose app"
				popoverTarget={ID}
				onClick={(e) => {
					const m = document.getElementById(ID);
					const r = e.currentTarget.getBoundingClientRect();
					if (m) {
						m.style.top = `${r.bottom + 4}px`;
						m.style.right = `${window.innerWidth - r.right}px`;
					}
				}}
			>
				<CaretDownIcon size={12} aria-hidden="true" />
			</button>
			{/* No display utility here: it would override the popover's hidden state. */}
			<div
				id={ID}
				popover="auto"
				className="inset-auto m-0 w-44 rounded-xl border border-border-strong bg-control p-1.5 text-fg shadow-popover"
			>
				{APPS.map((a) => (
					<button
						type="button"
						key={a.id}
						className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-active"
						popoverTarget={ID}
						popoverTargetAction="hide"
						onClick={() => choose(a.id)}
					>
						<AppIcon id={a.id} />
						<span className="flex-1">{a.label}</span>
						{a.id === id && <CheckIcon className="text-accent" aria-hidden="true" />}
					</button>
				))}
			</div>
		</div>
	);
}

const AppIcon = ({ id }: { id: string }) => <img src={`/apps/${id}.svg`} alt="" className="size-4 flex-none" />;
