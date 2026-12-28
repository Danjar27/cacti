import { type ReactNode, useEffect, useRef } from 'react';
import { MenuItem as Item, MenuSeparator, Popover } from './Popover';

export type MenuItem = { label: string; onClick: () => void; disabled?: boolean; icon?: ReactNode } | 'sep';
export type MenuState = { x: number; y: number; items: MenuItem[] } | null;

/** A menu at the pointer. It closes on a click, on Escape or when the window loses focus. */
export default function ContextMenu({
	menu,
	onClose,
	focusFirst,
}: {
	menu: MenuState;
	onClose: () => void;
	focusFirst?: boolean;
}) {
	const container = useRef<HTMLDivElement>(null);
	const visible = !!menu;
	useEffect(() => {
		if (visible && focusFirst) {
			container.current?.querySelector('button')?.focus({ preventScroll: true });
		}
	}, [visible, focusFirst]);
	useEffect(() => {
		if (!menu) {
			return;
		}
		const close = () => onClose();
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
		window.addEventListener('click', close);
		window.addEventListener('blur', close);
		window.addEventListener('keydown', esc);
		return () => {
			window.removeEventListener('click', close);
			window.removeEventListener('blur', close);
			window.removeEventListener('keydown', esc);
		};
	}, [menu, onClose]);
	if (!menu) {
		return null;
	}
	const top = Math.min(menu.y, window.innerHeight - menu.items.length * 36 - 16);
	return (
		<Popover
			popover="manual"
			ref={(el) => {
				container.current = el;
				if (el && !el.matches(':popover-open')) {
					el.showPopover();
				}
			}}
			className="min-w-55"
			style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.max(4, top) }}
		>
			{menu.items.map((it, i) =>
				it === 'sep' ? (
					<MenuSeparator key={i} />
				) : (
					<Item
						key={i}
						icon={it.icon}
						disabled={it.disabled}
						onClick={() => {
							onClose();
							it.onClick();
						}}
					>
						{it.label}
					</Item>
				),
			)}
		</Popover>
	);
}
