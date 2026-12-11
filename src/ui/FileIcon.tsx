import { FileIcon as SymbolIcon } from '@react-symbols/icons/utils';

/** The icon for a path, matched on its file name or extension. */
export default function FileIcon({ path }: { path: string }) {
	const fileName = path.slice(path.lastIndexOf('/') + 1);
	return <SymbolIcon fileName={fileName} autoAssign className="file-icon" width={16} height={16} aria-hidden="true" />;
}
