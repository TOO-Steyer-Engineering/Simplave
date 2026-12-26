#!/usr/bin/env node
/**
 * CI read-only verification for the global documents platform (Phase 1–3 foundations).
 * Uses service role for schema/table presence checks only — no writes, no module toggles.
 * Aligned with smoke_all env pattern: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
 *
 * Optional: SMOKE_TENANT_ID — if set, reads tenant_settings for that tenant; otherwise first row.
 */

import { createClient } from "@supabase/supabase-js";

function setEnvAlias(targetKey, sourceKeys) {
  if (process.env[targetKey]) return;
  for (const k of sourceKeys) {
    const v = process.env[k];
    if (v && String(v).trim()) {
      process.env[targetKey] = v;
      return;
    }
  }
}

setEnvAlias("SUPABASE_URL", ["NEXT_PUBLIC_SUPABASE_URL"]);

const url = process.env.DATA_API_URL ?? process.env.SUPABASE_URL;
const key = process.env.DATA_API_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("[documents-ci-verify] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function fail(msg) {
  console.error(`[documents-ci-verify] FAIL: ${msg}`);
  process.exit(1);
}

/** PostgREST errors often include code (e.g. PGRST106) and hint; message alone can be empty with head:true. */
function formatSupabaseError(err) {
  if (!err) return "";
  const parts = [err.message].filter(Boolean);
  if (err.code) parts.push(`code=${err.code}`);
  if (err.hint) parts.push(`hint=${err.hint}`);
  return parts.join(" | ") || "(no message)";
}

async function main() {
  // Use limit(1) (not head:true): PostgREST omits code/hint on PGRST106 when head:true.
  const { error: e0 } = await admin.schema("core").from("documents").select("id").limit(1);
  if (e0) fail(`core.documents not readable: ${formatSupabaseError(e0)}`);
  const { count: c0 } = await admin
    .schema("core")
    .from("documents")
    .select("*", { count: "exact", head: true });

  const { error: e1 } = await admin.schema("core").from("document_secondary_links").select("id").limit(1);
  if (e1) fail(`core.document_secondary_links not readable: ${formatSupabaseError(e1)}`);
  const { count: c1 } = await admin
    .schema("core")
    .from("document_secondary_links")
    .select("*", { count: "exact", head: true });

  const { error: e2 } = await admin.schema("core").from("document_validated_facts").select("id").limit(1);
  if (e2) fail(`core.document_validated_facts not readable: ${formatSupabaseError(e2)}`);
  const { count: c2 } = await admin
    .schema("core")
    .from("document_validated_facts")
    .select("*", { count: "exact", head: true });

  const { data: pr, error: e3 } = await admin
    .from("permissions")
    .select("key")
    .in("key", ["documents.platform.read", "documents.platform.manage"]);
  if (e3) fail(`permissions read failed: ${e3.message}`);
  const keys = new Set((pr ?? []).map((r) => r.key));
  if (!keys.has("documents.platform.read")) fail("missing permission documents.platform.read");
  if (!keys.has("documents.platform.manage")) fail("missing permission documents.platform.manage");

  const smokeTenant = process.env.SMOKE_TENANT_ID?.trim();
  let row;
  if (smokeTenant) {
    const { data: ts, error: e4 } = await admin
      .from("tenant_settings")
      .select(
        "tenant_id, documents_module_enabled, documents_hub_sidebar_enabled, documents_ingress_manual_upload_enabled, documents_mode, documents_storage_mode, documents_ocr_config_enabled"
      )
      .eq("tenant_id", smokeTenant)
      .maybeSingle();
    if (e4) fail(`tenant_settings read failed: ${e4.message}`);
    if (!ts) fail(`no tenant_settings row for SMOKE_TENANT_ID=${smokeTenant}`);
    row = ts;
  } else {
    const { data: ts, error: e4 } = await admin
      .from("tenant_settings")
      .select(
        "tenant_id, documents_module_enabled, documents_hub_sidebar_enabled, documents_ingress_manual_upload_enabled, documents_mode, documents_storage_mode, documents_ocr_config_enabled"
      )
      .limit(1);
    if (e4) fail(`tenant_settings read failed: ${e4.message}`);
    if (!ts?.length) fail("no tenant_settings row");
    row = ts[0];
  }

  console.log("[documents-ci-verify] OK — core tables readable, permissions present, tenant_settings row present.");
  console.log(
    `[documents-ci-verify] Counts (head): documents=${c0 ?? "?"}, secondary_links=${c1 ?? "?"}, validated_facts=${c2 ?? "?"}`
  );
  console.log(
    `[documents-ci-verify] tenant_settings sample: tenant_id=${row.tenant_id} module=${row.documents_module_enabled} hub_sidebar=${row.documents_hub_sidebar_enabled} mode=${row.documents_mode} storage=${row.documents_storage_mode} ocr_flag=${row.documents_ocr_config_enabled}`
  );
}

main().catch((err) => {
  console.error("[documents-ci-verify] UNEXPECTED", err);
  process.exit(1);
});
