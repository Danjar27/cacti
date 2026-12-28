// Pinned branches, remembered per repository. Keys are `kind + name`, like the tree's selection.
const DEFAULT_PINS = ['LocalBranchmain', 'LocalBranchmaster'];
const storageKey = (root: string) => `cacti:pins:${root}`;

/**
 * The default applies only until the user first pins or unpins, so an unpinned main stays unpinned.
 * @internal exported for tests
 */
export const parsePins = (stored: string | null): string[] => (stored === null ? DEFAULT_PINS : JSON.parse(stored));

export const togglePin = (pins: string[], key: string): string[] =>
	pins.includes(key) ? pins.filter((p) => p !== key) : [...pins, key];

export const loadPins = (root: string) => parsePins(localStorage.getItem(storageKey(root)));
export const savePins = (root: string, pins: string[]) => localStorage.setItem(storageKey(root), JSON.stringify(pins));

// Sections start collapsed; the ones the user opens stay open.
const SECTIONS_KEY = 'cacti:sections';
const readSections = (): Record<string, boolean> => {
	try {
		return JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? '{}');
	} catch {
		return {};
	}
};
export const loadSectionOpen = (title: string) => readSections()[title] === true;
export const saveSectionOpen = (title: string, open: boolean) =>
	localStorage.setItem(SECTIONS_KEY, JSON.stringify({ ...readSections(), [title]: open }));
