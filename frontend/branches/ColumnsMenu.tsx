import { ColumnsIcon } from '@phosphor-icons/react';
import { useId, useRef } from 'react';
import Button from '../ui/Button';
import Checkbox from '../ui/Checkbox';
import { Popover } from '../ui/Popover';
import { Row } from '../ui/Row';
import { COLUMNS, type Column, type Shown } from './columns';

type Props = { shown: Shown; onToggle: (key: Column) => void };

/** A button that opens a checklist of the log's columns, under the button's right edge. */
export default function ColumnsMenu({ shown, onToggle }: Props) {
	const id = useId();
	const menu = useRef<HTMLDivElement>(null);
	return (
		<>
			<Button
				variant="quiet"
				icon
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
			</Button>
			<Popover ref={menu} id={id} className="w-52">
				{COLUMNS.map((c) => (
					<Row as="div" key={c.key} data-capsule>
						<label className="flex flex-1 cursor-pointer items-center gap-2 self-stretch">
							<Checkbox checked={shown[c.key]} onChange={() => onToggle(c.key)} />
							{c.label}
						</label>
					</Row>
				))}
			</Popover>
		</>
	);
}
