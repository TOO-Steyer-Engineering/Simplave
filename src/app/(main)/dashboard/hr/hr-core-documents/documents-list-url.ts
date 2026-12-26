import { Routes } from "@/lib/routes";

export const DOCUMENTS_LIST_PATH = Routes.hr.documents;

export type DocumentsListUrlParams = {
  q?: string;
  category?: string;
};

export function documentsListUrl(params: DocumentsListUrlParams): string {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.category?.trim()) sp.set("category", params.category.trim());
  const qs = sp.toString();
  return qs ? `${DOCUMENTS_LIST_PATH}?${qs}` : DOCUMENTS_LIST_PATH;
}

export function documentsListFiltersActive(
  params: DocumentsListUrlParams,
  search: string,
): boolean {
  return Boolean(params.category?.trim() || params.q?.trim() || search.trim());
}
