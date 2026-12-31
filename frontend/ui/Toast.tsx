import { sileo, Toaster } from 'sileo';
import { cn } from './cn';

type Action = { label: string; onClick: () => void };
type Kind = 'ok' | 'error';

/** The longest message that fits the pill's one line. */
const TITLE_MAX = 32;

/** A link styled as Sileo's button: the toast is itself a button, so it cannot hold another. */
const actionLink = ({ label, onClick }: Action, state: 'success' | 'error') => (
	// biome-ignore lint/a11y/useValidAnchor: a button cannot sit inside the toast's button.
	<a
		key={label}
		href="#"
		// Sileo neither swipes nor captures the pointer on elements marked as its button.
		data-sileo-button
		data-state={state}
		onClick={(e) => {
			e.preventDefault();
			e.stopPropagation();
			onClick();
		}}
	>
		{label}
	</a>
);

export function toast(text: string, kind: Kind = 'ok', actions?: Action[]) {
	const short = text.length <= TITLE_MAX && !text.includes('\n');
	const label = kind === 'error' ? 'Error' : 'Done';
	const okDuration = actions ? 6000 : 3000;
	const duration = kind === 'error' ? 9000 : okDuration;
	const state = kind === 'error' ? 'error' : 'success';
	sileo[state]({
		title: short ? text : label,
		description:
			short && !actions ? undefined : (
				<>
					{short ? null : text}
					<span className={cn('flex gap-2 [&>a]:mt-0!', { 'mt-4': !short })}>
						{actions?.map((a) => actionLink(a, state))}
					</span>
				</>
			),
		duration,
		// Sileo folds the message away after 4s, before a long error has been read.
		autopilot: { collapse: duration },
	});
}

/** Draws the messages `toast()` raises, above the status bar. Mounted once, at the root of the app. */
export function ToastHost() {
	return (
		<Toaster
			position="bottom-right"
			offset={{ bottom: 48 }}
			options={{
				fill: 'var(--color-neutral-container-high)',
				// Sileo's stylesheet is unlayered, so utilities need `!` to win. It capitalizes titles, which would rename branches.
				styles: {
					title: 'normal-case!',
					description: 'select-text whitespace-pre-wrap break-words text-body!',
				},
			}}
		/>
	);
}
