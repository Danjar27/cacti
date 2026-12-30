import type { FileChange } from '../bindings/FileChange';
import type { MenuItem } from '../ui/ContextMenu';

export const OPEN_IN_FILES = 'cacti:openInFiles';

/** The menu item that shows a changed file in the Files tab. A deleted file has nothing to show. */
export const openInFiles = (f: FileChange): MenuItem => ({
	label: 'Open in Files',
	disabled: f.status === 'Deleted',
	onClick: () => window.dispatchEvent(new CustomEvent(OPEN_IN_FILES, { detail: f.path })),
});
