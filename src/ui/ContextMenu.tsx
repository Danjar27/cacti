import { useEffect } from 'react';

export type MenuItem = { label: string; onClick: () => void; disabled?: boolean } | 'sep';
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
	const top = Math.min(menu.y, window.innerHeight - menu.items.length * 26 - 16);
	return (
		<div className="ctx" style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.max(4, top) }}>
			{menu.items.map((it, i) =>
				it === 'sep' ? (
					<hr key={i} />
				) : (
					<button
						type="button"
						key={i}
						disabled={it.disabled}
						onClick={() => {
							onClose();
							it.onClick();
						}}
					>
						{it.label}
					</button>
				),
			)}
		</div>
	);
}
