import { describe, it, expect } from "vitest";
import {
  deriveHubBatchMetadataTodayDerived,
  indexHubBatchMetadataFutureSlicesByFileId,
  projectHubBatchMetadataMerged,
  HUB_BATCH_METADATA_VIEW_MODEL_KEYS_EXCLUDED_FROM_HUB_LIST_BATCH_SLICE,
} from "../documents-hub-attachment-batch-metadata-foundation";

describe("documents-hub-attachment-batch-metadata-foundation", () => {
  it("deriveHubBatchMetadataTodayDerived spiegelt nur Referenz ohne Batch", () => {
    expect(deriveHubBatchMetadataTodayDerived({ current_file_id: null })).toEqual({ kind: "none" });
    expect(
      deriveHubBatchMetadataTodayDerived({
        current_file_id: "550e8400-e29b-41d4-a716-446655440000",
      })
    ).toEqual({
      kind: "reference_only",
      fileId: "550e8400-e29b-41d4-a716-446655440000",
    });
  });

  it("indexHubBatchMetadataFutureSlicesByFileId dedupliziert nach fileId", () => {
    const a = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const m = indexHubBatchMetadataFutureSlicesByFileId([
      { fileId: a, displayName: "first" },
      { fileId: a, displayName: "second" },
    ]);
    expect(m.get(a)?.displayName).toBe("second");
  });

  it("projectHubBatchMetadataMerged: optionaler Batch-Slice nach Map", () => {
    const fid = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    const slice = { fileId: fid, displayName: "x.pdf" };
    const map = indexHubBatchMetadataFutureSlicesByFileId([slice]);
    expect(projectHubBatchMetadataMerged({ current_file_id: fid }, map)).toEqual({
      kind: "reference_only",
      fileId: fid,
      batchSlice: slice,
    });
    expect(projectHubBatchMetadataMerged({ current_file_id: fid }, null)).toEqual({
      kind: "reference_only",
      fileId: fid,
      batchSlice: null,
    });
  });

  it("Excluded-Keys-Liste enthält previewUrl und downloadUrl", () => {
    expect(HUB_BATCH_METADATA_VIEW_MODEL_KEYS_EXCLUDED_FROM_HUB_LIST_BATCH_SLICE).toContain("previewUrl");
    expect(HUB_BATCH_METADATA_VIEW_MODEL_KEYS_EXCLUDED_FROM_HUB_LIST_BATCH_SLICE).toContain("downloadUrl");
  });
});
