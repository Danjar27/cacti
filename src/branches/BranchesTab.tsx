import { useEffect, useMemo, useState } from "react";
import * as api from "../api";
import type { Branch } from "../bindings/Branch";
import type { FileChange } from "../bindings/FileChange";
import type { Worktree } from "../bindings/Worktree";
import Splitter from "../ui/Splitter";
import DiffOverlay from "../ui/DiffOverlay";
import ContextMenu, { type MenuState } from "../ui/ContextMenu";
import BranchTree from "./BranchTree";
import LogTable from "./LogTable";
import CommitDetails from "./CommitDetails";
import RebaseDialog from "./RebaseDialog";
import { branchMenu, commitMenu, newBranch, newWorktree, worktreeMenu } from "./menus";
import { defaultLogBranch } from "./logBranch";

export default function BranchesTab({ version, onOpenRepo }: { version: number; onOpenRepo: (path: string) => void }) {
  const [refs, setRefs] = useState<Branch[]>([]);
  const [worktrees, setWorktrees] = useState<Worktree[]>([]);
  const [root, setRoot] = useState("");
  const [head, setHead] = useState("");
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  // undefined until refs first load; then a branch name, or null for all branches.
  const [logBranch, setLogBranch] = useState<string | null | undefined>(undefined);
  const [diffFile, setDiffFile] = useState<FileChange | null>(null);
  const [menu, setMenu] = useState<MenuState>(null);
  const [rebaseFrom, setRebaseFrom] = useState<string | null>(null);
  const [leftW, setLeftW] = useState(260);
  const [rightW, setRightW] = useState(380);

  useEffect(() => {
    api.getRefs().then(setRefs).catch(() => setRefs([]));
    api.getWorktrees().then(setWorktrees).catch(() => setWorktrees([]));
    api.getRepoInfo().then((r) => { setRoot(r.root); setHead(r.head.short_hash ?? ""); }).catch(() => {});
  }, [version]);

  useEffect(() => {
    if (logBranch === undefined) {
      if (refs.length) setLogBranch(defaultLogBranch(refs));
    } else if (logBranch && !refs.some((r) => r.name === logBranch)) {
      setLogBranch(null); // the isolated branch was deleted or renamed
    }
  }, [refs, logBranch]);
  const branchNames = refs.filter((r) => r.kind !== "Tag").map((r) => r.name);

  // The log only reloads when refs or HEAD move, so focus/refresh keeps your scroll position.
  const logKey = useMemo(() => head + "|" + refs.map((r) => r.kind + r.name + r.target).join(","), [refs, head]);
  const current = refs.find((r) => r.is_current);
  const at = (e: React.MouseEvent) => ({ x: e.clientX, y: e.clientY });

  return (
    <div className="cols">
      <div className="col" style={{ width: leftW }}>
        <BranchTree
          refs={refs}
          root={root}
          worktrees={worktrees}
          selected={selectedRef}
          onSelect={(b) => {
            setSelectedRef(b.kind + b.name);
            setJumpTo(null);
            queueMicrotask(() => setJumpTo(b.target));
          }}
          onActivate={(b) => setLogBranch(b.name)}
          onBranchContext={(b, e) => setMenu({ ...at(e), items: branchMenu(b, current, root, setLogBranch) })}
          onWorktreeContext={(w, e) => setMenu({ ...at(e), items: worktreeMenu(w, onOpenRepo) })}
          sectionAction={(s) => (
            <button
              className="sec-add"
              title={s === "Local" ? "New branch from HEAD" : "New worktree"}
              onClick={() => (s === "Local" ? newBranch("HEAD", current?.name ?? "HEAD") : newWorktree(root, null, "HEAD"))}
            >
              +
            </button>
          )}
        />
      </div>
      <Splitter onResize={(dx) => setLeftW((w) => Math.max(160, Math.min(600, w + dx)))} />
      <div className="col" style={{ flex: 1 }}>
        <div className="toolbar">
          <input className="search" placeholder="Text, hash or author" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <label className={logBranch ? "chip on" : "chip"} title="Show only one branch's commits (double-click a branch to isolate it)">
            Branch:
            <select value={logBranch ?? ""} onChange={(e) => setLogBranch(e.target.value || null)}>
              <option value="">All</option>
              {branchNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            {logBranch && <button className="chip-x" title="Show all branches" onClick={() => setLogBranch(null)}>×</button>}
          </label>
        </div>
        {logBranch !== undefined && <LogTable
          version={logKey}
          branch={logBranch}
          selected={selected}
          onSelect={setSelected}
          jumpTo={jumpTo}
          filter={filter}
          onContext={(r, e) => setMenu({ ...at(e), items: commitMenu(r, current, root, setRebaseFrom) })}
        />}
      </div>
      <Splitter onResize={(dx) => setRightW((w) => Math.max(240, Math.min(800, w - dx)))} />
      <div className="col details" style={{ width: rightW }}>
        <CommitDetails hash={selected} onOpenFile={setDiffFile} />
      </div>
      {diffFile && selected && (
        <DiffOverlay
          title={diffFile.old_path ? `${diffFile.old_path} → ${diffFile.path}` : diffFile.path}
          load={() => api.getFileDiff(selected, diffFile)}
          onClose={() => setDiffFile(null)}
        />
      )}
      {rebaseFrom && <RebaseDialog from={rebaseFrom} branch={current?.name ?? "HEAD"} onClose={() => setRebaseFrom(null)} />}
      <ContextMenu menu={menu} onClose={() => setMenu(null)} />
    </div>
  );
}
