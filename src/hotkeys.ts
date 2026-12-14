import { useEffect, useState } from 'react';

export type HotkeyAction = 'terminal' | 'console' | 'newWindow' | 'openRepo';

export const HOTKEYS: { id: HotkeyAction; label: string; fallback: string }[] = [
	{ id: 'terminal', label: 'Toggle terminal', fallback: 'Meta+J' },
	{ id: 'console', label: 'Toggle console', fallback: 'Shift+Meta+J' },
	{ id: 'newWindow', label: 'New window', fallback: 'Shift+Meta+N' },
	{ id: 'openRepo', label: 'Open project', fallback: 'Meta+O' },
];

export type Bindings = Record<HotkeyAction, string>;

const KEY = 'cacti:hotkeys';
const MODIFIER_CODES = /^(Meta|Control|Alt|Shift)(Left|Right)$/;

const defaults = (): Bindings => Object.fromEntries(HOTKEYS.map((h) => [h.id, h.fallback])) as Bindings;

export const loadBindings = (): Bindings => {
	try {
		return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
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
	useEffect(() => localStorage.setItem(KEY, JSON.stringify(bindings)), [bindings]);
	return [bindings, setBindings] as const;
}
