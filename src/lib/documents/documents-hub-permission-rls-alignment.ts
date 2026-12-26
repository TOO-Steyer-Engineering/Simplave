/**
 * DHPRA: Referenz für Abgleich App-Guard ↔ RLS (Documents Platform, Lesezugriff).
 *
 * `requireDocumentsPlatformRead` verlangt eines von:
 * - `documents.platform.read`
 * - `documents.platform.manage`
 *
 * Die SELECT-Policies für Plattform-Tabellen/Storage (Migration
 * `20260504120000_documents_hub_permission_rls_alignment_select.sql`) verwenden dieselbe ODER-Logik.
 *
 * Keine Runtime-Enforcement-Helfer — nur dokumentarische Konstanten.
 */

import { PERMISSION_KEYS } from "@/lib/permissions/requirePermission";

/** Genau die Permission-Keys, die `requireDocumentsPlatformRead` für den Hub einbezieht. */
export const DOCUMENTS_PLATFORM_ROUTE_READ_ACCESS_KEYS = [
  PERMISSION_KEYS.DOCUMENTS_PLATFORM_READ,
  PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE,
] as const;
