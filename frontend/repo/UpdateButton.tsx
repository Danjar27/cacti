import { ArrowCircleUpIcon } from '@phosphor-icons/react';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { useEffect, useState } from 'react';
import { cn } from '../ui/cn';
import { ask } from '../ui/Dialog';
import { toast } from '../ui/Toast';

/** Checks for a new release on launch; clicking checks again, and installs and restarts when a release exists and is confirmed. */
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
			const next = update ?? (await check());
			setUpdate(next);
			if (!next) {
				toast('Cacti is up to date');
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

	const label = update ? `Update to v${update.version}` : 'Check for updates';
	return (
		<button
			type="button"
			className={cn(
				'flex size-6 items-center justify-center rounded-full text-on-neutral enabled:hover:bg-on-neutral/10 disabled:opacity-40',
				{
					'bg-primary-container text-on-primary-container enabled:hover:bg-primary/25': !!update,
					'animate-pulse': busy,
				},
			)}
			onClick={run}
			disabled={busy}
			title={label}
			aria-label={label}
		>
			<ArrowCircleUpIcon size={16} aria-hidden="true" />
		</button>
	);
}
