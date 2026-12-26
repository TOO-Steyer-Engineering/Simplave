"use server";

import {
  forgetDocumentLineCatalog,
  listDocumentLineCatalog,
  rememberDocumentLineCatalog,
} from "@/lib/finance/finance-line-catalog.server";
import type { LineCatalogKind } from "@/lib/finance/finance-line-catalog";

export async function listDocumentLineCatalogAction() {
  return listDocumentLineCatalog();
}

export async function rememberDocumentLineCatalogAction(kind: LineCatalogKind, label: string) {
  return rememberDocumentLineCatalog(kind, label);
}

export async function forgetDocumentLineCatalogAction(kind: LineCatalogKind, label: string) {
  return forgetDocumentLineCatalog(kind, label);
}
