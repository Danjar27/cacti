// Dev-only: when the UI runs in a plain browser, route `invoke("call")` to the
// dev bridge (src-tauri/examples/dev_bridge.rs). Never loaded inside Tauri.
import { ask } from './ui/Dialog';

type Internals = { invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown> };

export function installDevShim() {
	const w = window as unknown as { __TAURI_INTERNALS__?: Internals };
	if (w.__TAURI_INTERNALS__) {
		return;
	}
	document.documentElement.classList.add('browser');
	w.__TAURI_INTERNALS__ = {
		invoke: async (cmd, args) => {
			if (cmd === 'plugin:dialog|open') {
				// Not window.prompt: Electron-based browsers don't support it.
				const input = { label: 'Folder path', placeholder: '/absolute/path/to/folder' };
				const { title } = args.options as { title: string };
				return (await ask({ title, input, ok: 'Choose' }))?.value ?? null;
			}
			if (cmd.startsWith('plugin:updater|')) {
				return null; // the browser build never has an update
			}
			if (cmd !== 'call') {
				throw new Error(`dev shim: unsupported ${cmd}`);
			}
			const res = await fetch('http://127.0.0.1:7777/', { method: 'POST', body: JSON.stringify(args) }).catch(() => {
				throw 'Dev bridge not running. Start it with: bun run dev';
			});
			const body = await res.json();
			if ('err' in body) {
				throw body.err;
			}
			return body.ok;
		},
	};
}
