import { useEffect, useState } from "react";
import * as api from "../api";
import { toast } from "../ui/Toast";

type Props = { onOpen: (path: string) => void; onPick: () => void; error: string | null };

export default function OpenRepo({ onOpen, onPick, error }: Props) {
  const [recent, setRecent] = useState<string[]>([]);
  const [cliMissing, setCliMissing] = useState(false);
  useEffect(() => {
    api.cliMissing().then(setCliMissing).catch(() => {});
    api.recentRepos().then(setRecent).catch(() => setRecent([]));
  }, []);
  const installCli = () =>
    api.installCli()
      .then(() => {
        setCliMissing(false);
        toast("Added. Run “cacti .” in a terminal to open a project.");
      })
      .catch((e) => toast(String(e), "error"));
  return (
    <div className="welcome">
      <div className="welcome-card">
        <img className="logo" src="/logo.svg" alt="" width={72} height={72} />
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
        {cliMissing && (
          <>
            <div className="sec">Terminal</div>
            <button className="btn" onClick={installCli}>Add “cacti” command to PATH</button>
          </>
        )}
      </div>
    </div>
  );
}
