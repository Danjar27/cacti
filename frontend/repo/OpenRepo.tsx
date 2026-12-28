import { useEffect, useState } from 'react';
import * as api from '../api';
import { cn } from '../ui/cn';
import { button, card, errorText, sectionHeader, small } from '../ui/styles';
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
			<div className={cn(card, 'm-auto flex h-fit w-110 flex-none flex-col items-start gap-2 p-6')}>
				<img className="rounded-xl" src="/logo.svg" alt="" width={56} height={56} />
				<h1 className="mb-2 text-2xl font-semibold text-fg-strong">Cacti</h1>
				<button type="button" className={button.primary} onClick={onPick}>
					Open repository…
				</button>
				<span className={cn(small, 'text-muted')}>⌘O</span>
				{error && <p className={errorText}>{error}</p>}
				{recent.length > 0 && (
					<>
						<div className={cn(sectionHeader, 'px-0')}>Recent</div>
						<ul className="w-full">
							{recent.map((r) => (
								<li key={r} className="group relative">
									<button
										type="button"
										className="flex w-full flex-col items-start rounded-lg py-1.5 pr-10 pl-2 text-left hover:bg-row-hover"
										onClick={() => onOpen(r)}
										title={r}
									>
										<span className="text-fg-strong">{r.split('/').pop()}</span>
										<span className={cn(small, 'text-muted')}>{r}</span>
									</button>
									<ForgetButton path={r} onForgotten={setRecent} />
								</li>
							))}
						</ul>
					</>
				)}
				{cliMissing && (
					<>
						<div className={cn(sectionHeader, 'px-0')}>Terminal</div>
						<button type="button" className={button.base} onClick={installCli}>
							Add “cacti” command to PATH
						</button>
					</>
				)}
			</div>
		</div>
	);
}
