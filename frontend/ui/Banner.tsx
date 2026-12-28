import type { ReactNode } from 'react';

/** A notice that stays in the layout, with room for actions. */
export default function Banner({
	icon,
	actions,
	children,
}: {
	icon?: ReactNode;
	actions?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="flex items-center gap-2 rounded-card bg-caution-container py-2 pr-2 pl-4 text-on-neutral">
			{icon && <span className="flex flex-none text-caution">{icon}</span>}
			<div className="min-w-0 flex-1">{children}</div>
			{actions && <div className="flex flex-none items-center gap-2">{actions}</div>}
		</div>
	);
}
