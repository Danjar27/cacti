import { useEffect, useState } from 'react';

export type HotkeyAction = 'terminal' | 'console' | 'newWindow' | 'openRepo';

export const HOTKEYS: { id: HotkeyAction; label: string; fallback: string; group: string }[] = [
	{ id: 'terminal', label: 'Toggle terminal', fallback: 'Meta+J', group: 'Panels' },
	{ id: 'console', label: 'Toggle console', fallback: 'Meta+C', group: 'Panels' },
	{ id: 'newWindow', label: 'New window', fallback: 'Shift+Meta+N', group: 'Project' },
	{ id: 'openRepo', label: 'Open project', fallback: 'Meta+O', group: 'Project' },
];

/** True while Settings is recording a shortcut, so the app doesn't act on it. */
export const capture = { active: false };

export type Bindings = Record<HotkeyAction, string>;

const KEY = 'cacti:hotkeys';
const MODIFIER_CODES = /^(Meta|Control|Alt|Shift)(Left|Right)$/;

const defaults = (): Bindings => Object.fromEntries(HOTKEYS.map((h) => [h.id, h.fallback])) as Bindings;

export const loadBindings = (): Bindings => {
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		// ponytail: ⇧⌘J was the console's old default, saved with every binding; drop it so the new default applies.
		if (saved.console === 'Shift+Meta+J') {
			delete saved.console;
		}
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
	useEffect(() => localStorage.setItem(KEY, JSON.stringify(bindings)), [bindings]);
	return [bindings, setBindings] as const;
}

/** True when the page or the focused field has selected text. */
export const hasSelection = () => {
	const el = document.activeElement;
	// The terminal keeps its own selection, so treat it as selected.
	if (el?.closest('.xterm')) {
		return true;
	}
	const inField = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
	return inField ? el.selectionStart !== el.selectionEnd : !!window.getSelection()?.toString();
};
