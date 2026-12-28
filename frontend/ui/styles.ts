/** Class strings shared by several views. */
import type { FileStatus } from '../bindings/FileStatus';

/** A shortcut hint shown while ⌥ is held. Absolute, on the corner of a `relative` button, so it never shifts the layout. */
export const keyHint =
	'pointer-events-none absolute -top-2.5 -right-1 z-10 rounded-tag bg-neutral-container-high px-2 text-caption font-semibold text-on-neutral shadow-popover';
/** The corners of a project's tile. */
export const tile = 'rounded-tile';
export const count = 'text-caption font-medium text-on-neutral-variant';
export const columns = 'flex min-h-0 min-w-0 flex-1 px-(--pane-gap)';
export const scroll = 'min-h-0 flex-1 overflow-auto';
export const empty = 'p-6 text-center text-on-neutral-variant';
export const errorText = 'mt-2 text-error';
export const mono = 'font-mono text-code';
export const small = 'text-caption';
export const dialogTitle = 'text-title text-on-neutral';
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
