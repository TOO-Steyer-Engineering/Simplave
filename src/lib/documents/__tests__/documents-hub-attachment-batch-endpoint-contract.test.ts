import { describe, it, expect } from "vitest";
import {
  buildHubBatchMetadataBatchRequestContract,
  hubBatchMetadataResponseContractToSliceMap,
  mergeHubRowsWithBatchResponseContract,
  normalizeHubBatchMetadataRequestFileIds,
} from "../documents-hub-attachment-batch-endpoint-contract";

describe("documents-hub-attachment-batch-endpoint-contract", () => {
  it("normalizeHubBatchMetadataRequestFileIds dedupliziert und sortiert", () => {
    expect(normalizeHubBatchMetadataRequestFileIds(["b", "a", "b", "  "])).toEqual(["a", "b"]);
  });

  it("buildHubBatchMetadataBatchRequestContract liefert stabilen Request", () => {
    const fid = "550e8400-e29b-41d4-a716-446655440000";
    expect(buildHubBatchMetadataBatchRequestContract([fid, fid])).toEqual({ fileIds: [fid] });
  });

  it("hubBatchMetadataResponseContractToSliceMap und Merge ohne Fetch", () => {
    const fid = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const response = {
      slices: [{ fileId: fid, displayName: "x.pdf" }],
    };
    const map = hubBatchMetadataResponseContractToSliceMap(response);
    expect(map.get(fid)?.displayName).toBe("x.pdf");
    const rows = mergeHubRowsWithBatchResponseContract([{ current_file_id: fid }], response);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "reference_only",
      fileId: fid,
      batchSlice: { fileId: fid, displayName: "x.pdf" },
    });
  });

  it("merge mit fehlendem Slice liefert batchSlice null", () => {
    const fid = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    const merged = mergeHubRowsWithBatchResponseContract([{ current_file_id: fid }], { slices: [] });
    expect(merged[0]).toMatchObject({ kind: "reference_only", fileId: fid, batchSlice: null });
  });
});
