/** Class strings shared by several views. */
import type { FileStatus } from '../bindings/FileStatus';
import { cn } from './cn';

const btn =
	'inline-flex h-8 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-outline px-4 font-medium text-on-neutral enabled:hover:bg-on-neutral/10';

export const button = {
	base: btn,
	primary: cn(btn, 'border-transparent bg-primary-container text-on-primary-container enabled:hover:bg-primary/25'),
	danger: cn(btn, 'text-error enabled:hover:bg-error-container'),
	icon: cn(btn, 'w-8 border-transparent px-0 text-on-neutral-variant enabled:hover:text-on-neutral'),
	small: cn(btn, 'h-6 px-2 text-body'),
};

export const field =
	'h-8 min-w-0 rounded-md border border-transparent bg-neutral-container-high px-4 outline-none focus:border-primary';
export const row = 'flex min-h-8 w-full items-center gap-2 whitespace-nowrap rounded-sm px-2 text-left';
export const rowBadge = 'ml-auto flex flex-none items-center gap-2 text-caption text-on-neutral-variant';
/** A shortcut hint shown while ⌥ is held. Absolute, on the corner of a `relative` button, so it never shifts the layout. */
export const keyHint =
	'pointer-events-none absolute -top-2.5 -right-1 z-10 rounded-md border border-outline bg-neutral-container-high px-2 text-caption font-medium text-on-neutral shadow-popover';
export const count = 'text-caption font-medium text-on-neutral-variant';
export const sectionHeader = 'flex items-center gap-2 px-2 pt-4 pb-2 text-body font-semibold text-on-neutral-variant';
const sectionAction =
	'flex h-6 items-center rounded-full px-2 text-body font-medium text-primary hover:bg-primary-container';
/** Icon-only section actions stay gray; the accent is for text actions. */
export const sectionIcon = cn(sectionAction, 'text-on-neutral-variant hover:bg-on-neutral/10 hover:text-on-neutral');
export const toolbar = 'flex items-center gap-2 p-2';
export const panelHead = 'flex items-center gap-2 px-4 py-2';
export const columns = 'flex min-h-0 min-w-0 flex-1 px-2';
export const card = 'overflow-hidden rounded-lg border border-outline-variant bg-neutral-container';
export const column = cn(card, 'flex min-h-0 min-w-0 flex-col');
export const scroll = 'min-h-0 flex-1 overflow-auto';
/** Lists never scroll sideways: rows cut long names with an ellipsis. */
export const list = 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-2';
export const empty = 'p-6 text-center text-on-neutral-variant';
export const errorText = 'mt-2 text-error';
export const mono = 'font-mono text-code';
export const small = 'text-caption';
export const overlay = 'fixed inset-0 z-40 flex items-center justify-center bg-scrim';
export const dialog =
	'flex w-110 max-w-[92vw] flex-col gap-4 rounded-lg border border-outline bg-neutral-container p-6 shadow-popover';
export const dialogTitle = 'font-head text-title text-on-neutral';
export const dialogButtons = 'mt-1 flex justify-end gap-2';

export const fileStatus: Record<FileStatus, string> = {
	Added: 'text-added',
	Untracked: 'text-added',
	Modified: 'text-modified',
	Renamed: 'text-modified',
	Copied: 'text-modified',
	TypeChanged: 'text-modified',
	Deleted: 'text-on-neutral-variant line-through',
	Conflicted: 'text-error',
};
