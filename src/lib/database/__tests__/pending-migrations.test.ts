import { describe, expect, it } from "vitest";
import {
  countPendingAgainstApplied,
  countPendingFromInstalledVersion,
  resolveSchemaPending,
} from "../pending-migrations";

const LOCAL = ["20260829120000", "20260831120000", "20260831150000"];

describe("countPendingFromInstalledVersion", () => {
  it("is zero when the stored version is the latest local file", () => {
    expect(countPendingFromInstalledVersion(LOCAL, "20260831150000")).toBe(0);
  });

  it("counts files after the stored version", () => {
    expect(countPendingFromInstalledVersion(LOCAL, "20260831120000")).toBe(1);
  });

  it("treats an unknown or missing stored version as all local files pending", () => {
    expect(countPendingFromInstalledVersion(LOCAL, null)).toBe(3);
    expect(countPendingFromInstalledVersion(LOCAL, "19990101000000")).toBe(3);
  });
});

describe("countPendingAgainstApplied", () => {
  it("is zero when every local file is in schema_migrations", () => {
    expect(countPendingAgainstApplied(LOCAL, LOCAL)).toBe(0);
  });

  it("counts local files that db push has not recorded yet", () => {
    expect(countPendingAgainstApplied(LOCAL, ["20260829120000", "20260831120000"])).toBe(1);
  });

  it("ignores extra applied versions that are not local files", () => {
    expect(countPendingAgainstApplied(LOCAL, [...LOCAL, "20990101000000"])).toBe(0);
  });
});

describe("resolveSchemaPending", () => {
  it("prefers live schema_migrations over a stale stored snapshot", () => {
    const resolved = resolveSchemaPending({
      localVersions: LOCAL,
      storedInstalledVersion: "20260831120000",
      dbAppliedVersions: LOCAL,
    });
    expect(resolved.pendingCount).toBe(0);
    expect(resolved.ready).toBe(true);
    expect(resolved.installedVersion).toBe("20260831150000");
  });

  it("falls back to the stored snapshot when the live table was not read", () => {
    const resolved = resolveSchemaPending({
      localVersions: LOCAL,
      storedInstalledVersion: "20260831120000",
      dbAppliedVersions: null,
    });
    expect(resolved.pendingCount).toBe(1);
    expect(resolved.ready).toBe(false);
  });
});
