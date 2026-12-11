import { useEffect, useState } from "react";
import type { FileDiff } from "../bindings/FileDiff";
import DiffView from "./DiffView";

/** Modal diff window; `load` fetches the diff. Esc closes. */
export default function DiffOverlay({ title, load, onClose }: { title: string; load: () => Promise<FileDiff>; onClose: () => void }) {
  const [diff, setDiff] = useState<FileDiff | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    load().then(setDiff, (e) => setError(String(e)));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay-win" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <span className="strong mono">{title}</span>
          <div className="spacer" />
          <button className="btn icon" onClick={onClose}>✕</button>
        </div>
        {error ? <div className="empty error">{error}</div> : diff ? <DiffView diff={diff} /> : <div className="empty">Loading…</div>}
      </div>
    </div>
  );
}
