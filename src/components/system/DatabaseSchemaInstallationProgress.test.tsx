import { describe, expect, it } from "vitest";

import { formatInstallationStepStatus } from "@/components/system/DatabaseSchemaInstallationProgress";
import { isSchemaInstallInProgress } from "@/components/system/use-live-schema-install-status";
import type { DatabaseSchemaInstallationStatus } from "@/lib/database/config";

function base(
  phase: DatabaseSchemaInstallationStatus["phase"],
): DatabaseSchemaInstallationStatus {
  return {
    active: phase !== "completed" && phase !== "error" && phase !== "idle",
    phase,
    message: null,
    startedAt: null,
    updatedAt: null,
    completedAt: null,
    totalMigrations: 10,
    completedMigrations: phase === "completed" ? 10 : 0,
    currentMigrationName: null,
    currentMigrationVersion: null,
    lastAppliedVersion: null,
  };
}

describe("formatInstallationStepStatus", () => {
  it("markiert alle Schritte als done bei completed", () => {
    const installation = base("completed");
    expect(formatInstallationStepStatus(installation, "saving")).toBe("done");
    expect(formatInstallationStepStatus(installation, "connecting")).toBe("done");
    expect(formatInstallationStepStatus(installation, "installing")).toBe("done");
  });

  it("setzt connecting auf current und installing auf pending", () => {
    const installation = base("connecting");
    expect(formatInstallationStepStatus(installation, "saving")).toBe("done");
    expect(formatInstallationStepStatus(installation, "connecting")).toBe("current");
    expect(formatInstallationStepStatus(installation, "installing")).toBe("pending");
  });
});

describe("isSchemaInstallInProgress", () => {
  it("is false when phase is completed even if active is stuck true", () => {
    expect(isSchemaInstallInProgress({ ...base("completed"), active: true })).toBe(false);
  });

  it("is true while installing", () => {
    expect(isSchemaInstallInProgress(base("installing"))).toBe(true);
  });
});
