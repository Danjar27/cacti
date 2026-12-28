import { CaretDownIcon } from '@phosphor-icons/react';
import { useId, useState } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import Button from '../ui/Button';
import { MenuItem, Popover } from '../ui/Popover';
import { toast } from '../ui/Toast';

const APPS = [
	{ id: 'cursor', label: 'Cursor' },
	{ id: 'vscode', label: 'VS Code' },
	{ id: 'webstorm', label: 'WebStorm' },
	{ id: 'intellij', label: 'IntelliJ IDEA' },
	{ id: 'finder', label: 'Finder' },
];
const KEY = 'cacti:open-in';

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
		<div className="flex gap-1">
			<Button
				variant="quiet"
				title={`Open in ${current.label}`}
				aria-label={`Open in ${current.label}`}
				onClick={() => open(current.id)}
			>
				<AppIcon id={current.id} />
			</Button>
			<Button
				variant="quiet"
				icon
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
			</Button>
			<Popover id={ID} className="w-44">
				{APPS.map((a) => (
					<MenuItem
						key={a.id}
						icon={<AppIcon id={a.id} />}
						checked={a.id === id}
						popoverTarget={ID}
						popoverTargetAction="hide"
						onClick={() => choose(a.id)}
					>
						{a.label}
					</MenuItem>
				))}
			</Popover>
		</div>
	);
}

const AppIcon = ({ id }: { id: string }) => <img src={`/apps/${id}.svg`} alt="" className="size-4 flex-none" />;
