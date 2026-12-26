// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isStaleBuildError, reloadOnceForStaleBuild } from "../stale-build-reload";

describe("stale build reload", () => {
  const reload = vi.fn();

  beforeEach(() => {
    window.sessionStorage.clear();
    reload.mockReset();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("erkennt fehlende Programmteile und Server-Aktionen", () => {
    expect(isStaleBuildError(new Error("Loading chunk 12526 failed."))).toBe(true);
    expect(isStaleBuildError({ name: "ChunkLoadError", message: "x" })).toBe(true);
    expect(isStaleBuildError(new Error('Failed to find Server Action "abc"'))).toBe(true);
    expect(isStaleBuildError(new Error("Cannot read properties of undefined"))).toBe(false);
  });

  it("lädt nur einmal pro Minute neu", () => {
    const err = new Error("Loading chunk 1 failed.");
    expect(reloadOnceForStaleBuild(err, 1_000_000)).toBe(true);
    expect(reloadOnceForStaleBuild(err, 1_030_000)).toBe(false);
    expect(reloadOnceForStaleBuild(err, 1_070_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("lässt andere Fehler in Ruhe", () => {
    expect(reloadOnceForStaleBuild(new Error("boom"))).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
