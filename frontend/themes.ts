import { useEffect, useState, useSyncExternalStore } from 'react';

// Every file in frontend/themes/ is a theme: it is loaded here and listed in Settings. Nothing else needs to change.
import.meta.glob('./themes/*.css', { eager: true });
const sources = import.meta.glob('./themes/*.css', { eager: true, query: '?raw', import: 'default' }) as Record<
	string,
	string
>;

export type Theme = { id: string; name: string };
export type Mode = 'system' | 'light' | 'dark';

const FALLBACK = 'cacti';
export const THEMES: Theme[] = Object.entries(sources)
	.map(([path, css]) => ({
		id: path.replace(/^.*\/(.+)\.css$/, '$1'),
		name: /--theme-name:\s*"([^"]+)"/.exec(css)?.[1] ?? path,
	}))
	.sort((a, b) => Number(b.id === FALLBACK) - Number(a.id === FALLBACK) || a.name.localeCompare(b.name));

export const MODES: Mode[] = ['system', 'light', 'dark'];

const KEY = 'cacti:theme';
type Choice = { theme: string; mode: Mode };

function load(): Choice {
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		const theme = THEMES.some((t) => t.id === saved.theme) ? saved.theme : FALLBACK;
		return { theme, mode: MODES.includes(saved.mode) ? saved.mode : 'system' };
	} catch {
		return { theme: FALLBACK, mode: 'system' };
	}
}

const dark = window.matchMedia('(prefers-color-scheme: dark)');

function apply({ theme, mode }: Choice) {
	const root = document.documentElement;
	root.dataset.theme = theme;
	const system = dark.matches ? 'dark' : 'light';
	root.dataset.mode = mode === 'system' ? system : mode;
}

let choice = load();
apply(choice);
dark.addEventListener('change', () => apply(choice));

/** The chosen theme and mode, kept in localStorage and applied to the document. */
export function useTheme() {
	const [value, setValue] = useState(choice);
	useEffect(() => {
		choice = value;
		apply(value);
		localStorage.setItem(KEY, JSON.stringify(value));
	}, [value]);
	return [value, setValue] as const;
}

/** Runs when the document's theme or mode changes. Returns the unsubscribe. */
export function onThemeChange(fn: () => void) {
	const observer = new MutationObserver(fn);
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
	return () => observer.disconnect();
}

/** The mode in effect: the saved choice with `system` resolved to the OS, live. */
export function useResolvedMode() {
	return useSyncExternalStore(onThemeChange, () => document.documentElement.dataset.mode);
}

/** xterm colors from the current tokens. */
export function termTheme() {
	const css = getComputedStyle(document.documentElement);
	const c = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
	return {
		background: c('neutral-container'),
		foreground: c('on-neutral'),
		cursor: c('primary'),
		selectionBackground: c('primary-container'),
		red: c('error'),
		green: c('added'),
		yellow: c('caution'),
		blue: c('primary'),
		magenta: c('branch'),
		cyan: c('tag'),
	};
}
