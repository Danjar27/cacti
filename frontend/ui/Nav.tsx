import { XIcon } from '@phosphor-icons/react';
import type { ComponentProps, ReactNode } from 'react';
import { control } from './Button';
import { cn } from './cn';

/** A row or column of items where one is current: app tabs, segmented controls, settings sections, file tabs. */
export function Nav({
	label,
	vertical,
	bare,
	onWindow,
	tabs,
	className,
	children,
}: {
	label: string;
	vertical?: boolean;
	/** No track behind the items. */
	bare?: boolean;
	/** For a track that sits on the window, not in a panel: it lifts instead of sinking. */
	onWindow?: boolean;
	/** Tabs over their content: the ends round fully at the top only. */
	tabs?: boolean;
	className?: string;
	children: ReactNode;
}) {
	return (
		<nav
			aria-label={label}
			className={cn(
				'flex flex-none',
				{
					// A column sits on its own faintly tinted surface.
					'stack flex-col gap-1 rounded-panel bg-on-neutral/3 p-2': vertical,
					'track gap-[2px]': !vertical,
					tabs,
					'rounded-control p-(--track-pad)': !vertical && !bare,
					'bg-neutral-container-low': !vertical && !bare && !onWindow,
					'bg-neutral-container': !vertical && !bare && !!onWindow,
				},
				className,
			)}
		>
			{children}
		</nav>
	);
}

type ItemProps = ComponentProps<'button'> & {
	current?: boolean;
	icon?: ReactNode;
	count?: number;
	/** Adds a small close button beside the label. Set `closeLabel` with it. */
	onClose?: () => void;
	closeLabel?: string;
};

/** One item of a `Nav`. `className` is for layout only and applies to the capsule. */
export function NavItem({
	current,
	icon,
	count,
	onClose,
	closeLabel,
	className,
	children,
	type = 'button',
	...props
}: ItemProps) {
	return (
		<div
			data-capsule
			className={cn(
				'flex min-w-0 items-center rounded-control font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
				control.height,
				{
					'bg-current-item text-on-neutral': current,
					'text-on-neutral-variant hover:bg-hover hover:text-on-neutral active:bg-press': !current,
				},
				className,
			)}
		>
			<button
				type={type}
				aria-current={current ? 'true' : undefined}
				className={cn(
					'flex h-full min-w-0 flex-1 items-center gap-2 whitespace-nowrap rounded-[inherit] outline-none',
					control.pad,
					{ 'pr-[6px]': !!onClose },
				)}
				{...props}
			>
				{icon}
				<span className="min-w-0 truncate">{children}</span>
				{count !== undefined && <span className="text-caption font-medium">{count}</span>}
			</button>
			{onClose && (
				<button
					type="button"
					aria-label={closeLabel}
					onClick={onClose}
					className="mr-[6px] flex size-4 flex-none items-center justify-center rounded-full outline-none hover:bg-hover active:bg-press"
				>
					<XIcon size={10} weight="bold" aria-hidden="true" />
				</button>
			)}
		</div>
	);
}
