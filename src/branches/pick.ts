export type Pick = { marked: string[]; anchor: string };

/**
 * A click with Shift marks the range between the anchor and the clicked key; with ⌘/Ctrl it toggles
 * that key. Null for a plain click, which clears the marks.
 */
export function pick(
	e: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
	marked: string[],
	anchor: string | null,
	key: string,
	order: string[],
): Pick | null {
	const from = anchor ? order.indexOf(anchor) : -1;
	if (e.shiftKey && from >= 0) {
		const [a, b] = [from, order.indexOf(key)].sort((x, y) => x - y);
		return { marked: order.slice(a, b + 1), anchor: anchor as string };
	}
	if (e.metaKey || e.ctrlKey) {
		const base = marked.length > 0 || !anchor ? marked : [anchor];
		return { marked: base.includes(key) ? base.filter((k) => k !== key) : [...base, key], anchor: key };
	}
	return null;
}
