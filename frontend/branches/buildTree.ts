export type TreeNode = { label: string; fullName?: string; children: TreeNode[] };

/**
 * Turns slash-separated names into a folder tree: folders first, then leaves, alphabetical.
 * `first`, if given, leads the leaves of its own folder.
 */
export function buildTree(names: string[], first?: string): TreeNode[] {
	const root: TreeNode = { label: '', children: [] };
	// Nodes by path, folders with a trailing slash, so a folder of thousands stays quick.
	const seen = new Map<string, TreeNode>();
	for (const name of names) {
		// A trailing slash names a folder shown collapsed and empty (ignored folders).
		const folder = name.endsWith('/');
		const parts = name.split('/').filter(Boolean);
		let node = root;
		let path = '';
		parts.forEach((part, i) => {
			const leaf = i === parts.length - 1 && !folder;
			path += `${part}/`;
			const key = leaf ? name : path;
			let child = seen.get(key);
			if (!child) {
				child = { label: part, children: [], ...(leaf ? { fullName: name } : {}) };
				node.children.push(child);
				seen.set(key, child);
			}
			node = child;
		});
	}
	const sort = (nodes: TreeNode[]): TreeNode[] =>
		nodes
			.sort(
				(a, b) =>
					Number(!!a.fullName) - Number(!!b.fullName) ||
					Number(b.fullName === first) - Number(a.fullName === first) ||
					a.label.localeCompare(b.label),
			)
			.map((n) => ({ ...n, children: sort(n.children) }));
	return sort(root.children);
}

/** Merges folder chains with a single folder child into one node (`a/b/c`), like IntelliJ. */
export function compactTree(nodes: TreeNode[]): TreeNode[] {
	return nodes.map((n) => {
		let cur = n;
		while (!cur.fullName && cur.children.length === 1 && !cur.children[0].fullName) {
			const only = cur.children[0];
			cur = { ...only, label: `${cur.label}/${only.label}` };
		}
		return { ...cur, children: compactTree(cur.children) };
	});
}
