import { XIcon } from '@phosphor-icons/react';
import { listen } from '@tauri-apps/api/event';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useEffect, useRef } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import { cn } from '../ui/cn';
import { button, card, panelHead } from '../ui/styles';

/** A fresh shell in the repository folder; closing the drawer ends the session. */
export default function TerminalDrawer({ onClose }: { onClose: () => void }) {
	const host = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const el = host.current;
		if (!el) {
			return;
		}
		const term = new Terminal({
			fontFamily: '"Geist Mono Variable", ui-monospace, Menlo, monospace',
			fontSize: 12,
			cursorBlink: true,
			theme: { background: '#141414', foreground: '#d4d5d0', cursor: '#6eadfe', selectionBackground: '#2c3d56' },
		});
		const fit = new FitAddon();
		term.loadAddon(fit);
		term.open(el);
		fit.fit();
		term.focus();

		// Async wrapper: outside the Tauri app `listen` throws synchronously.
		const unlisten = (async () =>
			Promise.all([
				listen<string>('term-data', (e) => term.write(e.payload)),
				listen('term-exit', () => term.write('\r\n[process exited]\r\n')),
			]))();
		const typed = term.onData((data) => api.termWrite(data));
		const resized = term.onResize(({ cols, rows }) => api.termResize(cols, rows));
		const observer = new ResizeObserver(() => fit.fit());
		observer.observe(el);

		let alive = true;
		unlisten.then(() => alive && api.termOpen(term.cols, term.rows)).catch((e) => term.write(cleanError(e)));

		return () => {
			alive = false;
			observer.disconnect();
			typed.dispose();
			resized.dispose();
			unlisten
				.then(([a, b]) => {
					a();
					b();
				})
				.catch(() => undefined);
			api.termClose().catch(() => undefined);
			term.dispose();
		};
	}, []);

	return (
		<section className={cn(card, 'mx-2 mt-2 flex h-55 flex-none flex-col bg-editor')}>
			<div className={panelHead}>
				<span className="text-fg-strong">Terminal</span>
				<div className="flex-1" />
				<button type="button" className={button.icon} onClick={onClose} aria-label="Close terminal">
					<XIcon size={16} aria-hidden="true" />
				</button>
			</div>
			<div ref={host} className="min-h-0 flex-1 px-3 pb-2" />
		</section>
	);
}
