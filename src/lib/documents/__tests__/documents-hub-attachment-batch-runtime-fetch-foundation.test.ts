import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeHubBatchMetadataMissingFileIds,
  fetchHubBatchMetadataSlicesRuntime,
  mapCoreFileRowToHubBatchMetadataSlice,
  validateHubBatchMetadataRuntimeRequest,
  HUB_BATCH_METADATA_RUNTIME_MAX_FILE_IDS,
} from "../documents-hub-attachment-batch-runtime-fetch-foundation";

describe("documents-hub-attachment-batch-runtime-fetch-foundation", () => {
  it("validateHubBatchMetadataRuntimeRequest lehnt zu große Mengen ab", () => {
    const ids = Array.from({ length: HUB_BATCH_METADATA_RUNTIME_MAX_FILE_IDS + 1 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    const r = validateHubBatchMetadataRuntimeRequest({ fileIds: ids });
    expect(r).toEqual({ ok: false, code: "limit_exceeded" });
  });

  it("mapCoreFileRowToHubBatchMetadataSlice ohne URLs", () => {
    expect(
      mapCoreFileRowToHubBatchMetadataSlice({
        id: "f1",
        file_name: "a.pdf",
        mime_type: "application/pdf",
        size_bytes: 10,
      })
    ).toEqual({
      fileId: "f1",
      displayName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: 10,
    });
  });

  it("computeHubBatchMetadataMissingFileIds", () => {
    expect(computeHubBatchMetadataMissingFileIds(["a", "b"], ["a"])).toEqual(["b"]);
  });

  it("fetchHubBatchMetadataSlicesRuntime: leere Liste → leere slices", async () => {
    const supabase = {} as SupabaseClient;
    const r = await fetchHubBatchMetadataSlicesRuntime(supabase, "t", { fileIds: ["", "  "] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.response.slices).toEqual([]);
      expect(r.partial).toBe(false);
      expect(r.missingFileIds).toEqual([]);
    }
  });

  it("fetchHubBatchMetadataSlicesRuntime: database_error bei Supabase-Fehler", async () => {
    const supabase = {
      schema: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              in: () => Promise.resolve({ data: null, error: { message: "db fail" } }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    const r = await fetchHubBatchMetadataSlicesRuntime(supabase, "tenant-1", {
      fileIds: ["550e8400-e29b-41d4-a716-446655440000"],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe("database_error");
      expect(r.message).toBe("db fail");
    }
  });

  it("fetchHubBatchMetadataSlicesRuntime: ok mit partial/missing", async () => {
    const supabase = {
      schema: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              in: () =>
                Promise.resolve({
                  data: [
                    {
                      id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                      file_name: "x.pdf",
                      mime_type: "application/pdf",
                      size_bytes: 1,
                    },
                  ],
                  error: null,
                }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;
    const r = await fetchHubBatchMetadataSlicesRuntime(supabase, "tenant-1", {
      fileIds: ["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.partial).toBe(true);
      expect(r.missingFileIds).toEqual(["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"]);
      expect(r.response.slices).toHaveLength(1);
    }
  });
});
