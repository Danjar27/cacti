import { XIcon } from '@phosphor-icons/react';
import { listen } from '@tauri-apps/api/event';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useEffect, useRef } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import { onThemeChange, termTheme } from '../themes';
import { cn } from '../ui/cn';
import { button, card, panelHead } from '../ui/styles';

/** A shell in the repository folder. Hiding the drawer keeps the session; unmounting ends it. */
export default function TerminalDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
	const host = useRef<HTMLDivElement>(null);
	const term = useRef<Terminal | null>(null);

	useEffect(() => {
		const el = host.current;
		if (!el) {
			return;
		}
		const xterm = new Terminal({
			fontFamily: '"Geist Mono Variable", ui-monospace, Menlo, monospace',
			fontSize: 12,
			cursorBlink: true,
			theme: termTheme(),
		});
		const fit = new FitAddon();
		xterm.loadAddon(fit);
		xterm.open(el);
		fit.fit();
		term.current = xterm;

		// Async wrapper: outside the Tauri app `listen` throws synchronously.
		const unlisten = (async () =>
			Promise.all([
				listen<string>('term-data', (e) => xterm.write(e.payload)),
				listen('term-exit', () => xterm.write('\r\n[process exited]\r\n')),
			]))();
		const typed = xterm.onData((data) => api.termWrite(data));
		const resized = xterm.onResize(({ cols, rows }) => api.termResize(cols, rows));
		const observer = new ResizeObserver(() => fit.fit());
		observer.observe(el);

		let alive = true;
		unlisten.then(() => alive && api.termOpen(xterm.cols, xterm.rows)).catch((e) => xterm.write(cleanError(e)));

		const unwatch = onThemeChange(() => {
			xterm.options.theme = termTheme();
		});

		return () => {
			alive = false;
			unwatch();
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
			xterm.dispose();
		};
	}, []);

	useEffect(() => {
		if (visible) {
			term.current?.focus();
		}
	}, [visible]);

	return (
		<section className={cn(card, 'mx-2 mt-2 flex h-55 flex-none flex-col bg-editor', { hidden: !visible })}>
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
