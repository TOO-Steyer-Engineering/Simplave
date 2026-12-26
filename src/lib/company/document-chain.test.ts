/**
 * D18: Document Chain Tests
 * Tests pure functions: isSnapshotRequiredForDocumentStatus.
 */

import { describe, it, expect } from "vitest";
import { isSnapshotRequiredForDocumentStatus } from "./document-chain";
import type { DocumentLifecycleStage } from "./document-chain";

describe("isSnapshotRequiredForDocumentStatus", () => {
  const requiredStages: DocumentLifecycleStage[] = ["sent", "finalized", "paid", "accepted"];
  const notRequiredStages: DocumentLifecycleStage[] = ["draft", "void", "rejected", "overdue"];

  it.each(requiredStages)("returns true for %s", (stage) => {
    expect(isSnapshotRequiredForDocumentStatus(stage)).toBe(true);
  });

  it.each(notRequiredStages)("returns false for %s", (stage) => {
    expect(isSnapshotRequiredForDocumentStatus(stage)).toBe(false);
  });
});
