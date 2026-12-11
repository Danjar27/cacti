import { useEffect, useState } from "react";
import * as api from "../api";
import { attempt } from "../actions";
import type { Commit } from "../bindings/Commit";
import type { RebaseAction } from "../bindings/RebaseAction";

const ACTIONS: RebaseAction[] = ["Pick", "Reword", "Edit", "Squash", "Fixup", "Drop"];
const HINT: Record<RebaseAction, string> = {
  Pick: "keep",
  Reword: "keep, change message",
  Edit: "stop here to amend",
  Squash: "meld into previous, keep both messages",
  Fixup: "meld into previous, drop this message",
  Drop: "remove",
};

type Row = { commit: Commit; action: RebaseAction; message: string };

/** Interactive rebase editor: newest at the top, like the log. Drag rows to reorder. */
export default function RebaseDialog({ from, branch, onClose }: { from: string; branch: string; onClose: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [original, setOriginal] = useState<string[]>([]);

  useEffect(() => {
    api.rebasePlan(from).then(
      (plan) => {
        const newestFirst = plan.reverse();
        setOriginal(newestFirst.map((c) => c.hash));
        setRows(newestFirst.map((commit) => ({ commit, action: "Pick", message: commit.subject })));
      },
      (e) => setError(String(e)),
    );
  }, [from]);

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  // Reword edits the whole message, so load the body the first time it is chosen.
  const setAction = (i: number, action: RebaseAction) => {
    update(i, { action });
    const r = rows![i];
    if (action === "Reword" && r.message === r.commit.subject)
      api.getCommitDetails(r.commit.hash).then(
        (d) => setRows((rs) => rs!.map((x) => (x.commit.hash === r.commit.hash && x.message === x.commit.subject ? { ...x, message: d.message.trimEnd() } : x))),
        () => {},
      );
  };
  const move = (from: number, to: number) =>
    setRows((rs) => {
      const next = rs!.slice();
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });

  const oldestFirst = rows ? rows.slice().reverse() : [];
  const firstKept = oldestFirst.find((r) => r.action !== "Drop");
  const invalid =
    firstKept && (firstKept.action === "Squash" || firstKept.action === "Fixup")
      ? "The oldest kept commit can't be squashed or fixed up."
      : rows?.some((r) => r.action === "Reword" && !r.message.trim())
        ? "Reworded commits need a message."
        : null;
  const changed = rows?.some((r, i) => r.action !== "Pick" || r.commit.hash !== original[i]);

  const start = async () => {
    setRunning(true);
    const steps = oldestFirst.map((r) => ({
      action: r.action,
      hash: r.commit.hash,
      message: r.action === "Reword" ? r.message : null,
    }));
    await attempt(() => api.rebaseStart(from, steps), "Rebase finished");
    setRunning(false);
    onClose(); // if git stopped (conflict or `edit`), the in-progress banner takes over
  };

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog rebase" onMouseDown={(e) => e.stopPropagation()}>
        <div className="dialog-title">Interactive rebase of {branch}</div>
        <p className="dialog-msg muted">Newest on top. Drag to reorder; pick what happens to each commit.</p>
        {error && <p className="error">{error}</p>}
        {!rows && !error && <div className="empty">Loading…</div>}
        <div className="rebase-list">
          {rows?.map((r, i) => (
            <div
              key={r.commit.hash}
              className={`rebase-row ${r.action === "Drop" ? "dropped" : ""} ${drag === i ? "dragging" : ""}`}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => {
                e.preventDefault();
                if (drag !== null && drag !== i) {
                  move(drag, i);
                  setDrag(i);
                }
              }}
              onDragEnd={() => setDrag(null)}
            >
              <span className="grip">⋮⋮</span>
              <select value={r.action} onChange={(e) => setAction(i, e.target.value as RebaseAction)} title={HINT[r.action]}>
                {ACTIONS.map((a) => (
                  <option key={a} value={a}>{a.toLowerCase()}</option>
                ))}
              </select>
              <span className="mono muted">{r.commit.hash.slice(0, 8)}</span>
              {r.action === "Reword" ? (
                <textarea className="search rebase-msg" rows={Math.min(6, r.message.split("\n").length)} value={r.message} onChange={(e) => update(i, { message: e.target.value })} />
              ) : (
                <span className="subject">{r.commit.subject}</span>
              )}
              <span className="muted small">{HINT[r.action]}</span>
            </div>
          ))}
        </div>
        {invalid && <p className="error">{invalid}</p>}
        <div className="dialog-buttons">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn pri" disabled={!rows || !!invalid || running || !changed} onClick={start}>
            {running ? "Rebasing…" : "Start rebase"}
          </button>
        </div>
      </div>
    </div>
  );
}
