import { XIcon } from '@phosphor-icons/react';
import { cleanError } from '../actions';
import * as api from '../api';
import { cn } from '../ui/cn';
import { sectionIcon } from '../ui/styles';
import { toast } from '../ui/Toast';

/** Takes a project off the recent list. Sits over a `group relative` row and shows on hover or focus. */
export default function ForgetButton({ path, onForgotten }: { path: string; onForgotten: (recent: string[]) => void }) {
	const label = `Remove ${path.split('/').pop()} from recent projects`;
	return (
		<button
			type="button"
			className={cn(
				sectionIcon,
				'absolute top-1/2 right-1.5 size-6 -translate-y-1/2 justify-center rounded-lg px-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
			)}
			title={label}
			aria-label={label}
			onClick={() => api.forgetRecent(path).then(onForgotten, (e) => toast(cleanError(e), 'error'))}
		>
			<XIcon aria-hidden="true" />
		</button>
	);
}
