import { useCallback, useEffect, useState } from "react";
import * as api from "../api";
import { act, attempt } from "../actions";
import type { Commit } from "../bindings/Commit";
import type { FileChange } from "../bindings/FileChange";
import type { Status } from "../bindings/Status";
import ContextMenu, { type MenuItem, type MenuState } from "../ui/ContextMenu";
import { ask, confirmDanger } from "../ui/Dialog";
import Splitter from "../ui/Splitter";
import { toast } from "../ui/Toast";
import { DEFAULT_LIST, groupChanges, moveToList, normalize, type ChangelistData } from "./changelists";
import WorkingDiff from "./WorkingDiff";
import RebaseDialog from "../branches/RebaseDialog";

export type Side = "staged" | "unstaged" | "untracked" | "conflicted";
export type Sel = { file: FileChange; side: Side };
const EMPTY: Status = { staged: [], unstaged: [], untracked: [], conflicted: [] };
const POLL_MS = 3000;

export default function ChangesTab({ version }: { version: number }) {
  const [status, setStatus] = useState<Status>(EMPTY);
  const [lists, setLists] = useState<ChangelistData>({ lists: [] });
  const [unpushed, setUnpushed] = useState<Commit[]>([]);
  const [sel, setSel] = useState<Sel | null>(null);
  const [menu, setMenu] = useState<MenuState>(null);
  const [message, setMessage] = useState("");
  const [amend, setAmend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rebaseFrom, setRebaseFrom] = useState<string | null>(null);
  const [branch, setBranch] = useState<string | null>(null);
  const [leftW, setLeftW] = useState(320);
  const [rightW, setRightW] = useState(340);

  const load = useCallback(() => {
    api.getStatus().then(setStatus).catch(() => setStatus(EMPTY));
    api.getUnpushed().then(setUnpushed).catch(() => setUnpushed([]));
  }, []);

  useEffect(() => {
    load();
    api.getChangelists().then((d) => setLists(normalize(d))).catch(() => {});
    api.getHead().then((h) => setBranch(h.branch)).catch(() => {});
    const t = setInterval(() => document.hasFocus() && api.getStatus().then(setStatus).catch(() => {}), POLL_MS);
    return () => clearInterval(t);
  }, [version, load]);

  // Keep the selection pointing at a file that still exists, preferring the same path.
  useEffect(() => {
    if (!sel) return;
    const sides: Side[] = [sel.side, "unstaged", "staged", "untracked", "conflicted"];
    for (const side of sides) {
      const f = status[side].find((x) => x.path === sel.file.path);
      if (f) {
        if (side !== sel.side || f.status !== sel.file.status) setSel({ file: f, side });
        return;
      }
    }
    setSel(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const saveLists = (d: ChangelistData) => {
    setLists(d);
    api.setChangelists(d).catch((e) => toast(String(e), "error"));
  };

  const toggle = (f: FileChange, side: Side) =>
    attempt(() => (side === "staged" ? api.unstage([f.path]) : api.stage([f.path])));

  const rollback = async (files: FileChange[]) => {
    if (!files.length) return;
    const names = files.length === 1 ? files[0].path : `${files.length} files`;
    if (!(await confirmDanger("Rollback changes", `Discard all changes to ${names}? Untracked files are deleted. This can't be undone.`, "Rollback")))
      return;
    await attempt(() => api.discard(files), "Changes rolled back");
  };

  const stash = async () => {
    const r = await ask({
      title: "Stash changes",
      input: { label: "Message (optional)", optional: true },
      checkbox: { label: "Include unversioned files", value: false },
      ok: "Stash",
    });
    if (r) await act({ type: "StashPush", message: r.value, include_untracked: r.checked }, "Changes stashed");
  };

  const fileMenu = (f: FileChange, side: Side): MenuItem[] => {
    const items: MenuItem[] = [];
    if (side === "conflicted") items.push({ label: "Mark as resolved (stage)", onClick: () => attempt(() => api.stage([f.path])) });
    else items.push({ label: side === "staged" ? "Unstage" : "Stage", onClick: () => toggle(f, side) });
    items.push({ label: "Rollback…", onClick: () => rollback([f]) });
    if (side === "staged" || side === "unstaged") {
      items.push("sep");
      for (const name of [DEFAULT_LIST, ...lists.lists.map((l) => l.name)])
        items.push({ label: `Move to “${name}”`, onClick: () => saveLists(moveToList(lists, [f.path], name)) });
      items.push({
        label: "Move to new changelist…",
        onClick: async () => {
          const r = await ask({ title: "New changelist", input: { label: "Name" }, ok: "Create" });
          if (r) saveLists(moveToList(lists, [f.path], r.value));
        },
      });
    }
    items.push("sep", { label: "Copy path", onClick: () => navigator.clipboard.writeText(f.path) });
    return items;
  };

  const groups = groupChanges(status, lists);
  const nothingStaged = status.staged.length === 0;

  const doCommit = async (push: boolean) => {
    if (!message.trim()) return toast("Write a commit message first", "error");
    setBusy(true);
    const ok = await attempt(() => api.commit(message, amend), amend ? "Commit amended" : "Committed");
    if (ok) {
      setMessage("");
      setAmend(false);
      const rewritesPushed = amend && unpushed.length === 0;
      if (push && rewritesPushed && !(await confirmDanger("Force push", "The amended commit was already pushed. Force-push it (with lease)?", "Force push"))) {
        setBusy(false);
        return;
      }
      if (push) await act({ type: "Push", force: rewritesPushed }, "Pushed");
    }
    setBusy(false);
  };

  const onAmend = async (on: boolean) => {
    setAmend(on);
    if (on && !message.trim()) {
      try {
        setMessage((await api.getCommitDetails("HEAD")).message);
      } catch {
        /* no HEAD yet */
      }
    }
  };

  const reword = async (c: Commit, isHead: boolean) => {
    if (!isHead) return setRebaseFrom(c.hash);
    const d = await api.getCommitDetails("HEAD");
    const r = await ask({ title: "Reword last commit", input: { label: "Message", value: d.message, multiline: true }, ok: "Reword" });
    if (r) await attempt(() => api.rewordHead(r.value), "Commit reworded");
  };

  const row = (f: FileChange, side: Side, indent = 18) => {
    const isSel = sel?.file.path === f.path && sel.side === side;
    return (
      <div
        key={side + f.path}
        className={isSel ? "item sel" : "item"}
        style={{ paddingLeft: indent }}
        onClick={() => setSel({ file: f, side })}
        onContextMenu={(e) => { e.preventDefault(); setSel({ file: f, side }); setMenu({ x: e.clientX, y: e.clientY, items: fileMenu(f, side) }); }}
        title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
      >
        {side !== "conflicted" && (
          <input
            type="checkbox"
            checked={side === "staged"}
            onChange={() => toggle(f, side)}
            onClick={(e) => e.stopPropagation()}
            title={side === "staged" ? "Unstage" : "Stage"}
          />
        )}
        <span className={`st-${f.status}`}>{f.path.split("/").pop()}</span>
        <span className="muted small path-dir">{f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : ""}</span>
      </div>
    );
  };

  const total = status.staged.length + status.unstaged.length + status.untracked.length + status.conflicted.length;

  return (
    <div className="cols">
      <div className="col" style={{ width: leftW }}>
        <div className="toolbar">
          <button className="btn icon" title="Refresh" onClick={load}>↻</button>
          <button
            className="btn"
            disabled={total === 0}
            onClick={() => rollback([...status.staged, ...status.unstaged, ...status.untracked])}
            title="Discard every change"
          >
            ↶ Rollback all
          </button>
          <button className="btn" disabled={status.staged.length + status.unstaged.length + status.untracked.length === 0} onClick={stash}>
            Stash…
          </button>
          <div className="spacer" />
          <button
            className="btn icon"
            title="New changelist"
            onClick={async () => {
              const r = await ask({ title: "New changelist", input: { label: "Name" }, ok: "Create" });
              if (r && !lists.lists.some((l) => l.name === r.value) && r.value !== DEFAULT_LIST)
                saveLists({ lists: [...lists.lists, { name: r.value, paths: [] }] });
            }}
          >
            +
          </button>
        </div>
        <div className="scroll">
          {total === 0 && <div className="empty">No local changes</div>}
          {status.conflicted.length > 0 && (
            <>
              <div className="sec danger">Conflicts <span>{status.conflicted.length}</span></div>
              {status.conflicted.map((f) => row(f, "conflicted"))}
            </>
          )}
          {groups.map((g) => {
            const n = g.staged.length + g.unstaged.length;
            if (n === 0 && g.name === DEFAULT_LIST && lists.lists.length === 0) return null;
            const custom = g.name !== DEFAULT_LIST;
            return (
              <div key={g.name}>
                <div className="sec">
                  {g.name} <span>{n}</span>
                  <span className="spacer" />
                  {n > 0 && (
                    <button
                      className="sec-add"
                      title="Stage all in this list"
                      onClick={() => attempt(() => api.stage(g.unstaged.map((f) => f.path)))}
                    >
                      stage all
                    </button>
                  )}
                  {custom && n === 0 && (
                    <button className="sec-add" title="Delete changelist" onClick={() => saveLists({ lists: lists.lists.filter((l) => l.name !== g.name) })}>
                      ✕
                    </button>
                  )}
                </div>
                {g.staged.length > 0 && <div className="subsec">Staged</div>}
                {g.staged.map((f) => row(f, "staged", 22))}
                {g.unstaged.length > 0 && <div className="subsec">Unstaged</div>}
                {g.unstaged.map((f) => row(f, "unstaged", 22))}
              </div>
            );
          })}
          {status.untracked.length > 0 && (
            <>
              <div className="sec">
                Unversioned files <span>{status.untracked.length}</span>
                <span className="spacer" />
                <button className="sec-add" onClick={() => attempt(() => api.stage(status.untracked.map((f) => f.path)))}>add all</button>
              </div>
              {status.untracked.map((f) => row(f, "untracked"))}
            </>
          )}
        </div>
      </div>
      <Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
      <div className="col" style={{ flex: 1 }}>
        {sel ? <WorkingDiff sel={sel} version={version} status={status} /> : <div className="empty">Select a file to see its changes</div>}
      </div>
      <Splitter onResize={(dx) => setRightW((w) => Math.max(260, Math.min(700, w - dx)))} />
      <div className="col commit-col" style={{ width: rightW }}>
        <label className="check commit-amend">
          <input type="checkbox" checked={amend} onChange={(e) => onAmend(e.target.checked)} /> Amend last commit
        </label>
        <textarea
          className="commit-msg mono"
          placeholder={nothingStaged && !amend ? "Stage changes to commit" : "Commit message"}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.metaKey && e.key === "Enter") doCommit(e.shiftKey);
          }}
        />
        <div className="commit-buttons">
          <button className="btn pri" disabled={busy || (nothingStaged && !amend)} onClick={() => doCommit(false)} title="⌘⏎">
            {amend ? "Amend" : "Commit"}
          </button>
          <button className="btn" disabled={busy || (nothingStaged && !amend) || !branch} onClick={() => doCommit(true)} title="⇧⌘⏎">
            {amend ? "Amend and Push" : "Commit and Push"}
          </button>
          <span className="muted small">{status.staged.length} staged</span>
        </div>
        <div className="sec">Unpushed <span>{unpushed.length}</span></div>
        <div className="scroll">
          {unpushed.map((c, i) => (
            <div key={c.hash} className="unpushed">
              <div className="unpushed-subject" title={c.subject}>{c.subject}</div>
              <div className="unpushed-actions">
                <span className="mono muted">{c.hash.slice(0, 8)}</span>
                {i === 0 && (
                  <button className="link" onClick={() => act({ type: "UndoCommit" }, "Commit undone; its changes are staged")}>Undo</button>
                )}
                <button className="link" onClick={() => reword(c, i === 0)}>Reword</button>
                {i === 0 && <button className="link" onClick={() => onAmend(true)}>Amend</button>}
              </div>
            </div>
          ))}
        </div>
      </div>
      <ContextMenu menu={menu} onClose={() => setMenu(null)} />
      {rebaseFrom && <RebaseDialog from={rebaseFrom} branch={branch ?? "HEAD"} onClose={() => setRebaseFrom(null)} />}
    </div>
  );
}
