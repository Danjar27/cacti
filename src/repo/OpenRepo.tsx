import { useEffect, useState } from "react";
import * as api from "../api";

type Props = { onOpen: (path: string) => void; onPick: () => void; error: string | null };

export default function OpenRepo({ onOpen, onPick, error }: Props) {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    api.recentRepos().then(setRecent).catch(() => setRecent([]));
  }, []);
  return (
    <div className="welcome">
      <div className="welcome-card">
        <h1>Cacti</h1>
        <button className="btn pri" onClick={onPick}>Open repository…</button>
        <span className="muted small">⌘O</span>
        {error && <p className="error">{error}</p>}
        {recent.length > 0 && (
          <>
            <div className="sec">Recent</div>
            <ul className="recent">
              {recent.map((r) => (
                <li key={r}>
                  <button onClick={() => onOpen(r)} title={r}>
                    <span className="strong">{r.split("/").pop()}</span>
                    <span className="muted small">{r}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
