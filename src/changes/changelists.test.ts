import { describe, expect, test } from "vitest";
import { groupChanges, moveToList, DEFAULT_LIST } from "./changelists";
import type { Status } from "../bindings/Status";
import type { FileChange } from "../bindings/FileChange";

const f = (path: string, status: FileChange["status"] = "Modified"): FileChange => ({ path, old_path: null, status });
const st = (p: Partial<Status>): Status => ({ staged: [], unstaged: [], untracked: [], conflicted: [], ...p });

describe("groupChanges", () => {
  test("files go to their list, the rest to the default list", () => {
    const groups = groupChanges(
      st({ staged: [f("a"), f("b")], unstaged: [f("b"), f("c")] }),
      { lists: [{ name: "Experiments", paths: ["c", "gone"] }] },
    );
    expect(groups.map((g) => g.name)).toEqual([DEFAULT_LIST, "Experiments"]);
    expect(groups[0].staged.map((x) => x.path)).toEqual(["a", "b"]);
    expect(groups[0].unstaged.map((x) => x.path)).toEqual(["b"]);
    expect(groups[1].unstaged.map((x) => x.path)).toEqual(["c"]);
  });

  test("empty custom lists are still shown, default always first", () => {
    const groups = groupChanges(st({}), { lists: [{ name: "Later", paths: [] }] });
    expect(groups.map((g) => g.name)).toEqual([DEFAULT_LIST, "Later"]);
  });

  test("missing data means just the default list", () => {
    expect(groupChanges(st({ unstaged: [f("x")] }), null).map((g) => g.name)).toEqual([DEFAULT_LIST]);
  });
});

describe("moveToList", () => {
  test("moves paths out of other lists and into the target", () => {
    const data = moveToList({ lists: [{ name: "A", paths: ["x", "y"] }, { name: "B", paths: [] }] }, ["x"], "B");
    expect(data.lists).toEqual([{ name: "A", paths: ["y"] }, { name: "B", paths: ["x"] }]);
  });

  test("moving to the default list just removes from custom lists", () => {
    const data = moveToList({ lists: [{ name: "A", paths: ["x"] }] }, ["x"], DEFAULT_LIST);
    expect(data.lists).toEqual([{ name: "A", paths: [] }]);
  });

  test("moving to a new list creates it", () => {
    const data = moveToList({ lists: [] }, ["x"], "New");
    expect(data.lists).toEqual([{ name: "New", paths: ["x"] }]);
  });
});
