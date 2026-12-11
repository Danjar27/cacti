/** Class strings shared by several views. */
import type { FileStatus } from '../bindings/FileStatus';
import { cn } from './cn';

const btn =
	'inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-sm border border-control px-2.5 py-0.5 leading-5 text-fg-strong enabled:hover:bg-border';

export const button = {
	base: btn,
	primary: cn(btn, 'border-accent bg-accent text-white enabled:hover:bg-accent-hover'),
	danger: cn(btn, 'border-[#7a3a3f] text-[#f0a0a6]'),
	icon: cn(btn, 'border-transparent px-1.5'),
};

export const field = 'min-w-0 rounded-sm border border-control bg-bg px-2 py-0.75 outline-none focus:border-accent';
export const row = 'flex min-h-5.5 w-full items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 text-left';
export const rowBadge = 'ml-auto flex items-center gap-1 text-[11px] text-faint';
export const sectionHeader =
	'flex items-center gap-1.5 px-2.5 pt-2.5 pb-1 text-[10px] uppercase tracking-[0.07em] text-muted';
export const sectionAction =
	'flex items-center rounded-[3px] px-1 text-[12px] normal-case tracking-normal text-modified hover:bg-border';
export const toolbar = 'flex items-center gap-1.5 border-b border-border px-2 py-1.5';
export const panelHead = 'flex items-center gap-2.5 border-b border-border bg-panel px-2.5 py-1';
export const columns = 'flex min-h-0 min-w-0 flex-1';
export const column = 'flex min-h-0 min-w-0 flex-col border-r border-border last:border-r-0';
export const scroll = 'min-h-0 flex-1 overflow-auto';
export const empty = 'p-5 text-center text-muted';
export const errorText = 'mt-2.5 text-danger';
export const mono = 'font-mono text-[12px]';
export const small = 'text-[11px]';
export const overlay = 'fixed inset-0 z-40 flex items-center justify-center bg-[#0008]';
export const dialog =
	'flex w-110 max-w-[92vw] flex-col gap-2.5 rounded-lg border border-control bg-panel p-4 shadow-[0_16px_50px_#000c]';
export const dialogTitle = 'text-[14px] font-semibold text-fg-strong';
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
