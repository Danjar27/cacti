import { type ReactNode, useEffect } from 'react';

export type MenuItem = { label: string; onClick: () => void; disabled?: boolean; icon?: ReactNode } | 'sep';
export type MenuState = { x: number; y: number; items: MenuItem[] } | null;

export default function ContextMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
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
	const top = Math.min(menu.y, window.innerHeight - menu.items.length * 30 - 16);
	return (
		<div
			className="fixed z-50 min-w-55 rounded-xl border border-border-strong bg-control p-1.5 shadow-popover"
			style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.max(4, top) }}
		>
			{menu.items.map((it, i) =>
				it === 'sep' ? (
					<hr key={i} className="mx-2 my-1 border-border-strong" />
				) : (
					<button
						type="button"
						key={i}
						className="flex h-7.5 w-full items-center gap-2 rounded-sm px-2.5 text-left enabled:hover:bg-active enabled:hover:text-fg-strong"
						disabled={it.disabled}
						onClick={() => {
							onClose();
							it.onClick();
						}}
					>
						{it.icon}
						{it.label}
					</button>
				),
			)}
		</div>
	);
}
