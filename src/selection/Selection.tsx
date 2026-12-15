import { CodeIcon, CopyIcon } from '@phosphor-icons/react';
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { RepoInfo } from '../bindings/RepoInfo';
import ContextMenu from '../ui/ContextMenu';
import { toast } from '../ui/Toast';
import { type Interval, markdown, type Row, type Selection, type Source, select } from './context';

export const Checkout = createContext<RepoInfo | null>(null);

export type LineModel = {
	read: (range: Interval) => Row[];
	section: (anchor: number) => Interval;
	paint?: (selection: Selection | null) => void;
	reveal?: (index: number) => void;
};

export function useLines(source: Source) {
	const repo = useContext(Checkout);
	const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
	const menuOpen = useRef(false);
	const dismiss = useCallback(() => {
		menuOpen.current = false;
		setPoint(null);
	}, []);
	const open = useCallback((x: number, y: number) => {
		menuOpen.current = true;
		setPoint({ x, y });
	}, []);

	const host = useRef<HTMLElement>(null);
	const [state, setState] = useState<{ identity: string; range: Selection } | null>(null);
	const model = useRef<LineModel | null>(null);
	const clear = useRef(() => {});
	const { path, comparison, oldPath } = source;
	const identity = JSON.stringify([path, oldPath, comparison, repo?.root, repo?.head.branch, repo?.head.short_hash]);
	useLayoutEffect(() => {
		const root = host.current;
		if (!root) {
			return;
		}
		let active: Selection | null = null;
		let dragX: number | undefined;
		let cursor = 0;
		root.tabIndex = 0;
		function firstVisible() {
			return Number(root?.querySelector<HTMLElement>('[data-row]')?.dataset.row ?? 0);
		}

		const update = (next: Selection | null) => {
			dismiss();
			active = next;
			model.current?.paint?.(next);
			setState(next ? { identity, range: next } : null);
		};
		clear.current = () => update(null);
		update(null);
		function choose(index: number, extend: boolean) {
			const data = model.current;
			if (!data || index < 0) {
				return;
			}
			const anchor = extend && active ? active.anchor : index;
			const section = data.section(anchor);
			if (section.last < section.first) {
				return;
			}
			const next = select(anchor, index, section);
			cursor = index < anchor ? next.first : next.last;
			update(next);
		}
		function hit(target: EventTarget | null) {
			const cell = target instanceof Element ? target.closest<HTMLElement>('[data-row]') : null;
			return cell && root?.contains(cell) ? Number(cell.dataset.row) : -1;
		}
		function down(e: MouseEvent) {
			const index = hit(e.target);
			if (e.button !== 0 || e.ctrlKey) {
				return;
			}
			if (index < 0) {
				if (active) {
					update(null);
				}
				return;
			}
			e.preventDefault();
			window.getSelection()?.removeAllRanges();
			root?.focus({ preventScroll: true });
			dragX = e.clientX;
			choose(index, e.shiftKey);
		}
		// Keep tracking the original gutter column when the pointer drifts over the code.
		function move(e: MouseEvent) {
			if (dragX === undefined) {
				return;
			}
			const index = hit(document.elementFromPoint(dragX, e.clientY));
			if (index >= 0 && index !== cursor) {
				choose(index, true);
			}
		}
		function up(e: MouseEvent) {
			move(e);
			dragX = undefined;
		}
		function cancel() {
			dragX = undefined;
		}
		function context(e: MouseEvent) {
			if (!active || !(e.target instanceof Element) || !e.target.closest('.line-picked, [data-row].picked')) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			open(e.clientX, e.clientY);
		}
		function onEscape(e: KeyboardEvent) {
			if (!active || !root?.getClientRects().length || document.querySelector(':popover-open')) {
				return;
			}
			e.preventDefault();
			e.stopPropagation();
			if (menuOpen.current) {
				dismiss();
			} else {
				update(null);
			}
			root.focus({ preventScroll: true });
		}
		function key(e: KeyboardEvent) {
			if (e.key === 'Escape') {
				onEscape(e);
				return;
			}
			if (e.target !== root || e.metaKey || e.ctrlKey || e.altKey) {
				return;
			}
			if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
				showOptions(e);
				return;
			}
			navigate(e);
		}
		function showOptions(e: KeyboardEvent) {
			const rect = root?.querySelector('.line-picked')?.getBoundingClientRect();
			if (rect) {
				e.preventDefault();
				open(rect.left, rect.bottom);
			}
		}
		function navigate(e: KeyboardEvent) {
			if (e.key === ' ') {
				e.preventDefault();
				choose(active ? cursor : firstVisible(), false);
				return;
			}
			if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
				return;
			}
			e.preventDefault();
			step(e);
		}
		function step(e: KeyboardEvent) {
			if (!active) {
				cursor = firstVisible();
			}
			const next = cursor + (e.key === 'ArrowDown' ? 1 : -1);
			const section = model.current?.section(cursor);
			if (!section || next < section.first || next > section.last) {
				return;
			}
			choose(next, e.shiftKey);
			model.current?.reveal?.(cursor);
			root?.querySelector<HTMLElement>(`[data-row="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
		}
		root.addEventListener('contextmenu', context, true);
		root.addEventListener('mousedown', down, true);
		window.addEventListener('mousemove', move);
		window.addEventListener('blur', cancel);
		window.addEventListener('mouseup', up);
		window.addEventListener('keydown', key, true);
		return () => {
			root.removeEventListener('contextmenu', context, true);
			root.removeEventListener('mousedown', down, true);
			window.removeEventListener('mousemove', move);
			window.removeEventListener('blur', cancel);
			window.removeEventListener('mouseup', up);
			window.removeEventListener('keydown', key, true);
		};
	}, [identity, dismiss, open]);
	const range = state?.identity === identity ? state.range : null;

	let controls = null;
	if (repo && range && model.current && point) {
		const rows = model.current.read(range);
		const copy = async (agent: boolean) => {
			try {
				await navigator.clipboard.writeText(
					agent ? markdown(repo, source, rows) : rows.map((row) => row.text).join('\n'),
				);
				toast(agent ? 'Copied for agent' : 'Code block copied');
			} catch {
				toast('Could not copy. Check clipboard access and try again.', 'error');
			}
		};
		controls = createPortal(
			<ContextMenu
				focusFirst
				menu={{
					...point,
					items: [
						{ label: 'Copy code block', icon: <CopyIcon size={15} />, onClick: () => copy(false) },
						{ label: 'Copy for agent', icon: <CodeIcon size={15} />, onClick: () => copy(true) },
					],
				}}
				onClose={dismiss}
			/>,
			document.body,
		);
	}
	return { host, model, range, controls, clear };
}
