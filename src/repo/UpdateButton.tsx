import { ArrowCircleUpIcon } from '@phosphor-icons/react';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { useEffect, useState } from 'react';
import { cn } from '../ui/cn';
import { ask } from '../ui/Dialog';
import { toast } from '../ui/Toast';

/** Checks for a new release on launch; enabled only when one exists, then installs it and restarts when confirmed. */
export default function UpdateButton() {
	const [update, setUpdate] = useState<Update | null>(null);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		// ponytail: checks on launch only; poll if the app stays open for days.
		check().then(setUpdate, () => {});
	}, []);

	async function run() {
		setBusy(true);
		try {
			const next = update;
			if (!next) {
				return;
			}
			const ok = await ask({
				title: `Update to v${next.version}?`,
				message: `You have v${next.currentVersion}. Cacti restarts once the update is installed.`,
				ok: 'Update',
			});
			if (ok) {
				await next.downloadAndInstall();
				await relaunch();
			}
		} catch (e) {
			toast(`Update failed: ${e}`, 'error');
		} finally {
			setBusy(false);
		}
	}

	const label = update ? `Update to v${update.version}` : 'Cacti is up to date';
	return (
		<button
			type="button"
			className={cn(
				'flex size-6.5 items-center justify-center rounded-full text-fg-strong enabled:hover:bg-active disabled:opacity-40',
				{
					'bg-accent-tint text-accent enabled:hover:bg-selection': !!update,
					'animate-pulse': busy,
				},
			)}
			onClick={run}
			disabled={busy || !update}
			title={label}
			aria-label={label}
		>
			<ArrowCircleUpIcon size={16} aria-hidden="true" />
		</button>
	);
}
