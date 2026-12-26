/** @vitest-environment jsdom */

import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DatabaseSchemaInstallationStatus } from "@/lib/database/config";
import { useLiveSchemaInstallStatus } from "../use-live-schema-install-status";

function installation(
  phase: DatabaseSchemaInstallationStatus["phase"],
  completedMigrations: number,
): DatabaseSchemaInstallationStatus {
  return {
    active: phase !== "completed",
    phase,
    message: null,
    startedAt: "2026-10-19T04:29:03.594Z",
    updatedAt: "2026-10-19T04:29:03.594Z",
    completedAt: null,
    totalMigrations: 58,
    completedMigrations,
    currentMigrationName: null,
    currentMigrationVersion: null,
    lastAppliedVersion: null,
  } as DatabaseSchemaInstallationStatus;
}

function okResponse(inst: DatabaseSchemaInstallationStatus) {
  return {
    ok: true,
    json: async () => ({
      installation: inst,
      state: inst.phase === "completed" ? "installed" : "pending",
      ready: inst.phase === "completed",
      stackReady: true,
      lastError: null,
    }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useLiveSchemaInstallStatus", () => {
  it("pollt nach einem fehlgeschlagenen Statusabruf weiter bis zum Abschluss", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okResponse(installation("installing", 19)))
      .mockResolvedValueOnce({ ok: false, json: async () => ({}) })
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue(okResponse(installation("completed", 58)));
    vi.stubGlobal("fetch", fetchMock);

    const initial = installation("installing", 0);
    const { result } = renderHook(() => useLiveSchemaInstallStatus(initial, false));

    await waitFor(() => expect(result.current.schemaReady).toBe(true), { timeout: 15_000 });
    expect(result.current.installation?.completedMigrations).toBe(58);
  }, 20_000);
});
