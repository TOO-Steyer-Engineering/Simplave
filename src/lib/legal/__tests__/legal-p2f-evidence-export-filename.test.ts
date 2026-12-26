/**
 * P2.Final: Evidence export filename stability (no payload semantics change).
 */

import { describe, expect, it } from "vitest";
import { buildLegalEvidenceExportFilename } from "../evidence-export-filename";

describe("buildLegalEvidenceExportFilename", () => {
  it("includes snapshot id prefix and window for stored snapshot", () => {
    const fn = buildLegalEvidenceExportFilename({
      tenantId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      snapshotId: "11111111-2222-3333-4444-555555555555",
      snapshotYmd: "2026-03-20",
      sourceTimeWindowDays: 30,
    });
    expect(fn).toBe("legal_evidence_snapshot-11111111_tenant-aaaaaaaa_w30d_2026-03-20.json");
  });

  it("uses adhoc pattern when no snapshot id", () => {
    const fn = buildLegalEvidenceExportFilename({
      tenantId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      snapshotId: null,
      snapshotYmd: "2026-03-20",
      sourceTimeWindowDays: 30,
    });
    expect(fn).toBe("legal_evidence_adhoc_tenant-aaaaaaaa_w30d_2026-03-20.json");
  });
});
