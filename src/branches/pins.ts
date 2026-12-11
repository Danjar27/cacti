// Pinned branches, remembered per repository. Keys are `kind + name`, like the tree's selection.
const DEFAULT_PINS = ['LocalBranchmain', 'LocalBranchmaster'];
const storageKey = (root: string) => `cacti:pins:${root}`;

/** The default applies only until the user first pins or unpins, so an unpinned main stays unpinned. */
export const parsePins = (stored: string | null): string[] => (stored === null ? DEFAULT_PINS : JSON.parse(stored));

export const togglePin = (pins: string[], key: string): string[] =>
	pins.includes(key) ? pins.filter((p) => p !== key) : [...pins, key];

export const loadPins = (root: string) => parsePins(localStorage.getItem(storageKey(root)));
export const savePins = (root: string, pins: string[]) => localStorage.setItem(storageKey(root), JSON.stringify(pins));
