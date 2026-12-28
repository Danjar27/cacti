import { useEffect, useState } from 'react';
import * as api from '../api';
import Button from '../ui/Button';
import { cn } from '../ui/cn';
import { Pane } from '../ui/Pane';
import { quiet, Row } from '../ui/Row';
import { toast } from '../ui/Toast';
import ForgetButton from './ForgetButton';

type Props = { onOpen: (path: string) => void; onPick: () => void; error: string | null };

/** The start screen of a blank tab: open a folder or pick a recent project. */
export default function OpenRepo({ onOpen, onPick, error }: Props) {
	const [recent, setRecent] = useState<string[]>([]);
	const [cliMissing, setCliMissing] = useState(false);
	useEffect(() => {
		api
			.cliMissing()
			.then(setCliMissing)
			.catch(() => {});
		api
			.recentRepos()
			.then(setRecent)
			.catch(() => setRecent([]));
	}, []);
	const installCli = () =>
		api
			.installCli()
			.then(() => {
				setCliMissing(false);
				toast('Added. Run “cacti .” in a terminal to open a project.');
			})
			.catch((e) => toast(String(e), 'error'));
	return (
		<div data-tauri-drag-region className="flex h-full overflow-auto p-6">
			<Pane className="m-auto h-fit w-110 flex-none items-start gap-2 p-6">
				{/* biome-ignore lint/plugin: the logo is a square image; its corner belongs to it, not to a shared component. */}
				<img className="rounded-card" src="/logo.svg" alt="" width={56} height={56} />
				<h1 className="mb-2 text-display text-on-neutral">Cacti</h1>
				<Button variant="primary" onClick={onPick}>
					Open repository…
				</Button>
				<span className="text-caption text-on-neutral-variant">⌘O</span>
				{error && <p className="mt-2 text-error">{error}</p>}
				{recent.length > 0 && (
					<>
						<h2 className="mt-2 font-semibold text-on-neutral-variant">Recent</h2>
						<ul className="-mx-4 flex self-stretch flex-col gap-(--row-gap)">
							{recent.map((r) => (
								<li key={r} className="group relative">
									<Row tall className="pr-12" onClick={() => onOpen(r)} title={r}>
										<span className="text-on-neutral">{r.split('/').pop()}</span>
										<span className={cn('text-caption', quiet)}>{r}</span>
									</Row>
									<ForgetButton path={r} onForgotten={setRecent} />
								</li>
							))}
						</ul>
					</>
				)}
				{cliMissing && (
					<>
						<h2 className="mt-2 font-semibold text-on-neutral-variant">Terminal</h2>
						<Button onClick={installCli}>Add “cacti” command to PATH</Button>
					</>
				)}
			</Pane>
		</div>
	);
}
