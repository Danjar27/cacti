import { CaretDownIcon, CaretRightIcon } from '@phosphor-icons/react';

/** Expand/collapse marker for tree folders and sections. */
export default function Caret({ open }: { open: boolean }) {
	const Icon = open ? CaretDownIcon : CaretRightIcon;
	return <Icon className="flex-none text-on-neutral-variant" size={12} weight="bold" aria-hidden="true" />;
}
