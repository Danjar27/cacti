// Dev-only: when the UI runs in a plain browser, route `invoke("call")` to the
// dev bridge (src-tauri/examples/dev_bridge.rs). Never loaded inside Tauri.
type Internals = { invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown> };

export function installDevShim() {
	const w = window as unknown as { __TAURI_INTERNALS__?: Internals };
	if (w.__TAURI_INTERNALS__) {
		return;
	}
	w.__TAURI_INTERNALS__ = {
		invoke: async (cmd, args) => {
			if (cmd === 'plugin:dialog|open') {
				return window.prompt('Repository path');
			}
			if (cmd !== 'call') {
				throw new Error(`dev shim: unsupported ${cmd}`);
			}
			const res = await fetch('http://127.0.0.1:7777/', { method: 'POST', body: JSON.stringify(args) });
			const body = await res.json();
			if ('err' in body) {
				throw body.err;
			}
			return body.ok;
		},
	};
}
