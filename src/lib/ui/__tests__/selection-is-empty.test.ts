/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";

import { selectionIsEmpty } from "@/lib/ui/selection-is-empty";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("selectionIsEmpty", () => {
  it("returns true when there is no selection", () => {
    vi.stubGlobal("getSelection", () => ({ toString: () => "" }));
    expect(selectionIsEmpty()).toBe(true);
  });

  it("returns false when text is selected", () => {
    vi.stubGlobal("getSelection", () => ({ toString: () => "abc" }));
    expect(selectionIsEmpty()).toBe(false);
  });
});
