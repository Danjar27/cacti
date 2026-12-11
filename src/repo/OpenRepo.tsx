import { useEffect, useState } from 'react';
import * as api from '../api';
import { cn } from '../ui/cn';
import { button, errorText, sectionHeader, small } from '../ui/styles';
import { toast } from '../ui/Toast';

type Props = { onOpen: (path: string) => void; onPick: () => void; error: string | null };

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
		<div className="flex h-full items-center justify-center">
			<div className="flex w-105 flex-col items-start gap-2">
				<img className="rounded-2xl" src="/logo.svg" alt="" width={72} height={72} />
				<h1 className="mb-3 text-[28px] font-semibold text-fg-strong">Cacti</h1>
				<button type="button" className={button.primary} onClick={onPick}>
					Open repository…
				</button>
				<span className={cn(small, 'text-muted')}>⌘O</span>
				{error && <p className={errorText}>{error}</p>}
				{recent.length > 0 && (
					<>
						<div className={sectionHeader}>Recent</div>
						<ul className="w-full">
							{recent.map((r) => (
								<li key={r}>
									<button
										type="button"
										className="flex w-full flex-col items-start rounded-[5px] px-2 py-1.5 text-left hover:bg-selection"
										onClick={() => onOpen(r)}
										title={r}
									>
										<span className="text-fg-strong">{r.split('/').pop()}</span>
										<span className={cn(small, 'text-muted')}>{r}</span>
									</button>
								</li>
							))}
						</ul>
					</>
				)}
				{cliMissing && (
					<>
						<div className={sectionHeader}>Terminal</div>
						<button type="button" className={button.base} onClick={installCli}>
							Add “cacti” command to PATH
						</button>
					</>
				)}
			</div>
		</div>
	);
}
