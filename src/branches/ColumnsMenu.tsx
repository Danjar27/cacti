import { ColumnsIcon } from '@phosphor-icons/react';
import { useId, useRef } from 'react';
import Checkbox from '../ui/Checkbox';
import { cn } from '../ui/cn';
import { searchRadius } from '../ui/SearchField';
import { field } from '../ui/styles';
import { COLUMNS, type Column, type Shown } from './columns';

type Props = { shown: Shown; onToggle: (key: Column) => void };

/** A button that opens a checklist of the log's columns, under the button's right edge. */
export default function ColumnsMenu({ shown, onToggle }: Props) {
	const id = useId();
	const menu = useRef<HTMLDivElement>(null);
	return (
		<>
			<button
				type="button"
				className={cn(field, 'flex flex-none items-center text-muted', searchRadius)}
				title="Columns"
				aria-label="Columns"
				popoverTarget={id}
				onClick={(e) => {
					const r = e.currentTarget.getBoundingClientRect();
					const m = menu.current;
					if (m) {
						m.style.top = `${r.bottom + 4}px`;
						m.style.right = `${window.innerWidth - r.right}px`;
					}
				}}
			>
				<ColumnsIcon aria-hidden="true" />
			</button>
			<div
				ref={menu}
				id={id}
				popover="auto"
				className="inset-auto m-0 w-52 rounded-xl border border-border-strong bg-control p-1.5 text-fg shadow-popover"
			>
				{COLUMNS.map((c) => (
					<label
						key={c.key}
						className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-active"
					>
						<Checkbox checked={shown[c.key]} onChange={() => onToggle(c.key)} />
						{c.label}
					</label>
				))}
			</div>
		</>
	);
}
