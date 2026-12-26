/**
 * Serverseitige Integration: Auth-, Permission-, Mandanten- und Modul-Gates vor
 * `fetchHubBatchMetadataSlicesRuntime`. Keine Viewer-/Preview-Logik, keine Hub-UI.
 *
 * Nur von Server Actions, Route Handlern oder RSC importieren — nicht aus Client-Komponenten.
 */

import { createClient } from "@/lib/database/server";
import { hasAnyPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import {
  fetchHubBatchMetadataSlicesRuntime,
  type HubBatchMetadataRuntimeFetchResult,
} from "./documents-hub-attachment-batch-runtime-fetch-foundation";
import type {
  HubBatchMetadataBatchRequestContract,
  HubBatchMetadataBatchResponseContract,
} from "./documents-hub-attachment-batch-endpoint-contract";

export type HubBatchMetadataIntegrationError =
  | "auth"
  | "forbidden"
  | "no_tenant"
  | "module_disabled"
  | "limit_exceeded"
  | "database_error";

export type HubBatchMetadataIntegrationResult =
  | {
      ok: true;
      response: HubBatchMetadataBatchResponseContract;
      partial: boolean;
      missingFileIds: readonly string[];
    }
  | { ok: false; error: HubBatchMetadataIntegrationError; message?: string };

/** Reine Abbildung Runtime-Fetch → Integrationsergebnis (Tests, kein doppeltes Gate). */
export function hubBatchMetadataRuntimeFetchResultToIntegrationResult(
  fetchResult: HubBatchMetadataRuntimeFetchResult
): HubBatchMetadataIntegrationResult {
  if (!fetchResult.ok) {
    return {
      ok: false,
      error: fetchResult.code === "limit_exceeded" ? "limit_exceeded" : "database_error",
      message: fetchResult.message,
    };
  }
  return {
    ok: true,
    response: fetchResult.response,
    partial: fetchResult.partial,
    missingFileIds: fetchResult.missingFileIds,
  };
}

/**
 * Rein deklarative Vorbedingungen (ohne I/O) — für unit tests und Dokumentation der Gate-Reihenfolge.
 * Reihenfolge: User → Hub-Zugang (wie requireDocumentsPlatformRead: read **oder** manage) → tenant → Modul.
 */
export function interpretHubBatchMetadataIntegrationPreconditions(flags: {
  hasUser: boolean;
  /** Entspricht requireDocumentsPlatformRead: documents.platform.read oder .manage */
  documentsPlatformHubAccess: boolean;
  tenantId: string | null;
  documentsModuleEnabled: boolean;
}): { proceed: true; tenantId: string } | { proceed: false; result: HubBatchMetadataIntegrationResult } {
  if (!flags.hasUser) {
    return { proceed: false, result: { ok: false, error: "auth" } };
  }
  if (!flags.documentsPlatformHubAccess) {
    return { proceed: false, result: { ok: false, error: "forbidden" } };
  }
  if (!flags.tenantId) {
    return { proceed: false, result: { ok: false, error: "no_tenant" } };
  }
  if (!flags.documentsModuleEnabled) {
    return { proceed: false, result: { ok: false, error: "module_disabled" } };
  }
  return { proceed: true, tenantId: flags.tenantId };
}

/**
 * Voller Integrationspfad mit Gates und einem Batch-Select (kein per-Zeilen-Fetch).
 */
export async function runHubBatchMetadataRuntimeIntegration(
  request: HubBatchMetadataBatchRequestContract
): Promise<HubBatchMetadataIntegrationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "auth" };
  }

  const documentsPlatformHubAccess = await hasAnyPermission(supabase, [
    PERMISSION_KEYS.DOCUMENTS_PLATFORM_READ,
    PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE,
  ]);
  const tenantId = await getSessionTenantId();

  const { data: ts } = tenantId
    ? await supabase
        .from("tenant_settings")
        .select("documents_module_enabled")
        .eq("tenant_id", tenantId)
        .maybeSingle()
    : { data: null };

  const gate = interpretHubBatchMetadataIntegrationPreconditions({
    hasUser: true,
    documentsPlatformHubAccess,
    tenantId,
    documentsModuleEnabled: Boolean(ts?.documents_module_enabled),
  });
  if (!gate.proceed) {
    return gate.result;
  }

  const fetchResult = await fetchHubBatchMetadataSlicesRuntime(supabase, gate.tenantId, request);
  return hubBatchMetadataRuntimeFetchResultToIntegrationResult(fetchResult);
}
