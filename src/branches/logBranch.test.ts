import { describe, expect, test } from "vitest";
import type { Branch } from "../bindings/Branch";
import { defaultLogBranch } from "./logBranch";

const b = (name: string, kind: Branch["kind"] = "LocalBranch", is_current = false): Branch =>
  ({ name, kind, target: "x", upstream: null, ahead: 0, behind: 0, upstream_gone: false, is_current });

describe("defaultLogBranch", () => {
  test("pins main, then master", () => {
    expect(defaultLogBranch([b("feature", "LocalBranch", true), b("main")])).toBe("main");
    expect(defaultLogBranch([b("master"), b("dev", "LocalBranch", true)])).toBe("master");
  });
  test("ignores remote branches named main", () => {
    expect(defaultLogBranch([b("origin/main", "RemoteBranch"), b("dev", "LocalBranch", true)])).toBe("dev");
  });
  test("falls back to the current branch, then to all branches", () => {
    expect(defaultLogBranch([b("trunk", "LocalBranch", true)])).toBe("trunk");
    expect(defaultLogBranch([])).toBeNull();
  });
});
