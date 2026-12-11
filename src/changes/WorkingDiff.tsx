import { useEffect, useState } from "react";
import * as api from "../api";
import { attempt } from "../actions";
import type { FileDiff } from "../bindings/FileDiff";
import type { Hunk } from "../bindings/Hunk";
import type { Status } from "../bindings/Status";
import DiffView from "../ui/DiffView";
import type { Sel } from "./ChangesTab";

/** Diff of a working change: hunks with stage/unstage buttons, or side-by-side. */
export default function WorkingDiff({ sel, version, status }: { sel: Sel; version: number; status: Status }) {
  const { file, side } = sel;
  const staged = side === "staged";
  const hunkable = side === "staged" || side === "unstaged";
  const [mode, setMode] = useState<"hunks" | "split">("hunks");
  const [hunks, setHunks] = useState<Hunk[] | null>(null);
  const [diff, setDiff] = useState<FileDiff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const showHunks = hunkable && mode === "hunks";

  useEffect(() => {
    let live = true;
    setError(null);
    const fail = (e: unknown) => live && setError(String(e));
    if (showHunks) api.getHunks(file.path, staged).then((h) => live && setHunks(h), fail);
    else api.getWorkingDiff(file.path, file.old_path, staged).then((d) => live && setDiff(d), fail);
    return () => { live = false; };
    // status is a dependency so hunks refresh after staging
  }, [file.path, file.old_path, staged, showHunks, version, status]);

  return (
    <>
      <div className="toolbar">
        <span className="strong mono diff-title" title={file.path}>{file.old_path ? `${file.old_path} → ${file.path}` : file.path}</span>
        <span className="muted small">
          {side === "staged" ? "HEAD ↔ staged" : side === "unstaged" ? "staged ↔ working tree" : side === "untracked" ? "new file" : "conflicted"}
        </span>
        <div className="spacer" />
        {hunkable && (
          <div className="seg">
            <button className={mode === "hunks" ? "on" : ""} onClick={() => setMode("hunks")}>Hunks</button>
            <button className={mode === "split" ? "on" : ""} onClick={() => setMode("split")}>Side-by-side</button>
          </div>
        )}
      </div>
      {error ? (
        <div className="empty error">{error}</div>
      ) : showHunks ? (
        <div className="scroll hunks mono">
          {hunks?.length === 0 && <div className="empty">No textual changes (mode change or binary file)</div>}
          {hunks?.map((h, i) => (
            <div key={h.header + i} className="hunk">
              <div className="hunk-head">
                <span>{h.header}</span>
                <button className="btn" onClick={() => attempt(() => api.stageHunk(file.path, i, staged))}>
                  {staged ? "Unstage hunk" : "Stage hunk"}
                </button>
              </div>
              {h.lines.map((l, j) => (
                <div key={j} className={l.startsWith("+") ? "hl add" : l.startsWith("-") ? "hl del" : "hl"}>{l || " "}</div>
              ))}
            </div>
          ))}
        </div>
      ) : diff ? (
        <DiffView diff={diff} />
      ) : (
        <div className="empty">Loading…</div>
      )}
    </>
  );
}
