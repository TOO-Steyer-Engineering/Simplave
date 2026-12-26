import { describe, it, expect } from "vitest";
import {
  mapDocumentsHubRowFromDb,
  mapDocumentsHubRowsFromDb,
  type DocumentsHubRowFromDb,
} from "../documents-hub-attachment-read-model";

function row(overrides: Partial<DocumentsHubRowFromDb> = {}): DocumentsHubRowFromDb {
  return {
    id: "d1",
    title: "T",
    status: "draft",
    created_at: "2026-01-01T00:00:00.000Z",
    primary_entity_type: "none",
    current_file_id: null,
    ...overrides,
  };
}

describe("documents-hub-attachment-read-model", () => {
  it("mapDocumentsHubRowFromDb projiziert Metadaten und current_file_id", () => {
    expect(mapDocumentsHubRowFromDb(row({ current_file_id: "f-uuid" }))).toEqual({
      id: "d1",
      title: "T",
      status: "draft",
      created_at: "2026-01-01T00:00:00.000Z",
      primary_entity_type: "none",
      current_file_id: "f-uuid",
    });
  });

  it("normalisiert fehlendes current_file_id zu null", () => {
    expect(mapDocumentsHubRowFromDb(row({ current_file_id: null })).current_file_id).toBe(null);
    expect(
      mapDocumentsHubRowFromDb({ ...row(), current_file_id: undefined as unknown as null }).current_file_id
    ).toBe(null);
  });

  it("mapDocumentsHubRowsFromDb mappt alle Zeilen", () => {
    expect(mapDocumentsHubRowsFromDb([row({ id: "a" }), row({ id: "b" })])).toHaveLength(2);
  });
});
