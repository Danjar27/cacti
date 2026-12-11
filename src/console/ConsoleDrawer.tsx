import { useEffect, useState } from "react";
import * as api from "../api";
import type { ConsoleEntry } from "../bindings/ConsoleEntry";

export default function ConsoleDrawer({ version, onClose }: { version: number; onClose: () => void }) {
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    const load = () => api.getConsole().then((e) => setEntries(e.slice().reverse()));
    load();
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [version]);
  return (
    <section className="drawer">
      <div className="drawer-head">
        <span className="strong">Console</span>
        <span className="muted small">{entries.length} commands</span>
        <div className="spacer" />
        <button className="btn icon" onClick={onClose}>✕</button>
      </div>
      <div className="drawer-body mono">
        {entries.map((e, i) => (
          <div key={i} className="console-row" onClick={() => setOpen(open === i ? null : i)}>
            <span className="muted">{new Date(e.started_at_ms).toLocaleTimeString()}</span>
            <span className={e.code === 0 ? "" : "danger"}>git {e.args.join(" ")}</span>
            <span className="muted">{e.duration_ms}ms</span>
            {e.code !== 0 && <span className="danger">exit {e.code}</span>}
            {open === i && e.stderr && <pre className="console-err">{e.stderr}</pre>}
          </div>
        ))}
      </div>
    </section>
  );
}
