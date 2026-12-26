/** Spaltenbreiten Dokumenten-Registry (Resize, localStorage). */
export const DOCUMENT_REGISTRY_COL_WIDTHS = {
  number: 168,
  type: 148,
  status: 120,
  compliance: 168,
  date: 108,
} as const;

export type DocumentRegistryColumnId = keyof typeof DOCUMENT_REGISTRY_COL_WIDTHS;

export const DOCUMENT_REGISTRY_COL_MIN_WIDTHS = {
  number: 120,
  type: 100,
  status: 96,
  compliance: 120,
  date: 88,
} as const;

export const DOCUMENT_REGISTRY_BROWSE_STORAGE_KEY = "easy-erp:document-registry-browse-v1";
