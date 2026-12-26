import { describe, it, expect } from "vitest";
import {
  collectCurrentFileIdsForBatchPrep,
  deriveHubAttachmentIndicatorReadiness,
} from "../documents-hub-attachment-indicator";

describe("documents-hub-attachment-indicator", () => {
  it("leitet no_current_file_reference aus null/leer ab", () => {
    expect(deriveHubAttachmentIndicatorReadiness({ current_file_id: null })).toEqual({
      kind: "no_current_file_reference",
    });
    expect(deriveHubAttachmentIndicatorReadiness({ current_file_id: "" })).toEqual({
      kind: "no_current_file_reference",
    });
    expect(deriveHubAttachmentIndicatorReadiness({ current_file_id: "   " })).toEqual({
      kind: "no_current_file_reference",
    });
  });

  it("leitet current_file_reference_present mit getrimmter UUID ab", () => {
    expect(
      deriveHubAttachmentIndicatorReadiness({
        current_file_id: "  550e8400-e29b-41d4-a716-446655440000  ",
      })
    ).toEqual({
      kind: "current_file_reference_present",
      fileId: "550e8400-e29b-41d4-a716-446655440000",
    });
  });

  it("collectCurrentFileIdsForBatchPrep dedupliziert und sortiert", () => {
    const a = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const b = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    expect(
      collectCurrentFileIdsForBatchPrep([
        { current_file_id: a },
        { current_file_id: a },
        { current_file_id: null },
        { current_file_id: b },
      ])
    ).toEqual([a, b]);
  });
});
