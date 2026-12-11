import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import * as api from "./api";
import { act, notifyChanged } from "./actions";
import type { Branch } from "./bindings/Branch";
import type { RepoInfo } from "./bindings/RepoInfo";
import type { RepoOp } from "./bindings/RepoOp";
import OpenRepo from "./repo/OpenRepo";
import ConsoleDrawer from "./console/ConsoleDrawer";
import BranchesTab from "./branches/BranchesTab";
import ChangesTab from "./changes/ChangesTab";
import StashesTab from "./stashes/StashesTab";
import { DialogHost } from "./ui/Dialog";
import { ToastHost } from "./ui/Toast";

type Tab = "branches" | "stashes" | "changes";

const OP_LABEL: Record<RepoOp, string> = {
  Merge: "Merge",
  Rebase: "Rebase",
  CherryPick: "Cherry-pick",
  Revert: "Revert",
};

export default function App() {
  const [repo, setRepo] = useState<RepoInfo | null>(null);
  const [tab, setTab] = useState<Tab>("branches");
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  // Bumped whenever the repository may have changed; every view reloads on it.
  const [version, setVersion] = useState(0);
  const [current, setCurrent] = useState<Branch | null>(null);
  const [counts, setCounts] = useState({ changes: 0, conflicts: 0, stashes: 0 });
  const [op, setOp] = useState<RepoOp | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const openPath = useCallback(async (path: string) => {
    try {
      setRepo(await api.openRepo(path));
      setOpenError(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setOpenError(String(e));
    }
  }, []);

  const pickRepo = useCallback(async () => {
    const dir = await open({ directory: true, multiple: false, title: "Open Git repository" });
    if (typeof dir === "string") await openPath(dir);
  }, [openPath]);

  useEffect(() => {
    api.startupPath().then((p) => { if (p) openPath(p); });
  }, [openPath]);

  useEffect(() => {
    const changed = () => setVersion((v) => v + 1);
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        pickRepo();
      }
    };
    window.addEventListener("cacti:changed", changed);
    window.addEventListener("focus", changed);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("cacti:changed", changed);
      window.removeEventListener("focus", changed);
      window.removeEventListener("keydown", onKey);
    };
  }, [pickRepo]);

  // Header state: branch, ahead/behind, counts, in-progress operation.
  useEffect(() => {
    if (!repo) return;
    api.getRepoInfo().then(setRepo).catch(() => {});
    api.getRefs().then((refs) => setCurrent(refs.find((r) => r.is_current) ?? null)).catch(() => setCurrent(null));
    api.getOp().then(setOp).catch(() => setOp(null));
    Promise.all([api.getStatus(), api.getStashes()])
      .then(([s, st]) => {
        const paths = new Set([...s.staged, ...s.unstaged, ...s.untracked, ...s.conflicted].map((f) => f.path));
        setCounts({ changes: paths.size, conflicts: s.conflicted.length, stashes: st.length });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, repo?.root]);

  const remote = async (label: string, action: Parameters<typeof act>[0], done: string) => {
    setBusy(label);
    await act(action, done);
    setBusy(null);
  };

  if (!repo)
    return (
      <>
        <OpenRepo onOpen={openPath} onPick={pickRepo} error={openError} />
        <DialogHost />
        <ToastHost />
      </>
    );

  const branchLabel = repo.head.branch ?? repo.head.short_hash ?? "HEAD";
  const tabBtn = (id: Tab, label: string, n?: number) => (
    <button className={tab === id ? "tab on" : "tab"} onClick={() => setTab(id)}>
      {label}
      {n ? <span className="n">{n}</span> : null}
    </button>
  );
  return (
    <div className="app">
      <header className="topbar">
        <button className="repo-name" onClick={pickRepo} title="Open another repository (⌘O)">
          {repo.name}
        </button>
        <span className="pill" title={repo.head.branch ? "Current branch" : "Detached HEAD"}>
          ⎇ {branchLabel}
        </span>
        <nav className="tabs">
          {tabBtn("branches", "Branches")}
          {tabBtn("stashes", "Stashes", counts.stashes)}
          {tabBtn("changes", "Changes", counts.changes)}
        </nav>
        <div className="spacer" />
        {busy && <span className="muted small">{busy}…</span>}
        <button className="btn" disabled={!!busy} onClick={() => remote("Fetching", { type: "Fetch" }, "Fetched")}>
          ⟳ Fetch
        </button>
        <button className="btn" disabled={!!busy} onClick={() => remote("Pulling", { type: "Pull" }, "Pulled")}>
          ↓ Pull{current?.behind ? <span className="down"> {current.behind}</span> : null}
        </button>
        <button className="btn" disabled={!!busy || !repo.head.branch} onClick={() => remote("Pushing", { type: "Push", force: false }, "Pushed")}>
          ↑ Push{current?.ahead ? <span className="up"> {current.ahead}</span> : null}
        </button>
        <button className="btn icon" onClick={notifyChanged} title="Refresh">↻</button>
      </header>
      {op && (
        <div className="op-banner">
          <span className="strong">{OP_LABEL[op]} in progress</span>
          <span className="muted">
            {counts.conflicts
              ? `${counts.conflicts} conflicted ${counts.conflicts === 1 ? "file" : "files"}: resolve them in your editor, then stage them in Changes.`
              : "Stage your fixes in Changes, then continue."}
          </span>
          <div className="spacer" />
          {counts.conflicts > 0 && tab !== "changes" && (
            <button className="btn" onClick={() => setTab("changes")}>Show conflicts</button>
          )}
          <button className="btn pri" disabled={counts.conflicts > 0} onClick={() => act({ type: "OpContinue" })}>Continue</button>
          {op !== "Merge" && <button className="btn" onClick={() => act({ type: "OpSkip" })}>Skip</button>}
          <button className="btn danger-btn" onClick={() => act({ type: "OpAbort" }, `${OP_LABEL[op]} aborted`)}>Abort</button>
        </div>
      )}
      <main className="main" key={repo.root}>
        {tab === "branches" && <BranchesTab version={version} onOpenRepo={openPath} />}
        {tab === "stashes" && <StashesTab version={version} />}
        {tab === "changes" && <ChangesTab version={version} />}
      </main>
      {consoleOpen && <ConsoleDrawer version={version} onClose={() => setConsoleOpen(false)} />}
      <footer className="statusbar">
        <button className={consoleOpen ? "status-btn on" : "status-btn"} onClick={() => setConsoleOpen((o) => !o)}>
          Console
        </button>
        <span className="muted">{repo.root}</span>
      </footer>
      <DialogHost />
      <ToastHost />
    </div>
  );
}
