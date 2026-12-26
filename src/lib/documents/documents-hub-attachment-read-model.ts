/**
 * Read-Model-Projection für den Documents-Hub: Metadatenbasis plus kanonischer
 * Attachment-Bezug (gleiche Spalte wie Dokumentdetail). Keine Storage-/Backend-Calls,
 * keine Viewer-Logik.
 */

import type { DocumentsHubPrimaryEntityType } from "./documents-hub-visibility-filter-taxonomy-foundation";

export type DocumentsHubMetadataBase = {
  id: string;
  title: string;
  status: string;
  created_at: string;
  /** core.documents.primary_entity_type — Primärbezug (CHECK gemäß Migration). */
  primary_entity_type: DocumentsHubPrimaryEntityType;
};

/** Vorbereitungsbasis für spätere Hub-Attachment-Flächen: ein Feld, keine zweite Wahrheit. */
export type DocumentsHubAttachmentReadiness = {
  /** core.documents.current_file_id — kanonischer Verweis auf core.files, sonst null. */
  current_file_id: string | null;
};

export type DocumentsHubRow = DocumentsHubMetadataBase & DocumentsHubAttachmentReadiness;

/** Zeilenform aus einer einzelnen core.documents-Select-Abfrage (kein Join, kein N+1). */
export type DocumentsHubRowFromDb = {
  id: string;
  title: string;
  status: string;
  created_at: string;
  primary_entity_type: string;
  current_file_id: string | null;
};

function mapPrimaryEntityType(raw: string): DocumentsHubPrimaryEntityType {
  return raw as DocumentsHubPrimaryEntityType;
}

export function mapDocumentsHubRowFromDb(row: DocumentsHubRowFromDb): DocumentsHubRow {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    created_at: row.created_at,
    primary_entity_type: mapPrimaryEntityType(row.primary_entity_type),
    current_file_id: row.current_file_id ?? null,
  };
}

export function mapDocumentsHubRowsFromDb(rows: DocumentsHubRowFromDb[]): DocumentsHubRow[] {
  return rows.map(mapDocumentsHubRowFromDb);
}
