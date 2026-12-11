import { useEffect, useState } from "react";
import * as api from "../api";
import { act } from "../actions";
import type { FileChange } from "../bindings/FileChange";
import type { FileDiff } from "../bindings/FileDiff";
import type { Stash } from "../bindings/Stash";
import ContextMenu, { type MenuState } from "../ui/ContextMenu";
import DiffView from "../ui/DiffView";
import { ask, confirmDanger } from "../ui/Dialog";
import FileTree from "../ui/FileTree";
import Splitter from "../ui/Splitter";

const ago = (ts: number) => {
  const s = Date.now() / 1000 - ts;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

export default function StashesTab({ version }: { version: number }) {
  const [stashes, setStashes] = useState<Stash[]>([]);
  const [sel, setSel] = useState<Stash | null>(null);
  const [files, setFiles] = useState<FileChange[]>([]);
  const [file, setFile] = useState<FileChange | null>(null);
  const [diff, setDiff] = useState<FileDiff | null>(null);
  const [menu, setMenu] = useState<MenuState>(null);
  const [leftW, setLeftW] = useState(320);
  const [midW, setMidW] = useState(280);

  useEffect(() => {
    api.getStashes().then((list) => {
      setStashes(list);
      setSel((cur) => list.find((s) => s.hash === cur?.hash) ?? list[0] ?? null);
    });
  }, [version]);

  useEffect(() => {
    setFile(null);
    setDiff(null);
    if (!sel) return setFiles([]);
    api.getStashFiles(sel.hash).then((fs) => {
      setFiles(fs);
      setFile(fs[0] ?? null);
    });
  }, [sel?.hash]);

  useEffect(() => {
    if (!sel || !file) return setDiff(null);
    api.getStashDiff(sel.hash, file).then(setDiff);
  }, [sel?.hash, file]);

  const drop = async (s: Stash) => {
    if (await confirmDanger("Drop stash", `Drop “${s.message}”? Its changes are lost.`, "Drop"))
      await act({ type: "StashDrop", index: s.index }, "Stash dropped");
  };
  const branch = async (s: Stash) => {
    const r = await ask({ title: "New branch from stash", input: { label: "Branch name" }, ok: "Create" });
    if (r) await act({ type: "StashBranch", index: s.index, name: r.value }, `Created ${r.value} from stash`);
  };

  if (stashes.length === 0) return <div className="empty full">No stashes. Use “Stash…” in Changes to shelve work in progress.</div>;

  return (
    <div className="cols">
      <div className="col" style={{ width: leftW }}>
        <div className="sec">Stashes <span>{stashes.length}</span></div>
        <div className="scroll">
          {stashes.map((s) => (
            <div
              key={s.hash}
              className={sel?.hash === s.hash ? "item sel stash" : "item stash"}
              onClick={() => setSel(s)}
              onContextMenu={(e) => {
                e.preventDefault();
                setSel(s);
                setMenu({
                  x: e.clientX,
                  y: e.clientY,
                  items: [
                    { label: "Pop", onClick: () => act({ type: "StashPop", index: s.index }, "Stash popped") },
                    { label: "Apply", onClick: () => act({ type: "StashApply", index: s.index }, "Stash applied") },
                    { label: "New branch from stash…", onClick: () => branch(s) },
                    "sep",
                    { label: "Drop…", onClick: () => drop(s) },
                  ],
                });
              }}
            >
              <span className="stash-msg">{s.message}</span>
              <span className="small stash-meta">stash@{`{${s.index}}`} · on {s.branch} · {ago(s.timestamp)}</span>
            </div>
          ))}
        </div>
        {sel && (
          <div className="stash-actions">
            <button className="btn pri" onClick={() => act({ type: "StashPop", index: sel.index }, "Stash popped")}>Pop</button>
            <button className="btn" onClick={() => act({ type: "StashApply", index: sel.index }, "Stash applied")}>Apply</button>
            <button className="btn" onClick={() => branch(sel)}>Branch…</button>
            <button className="btn danger-btn" onClick={() => drop(sel)}>Drop</button>
          </div>
        )}
      </div>
      <Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
      <div className="col" style={{ width: midW }}>
        <div className="sec">{files.length} {files.length === 1 ? "file" : "files"}</div>
        <div className="scroll">
          <FileTree
            files={files}
            selected={file?.path}
            onSelect={setFile}
            onContext={(f, e) =>
              sel &&
              setMenu({
                x: e.clientX,
                y: e.clientY,
                items: [
                  {
                    label: "Apply this file only",
                    onClick: () =>
                      act({ type: "StashApplyFile", hash: sel.hash, path: f.path, untracked: f.status === "Untracked" }, `Restored ${f.path}`),
                  },
                ],
              })
            }
          />
        </div>
      </div>
      <Splitter onResize={(dx) => setMidW((w) => Math.max(180, Math.min(600, w + dx)))} />
      <div className="col" style={{ flex: 1 }}>
        {file && <div className="toolbar"><span className="strong mono">{file.path}</span></div>}
        {diff ? <DiffView diff={diff} /> : <div className="empty">{file ? "Loading…" : "Select a file"}</div>}
      </div>
      <ContextMenu menu={menu} onClose={() => setMenu(null)} />
    </div>
  );
}
