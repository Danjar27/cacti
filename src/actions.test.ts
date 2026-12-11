import { describe, expect, test } from "vitest";
import { cleanError, failureMessage } from "./actions";

describe("cleanError", () => {
  test("drops git hint lines and blank lines", () => {
    expect(cleanError("error: could not apply abc... msg\nhint: After resolving\nhint: run x\n\n")).toBe("error: could not apply abc... msg");
  });
  test("keeps ordinary multi-line errors", () => {
    expect(cleanError("fatal: a\nfatal: b")).toBe("fatal: a\nfatal: b");
  });
});

describe("failureMessage", () => {
  const CONFLICT = "Stopped on conflicts. Resolve them, stage the files in Changes, then press Continue.";
  test("explains conflicts when this action started the operation", () => {
    expect(failureMessage("error: could not apply", null, "CherryPick")).toBe(CONFLICT);
  });
  test("shows the real error when an operation was already in progress", () => {
    expect(failureMessage("fatal: You have unstaged changes", "Rebase", "Rebase")).toBe("fatal: You have unstaged changes");
  });
  test("shows the real error when nothing is in progress", () => {
    expect(failureMessage("fatal: no upstream\nhint: x", null, null)).toBe("fatal: no upstream");
  });
});
