/** Class strings shared by several views. */
import type { FileStatus } from '../bindings/FileStatus';
import { cn } from './cn';

const btn =
	'inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong px-3.5 font-medium text-fg-strong enabled:hover:bg-active';

export const button = {
	base: btn,
	primary: cn(btn, 'border-transparent bg-accent-tint text-accent enabled:hover:bg-selection'),
	danger: cn(btn, 'text-danger enabled:hover:bg-danger-tint'),
	icon: cn(btn, 'w-8 border-transparent px-0 text-subtle enabled:hover:text-fg-strong'),
	small: cn(btn, 'h-6.5 px-2.5 text-sm'),
};

export const field =
	'h-8.5 min-w-0 rounded-lg border border-transparent bg-control px-3 outline-none focus:border-accent';
export const row = 'flex min-h-7 w-full items-center gap-2 whitespace-nowrap rounded-sm px-2 text-left';
export const rowBadge = 'ml-auto flex flex-none items-center gap-1.5 text-xs text-muted';
/** A shortcut hint shown while ⌘ is held. Absolute, on the corner of a `relative` button, so it never shifts the layout. */
export const keyHint =
	'pointer-events-none absolute -top-2.5 -right-1 z-10 rounded-md border border-border-strong bg-control px-1.5 text-xs font-medium text-fg-strong shadow-popover';
export const count = 'text-xs font-medium text-muted';
export const sectionHeader = 'flex items-center gap-2 px-2 pt-4 pb-1.5 text-sm font-semibold text-subtle';
export const sectionAction =
	'flex h-6 items-center rounded-full px-2 text-sm font-medium text-accent hover:bg-accent-tint';
/** Icon-only section actions stay gray; the accent is for text actions. */
export const sectionIcon = cn(sectionAction, 'text-muted hover:bg-active hover:text-fg-strong');
export const toolbar = 'flex items-center gap-2 p-2';
export const panelHead = 'flex items-center gap-2.5 px-4 py-2';
export const columns = 'flex min-h-0 min-w-0 flex-1 px-2';
export const card = 'overflow-hidden rounded-xl border border-border bg-panel';
export const column = cn(card, 'flex min-h-0 min-w-0 flex-col');
export const scroll = 'min-h-0 flex-1 overflow-auto';
/** Lists never scroll sideways: rows cut long names with an ellipsis. */
export const list = 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-2';
export const empty = 'p-6 text-center text-muted';
export const errorText = 'mt-2.5 text-danger';
export const mono = 'font-mono text-sm';
export const small = 'text-xs';
export const overlay = 'fixed inset-0 z-40 flex items-center justify-center bg-black/60';
export const dialog =
	'flex w-110 max-w-[92vw] flex-col gap-3 rounded-xl border border-border-strong bg-panel p-5 shadow-popover';
export const dialogTitle = 'text-lg font-semibold text-fg-strong';
export const dialogButtons = 'mt-1 flex justify-end gap-2';

export const fileStatus: Record<FileStatus, string> = {
	Added: 'text-added',
	Untracked: 'text-added',
	Modified: 'text-modified',
	Renamed: 'text-modified',
	Copied: 'text-modified',
	TypeChanged: 'text-modified',
	Deleted: 'text-deleted line-through',
	Conflicted: 'text-danger',
};
