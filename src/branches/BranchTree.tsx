import { useState } from "react";
import type { Branch } from "../bindings/Branch";
import type { Worktree } from "../bindings/Worktree";
import { buildTree, type TreeNode } from "./buildTree";

type Props = {
  refs: Branch[];
  /** Root of the open repository; its own worktree is not listed. */
  root: string;
  worktrees: Worktree[];
  selected: string | null;
  onSelect: (b: Branch) => void;
  /** Double-click: isolate this branch in the log. */
  onActivate?: (b: Branch) => void;
  onBranchContext?: (b: Branch, e: React.MouseEvent) => void;
  onWorktreeContext?: (w: Worktree, e: React.MouseEvent) => void;
  sectionAction?: (section: "Local" | "Worktrees") => React.ReactNode;
};

export default function BranchTree({ refs, root, worktrees, selected, onSelect, onActivate, onBranchContext, onWorktreeContext, sectionAction }: Props) {
  const [q, setQ] = useState("");
  const match = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase());
  const of = (kind: Branch["kind"]) => refs.filter((r) => r.kind === kind && match(r.name));
  const byName = new Map(refs.map((r) => [r.kind + r.name, r]));
  const wts = worktrees.filter((w) => w.path !== root && match(w.path + (w.branch ?? "")));

  const section = (title: "Local" | "Remote" | "Tags", kind: Branch["kind"]) => {
    const list = of(kind);
    return (
      <Section title={title} count={list.length} action={title === "Local" ? sectionAction?.("Local") : undefined} defaultOpen={title !== "Tags"}>
        {buildTree(list.map((b) => b.name)).map((n) => (
          <Node key={n.label + (n.fullName ?? "/")} node={n} depth={0} kind={kind} {...{ byName, selected, onSelect, onActivate, onBranchContext }} />
        ))}
      </Section>
    );
  };

  return (
    <>
      <div className="toolbar">
        <input className="search" placeholder="Branch or tag" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="scroll">
        {section("Local", "LocalBranch")}
        {section("Remote", "RemoteBranch")}
        {section("Tags", "Tag")}
        <Section title="Worktrees" count={wts.length} action={sectionAction?.("Worktrees")} defaultOpen>
          {wts.map((w) => (
            <button
              key={w.path}
              className="item"
              style={{ paddingLeft: 18 }}
              title={w.path}
              onContextMenu={(e) => { e.preventDefault(); onWorktreeContext?.(w, e); }}
            >
              <span>{w.path.split("/").pop()}</span>
              {w.is_main && <span className="muted small">main</span>}
              <span className="badge">{w.branch ?? w.head.slice(0, 8)}</span>
            </button>
          ))}
        </Section>
      </div>
    </>
  );
}

function Section({ title, count, children, action, defaultOpen }: { title: string; count: number; children: React.ReactNode; action?: React.ReactNode; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <div className="sec">
        <button onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} {title}</button>
        <span>{count}</span>
        <span className="spacer" />
        {action}
      </div>
      {open && children}
    </>
  );
}

function Node(p: {
  node: TreeNode; depth: number; kind: Branch["kind"]; byName: Map<string, Branch>; selected: string | null;
  onSelect: Props["onSelect"]; onActivate?: Props["onActivate"]; onBranchContext?: Props["onBranchContext"];
}) {
  const [open, setOpen] = useState(true);
  const pad = { paddingLeft: 18 + p.depth * 14 };
  if (!p.node.fullName) {
    return (
      <>
        <button className="item" style={pad} onClick={() => setOpen(!open)}>
          <span className="muted">{open ? "▾" : "▸"}</span> {p.node.label}
        </button>
        {open && p.node.children.map((c) => <Node key={c.label + (c.fullName ?? "/")} {...p} node={c} depth={p.depth + 1} />)}
      </>
    );
  }
  const b = p.byName.get(p.kind + p.node.fullName)!;
  const key = b.kind + b.name;
  return (
    <button
      className={p.selected === key ? "item sel" : "item"}
      style={pad}
      onClick={() => p.onSelect(b)}
      onDoubleClick={() => p.onActivate?.(b)}
      onContextMenu={(e) => { e.preventDefault(); p.onBranchContext?.(b, e); }}
      title={b.upstream ? `${b.name} → ${b.upstream}` : b.name}
    >
      {b.is_current ? <span className="star">★</span> : null}
      <span className={b.is_current ? "strong" : ""}>{p.node.label}</span>
      <span className="badge">
        {b.upstream_gone && <span className="muted">gone</span>}
        {b.ahead > 0 && <span className="up">↑{b.ahead} </span>}
        {b.behind > 0 && <span className="down">↓{b.behind}</span>}
      </span>
    </button>
  );
}
