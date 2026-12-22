import { useEffect, useState } from 'react';

export type HotkeyAction =
	| 'terminal'
	| 'console'
	| 'newWindow'
	| 'openRepo'
	| 'refresh'
	| 'history'
	| 'search'
	| 'closeFile';

export const HOTKEYS: { id: HotkeyAction; label: string; fallback: string; group: string }[] = [
	{ id: 'terminal', label: 'Toggle terminal', fallback: 'Shift+Meta+J', group: 'Panels' },
	{ id: 'console', label: 'Toggle console', fallback: 'Shift+Meta+C', group: 'Panels' },
	{ id: 'newWindow', label: 'New tab', fallback: 'Shift+Meta+N', group: 'Project' },
	{ id: 'openRepo', label: 'Open project', fallback: 'Meta+O', group: 'Project' },
	{ id: 'refresh', label: 'Refresh', fallback: 'Meta+R', group: 'Project' },
	{ id: 'search', label: 'Search project', fallback: 'Meta+K', group: 'Project' },
	{ id: 'closeFile', label: 'Close file', fallback: 'Meta+W', group: 'Project' },
	{ id: 'history', label: 'Toggle file history', fallback: 'Shift+Meta+H', group: 'Panels' },
];

/** True while Settings is recording a shortcut, so the app doesn't act on it. */
export const capture = { active: false };

export type Bindings = Record<HotkeyAction, string>;

// v2 stores only the shortcuts changed from their defaults, so new defaults reach everyone.
const KEY = 'cacti:hotkeys:v2';
const MODIFIER_CODES = /^(Meta|Control|Alt|Shift)(Left|Right)$/;

const defaults = (): Bindings => Object.fromEntries(HOTKEYS.map((h) => [h.id, h.fallback])) as Bindings;

export const loadBindings = (): Bindings => {
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		return { ...defaults(), ...saved };
	} catch {
		return defaults();
	}
};

/** "Shift+Meta+N" (Ctrl, Alt, Shift, Meta order) for a key event, or null for a lone modifier. Uses the physical key so Shift doesn't change it. */
export const comboOf = (e: KeyboardEvent): string | null => {
	if (MODIFIER_CODES.test(e.code)) {
		return null;
	}
	const key = e.code.replace(/^(Key|Digit)/, '');
	const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta'].filter(Boolean);
	return [...mods, key].join('+');
};

const SYMBOLS: Record<string, string> = { Meta: '⌘', Ctrl: '⌃', Alt: '⌥', Shift: '⇧' };
export const prettyCombo = (combo: string) =>
	combo
		.split('+')
		.map((p) => SYMBOLS[p] ?? p)
		.join('');

/** The bindings, kept in localStorage. */
export function useBindings() {
	const [bindings, setBindings] = useState(loadBindings);
	useEffect(() => {
		const changed = HOTKEYS.filter((h) => bindings[h.id] !== h.fallback).map((h) => [h.id, bindings[h.id]]);
		localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(changed)));
	}, [bindings]);
	return [bindings, setBindings] as const;
}

/** How long ⌥ is held, with no other key, before the shortcut hints show. */
const HINT_DELAY_MS = 200;

/** True while ⌥ is held, once the hint delay has passed. */
export function useHintKeyHeld() {
	const [held, setHeld] = useState(false);
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		// Shown after a short hold with no other key; pressing one means the user knows the shortcuts. Hidden at once on release.
		const press = (e: KeyboardEvent) => {
			if (e.key !== 'Alt') {
				clearTimeout(timer);
			} else if (!e.repeat) {
				timer = setTimeout(() => setHeld(true), HINT_DELAY_MS);
			}
		};
		const reset = () => {
			clearTimeout(timer);
			setHeld(false);
		};
		const release = (e: KeyboardEvent) => e.key === 'Alt' && reset();
		window.addEventListener('keydown', press, true);
		window.addEventListener('keyup', release);
		window.addEventListener('blur', reset);
		return () => {
			clearTimeout(timer);
			window.removeEventListener('keydown', press, true);
			window.removeEventListener('keyup', release);
			window.removeEventListener('blur', reset);
		};
	}, []);
	return held;
}
