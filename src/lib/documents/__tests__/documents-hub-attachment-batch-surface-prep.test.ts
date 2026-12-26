import { describe, it, expect } from "vitest";
import {
  buildHubBatchSurfacePrepSummary,
  deriveHubBatchSurfacePrepDerivedStage,
  hubBatchSurfacePrepConceptualNextStagesAfterDerived,
} from "../documents-hub-attachment-batch-surface-prep";

describe("documents-hub-attachment-batch-surface-prep", () => {
  it("deriveHubBatchSurfacePrepDerivedStage: none vs reference_only", () => {
    expect(deriveHubBatchSurfacePrepDerivedStage({ current_file_id: null })).toBe("none");
    expect(deriveHubBatchSurfacePrepDerivedStage({ current_file_id: "" })).toBe("none");
    expect(
      deriveHubBatchSurfacePrepDerivedStage({
        current_file_id: "550e8400-e29b-41d4-a716-446655440000",
      })
    ).toBe("reference_only");
  });

  it("hubBatchSurfacePrepConceptualNextStagesAfterDerived: nur konzeptionelle Folge, keine Datenbehauptung", () => {
    expect(hubBatchSurfacePrepConceptualNextStagesAfterDerived("none")).toEqual(["reference_only"]);
    expect(hubBatchSurfacePrepConceptualNextStagesAfterDerived("reference_only")).toEqual([
      "batch_metadata_candidate",
      "full_vm_candidate",
    ]);
  });

  it("buildHubBatchSurfacePrepSummary: Dedup und Zähler", () => {
    const fid = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const s = buildHubBatchSurfacePrepSummary([
      { current_file_id: fid },
      { current_file_id: fid },
      { current_file_id: null },
    ]);
    expect(s.dedupedFileIds).toEqual([fid]);
    expect(s.rowCount).toBe(3);
    expect(s.derivedReferenceOnlyCount).toBe(2);
    expect(s.derivedNoneCount).toBe(1);
  });
});
