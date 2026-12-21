import { HOTKEYS } from '../hotkeys';
import type { Section } from '../settings/SettingsDialog';

export type SettingEntry = { label: string; section: Section; page?: boolean };

/** What the palette can find in Settings: each page, its options, and every shortcut. */
export const SETTINGS_INDEX: SettingEntry[] = [
	{ label: 'General', section: 'general', page: true },
	{ label: 'Reopen projects on launch', section: 'general' },
	{ label: 'Show blame in files', section: 'general' },
	{ label: 'Files', section: 'files', page: true },
	{ label: 'Hidden files and folders', section: 'files' },
	{ label: 'Show untracked and ignored files', section: 'files' },
	{ label: 'Appearance', section: 'appearance', page: true },
	{ label: 'Theme', section: 'appearance' },
	{ label: 'Shortcuts', section: 'shortcuts', page: true },
	...HOTKEYS.map((h) => ({ label: `Shortcut: ${h.label}`, section: 'shortcuts' as const })),
	{ label: 'About', section: 'about', page: true },
];
