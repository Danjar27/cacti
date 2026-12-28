import type { ReactNode } from 'react';
import { cn } from './cn';

const tones = {
	branch: 'bg-branch/15 text-branch',
	tag: 'bg-tag/15 text-tag',
	added: 'bg-added/15 text-added',
	error: 'bg-error/15 text-error',
	caution: 'bg-caution/15 text-caution',
	neutral: 'bg-on-neutral-variant/15 text-on-neutral-variant',
};

/** A small capsule label, such as a branch or tag name, in the tone of what it names. */
export default function Tag({
	tone,
	icon,
	children,
}: {
	tone: keyof typeof tones;
	icon?: ReactNode;
	children: ReactNode;
}) {
	return (
		<span
			className={cn(
				'inline-flex h-[19px] min-w-0 max-w-full items-center gap-1 whitespace-nowrap rounded-tag px-[6px] text-caption font-semibold',
				tones[tone],
			)}
		>
			{icon && <span className="flex-none">{icon}</span>}
			<span className="truncate">{children}</span>
		</span>
	);
}
