/**
 * Zuordnung Vorgang → Fallordner und der Spiegel nach oCIS.
 *
 * Mapping-Zeilen schreibt der Service-Role-Client (wie `tenant_spaces`).
 * oCIS-Inhalt laeuft mit dem User-Token. Ein Fehlschlag beim Spiegel aendert
 * die ERP-Antwort nicht.
 */
import "server-only";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";

import {
  ensureTenantSpace,
  requireFilesAccess,
  withUserToken,
  type FilesAccess,
} from "./access.server";
import {
  buildFolderKey,
  caseFolderPath,
  parseEntityKind,
  relativizeCaseEntries,
  resolvePrimaryEntity,
  type FilesCase,
  type FilesEntityKind,
} from "./cases-space";
import { OcisRequestError } from "./ocis-graph";
import { joinRelativePath, normalizeRelativePath } from "./ocis-paths";
import { createFolder, listFolder, putFile, type FilesEntry } from "./ocis-webdav";
import { FilesAccessError } from "./space-guard";

const FINANCE_TABLE: Record<
  FilesEntityKind,
  { table: string; number: string; title: string }
> = {
  offer: { table: "offers", number: "offer_number", title: "subject" },
  order: { table: "orders", number: "order_number", title: "subject" },
  invoice: { table: "invoices", number: "invoice_number", title: "subject" },
  expense_receipt: { table: "expense_receipts", number: "expense_number", title: "title" },
};

const CASE_DOCUMENT_TYPES = new Set<string>([
  "offer",
  "order",
  "invoice",
  "expense_receipt",
]);

type EntityFolderRow = {
  entity_kind: FilesEntityKind;
  entity_id: string;
  drive_id: string;
  path: string;
};

type FinanceRecord = {
  id: string;
  number: string;
  title: string;
  orderId: string | null;
};

export async function hasFinanceRead(access: FilesAccess): Promise<boolean> {
  const supabase = await createClient();
  return hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]);
}

export async function hasFinanceWrite(access: FilesAccess): Promise<boolean> {
  const supabase = await createClient();
  return hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
}

export async function assertCanReadCase(access: FilesAccess): Promise<void> {
  if (!(await hasFinanceRead(access))) throw new FilesAccessError("not_found");
}

export async function assertCanWriteCase(access: FilesAccess): Promise<void> {
  if (!access.canWrite) throw new FilesAccessError("forbidden");
  if (!(await hasFinanceWrite(access))) throw new FilesAccessError("not_found");
}

function textField(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value.trim() : "";
}

async function loadFinanceRecord(
  kind: FilesEntityKind,
  entityId: string,
): Promise<FinanceRecord | null> {
  const supabase = await createClient();
  const meta = FINANCE_TABLE[kind];
  const { data, error } = await supabase
    .schema("finance")
    .from(meta.table)
    .select("*")
    .eq("id", entityId)
    .maybeSingle();
  if (error || data === null) return null;
  const row = data as Record<string, unknown>;
  const number = textField(row, meta.number) || entityId.slice(0, 8);
  const title = textField(row, meta.title) || number;
  const orderRaw = row.order_id;
  const orderId = typeof orderRaw === "string" && orderRaw !== "" ? orderRaw : null;
  return { id: String(row.id ?? entityId), number, title, orderId };
}

async function loadFinanceRecords(
  kind: FilesEntityKind,
  ids: string[],
): Promise<Map<string, FinanceRecord>> {
  const out = new Map<string, FinanceRecord>();
  if (ids.length === 0) return out;
  const supabase = await createClient();
  const meta = FINANCE_TABLE[kind];
  const { data, error } = await supabase
    .schema("finance")
    .from(meta.table)
    .select("*")
    .in("id", ids);
  if (error || data === null) return out;
  for (const raw of data as Record<string, unknown>[]) {
    const id = String(raw.id ?? "");
    if (id === "") continue;
    const number = textField(raw, meta.number) || id.slice(0, 8);
    const title = textField(raw, meta.title) || number;
    const orderRaw = raw.order_id;
    out.set(id, {
      id,
      number,
      title,
      orderId: typeof orderRaw === "string" && orderRaw !== "" ? orderRaw : null,
    });
  }
  return out;
}

async function readMapping(
  tenantId: string,
  kind: FilesEntityKind,
  entityId: string,
): Promise<EntityFolderRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("files")
    .from("entity_folders")
    .select("entity_kind, entity_id, drive_id, path")
    .eq("tenant_id", tenantId)
    .eq("entity_kind", kind)
    .eq("entity_id", entityId)
    .maybeSingle();
  if (error || data === null) return null;
  return data as EntityFolderRow;
}

async function pathTaken(
  tenantId: string,
  path: string,
): Promise<boolean> {
  const service = await createServiceRoleClient();
  const { data } = await service
    .schema("files")
    .from("entity_folders")
    .select("entity_id")
    .eq("tenant_id", tenantId)
    .eq("path", path)
    .maybeSingle();
  return data !== null;
}

async function insertMapping(row: {
  tenantId: string;
  kind: FilesEntityKind;
  entityId: string;
  driveId: string;
  path: string;
}): Promise<EntityFolderRow> {
  const service = await createServiceRoleClient();
  const { error } = await service.schema("files").from("entity_folders").insert({
    tenant_id: row.tenantId,
    entity_kind: row.kind,
    entity_id: row.entityId,
    drive_id: row.driveId,
    path: row.path,
  });
  if (error) throw new FilesAccessError("ocis_unavailable");
  return {
    entity_kind: row.kind,
    entity_id: row.entityId,
    drive_id: row.driveId,
    path: row.path,
  };
}

async function ensureFolder(
  ctx: { base: string; token: string },
  driveId: string,
  path: string,
): Promise<void> {
  try {
    await createFolder(ctx.base, ctx.token, driveId, path);
  } catch (error) {
    if (error instanceof OcisRequestError && error.code === "conflict") return;
    throw error;
  }
}

async function ensureFolderTree(
  access: FilesAccess,
  driveId: string,
  path: string,
): Promise<void> {
  const segments = path.split("/").filter((part) => part !== "");
  await withUserToken(access, async (ctx) => {
    let current = "";
    for (const segment of segments) {
      current = current === "" ? segment : `${current}/${segment}`;
      await ensureFolder(ctx, driveId, current);
    }
  });
}

export async function resolveVisibleCase(
  access: FilesAccess,
  kind: FilesEntityKind,
  entityId: string,
): Promise<FinanceRecord> {
  await assertCanReadCase(access);
  const record = await loadFinanceRecord(kind, entityId);
  if (record === null) throw new FilesAccessError("not_found");
  return record;
}

export async function ensureEntityFolder(
  access: FilesAccess,
  kind: FilesEntityKind,
  entityId: string,
): Promise<{ mapping: EntityFolderRow; record: FinanceRecord }> {
  const record = await resolveVisibleCase(access, kind, entityId);
  const existing = await readMapping(access.tenantId, kind, entityId);
  if (existing !== null) {
    await ensureFolderTree(access, existing.drive_id, existing.path);
    return { mapping: existing, record };
  }

  const companyId = await ensureTenantSpace(access);

  let key = buildFolderKey(record.number, entityId, false);
  let path = caseFolderPath(kind, key);
  if (await pathTaken(access.tenantId, path)) {
    key = buildFolderKey(record.number, entityId, true);
    path = caseFolderPath(kind, key);
  }

  const mapping = await insertMapping({
    tenantId: access.tenantId,
    kind,
    entityId,
    driveId: companyId,
    path,
  });
  await ensureFolderTree(access, mapping.drive_id, mapping.path);
  return { mapping, record };
}

export function caseAbsolutePath(folderPath: string, relative: string): string {
  const rel = normalizeRelativePath(relative);
  return rel === "" ? folderPath : joinRelativePath(folderPath, rel);
}

export async function listCaseEntries(
  access: FilesAccess,
  kind: FilesEntityKind,
  entityId: string,
  relativePath: string,
): Promise<{ entries: FilesEntry[]; case: FilesCase }> {
  const { mapping, record } = await ensureEntityFolder(access, kind, entityId);
  const folder = caseAbsolutePath(mapping.path, relativePath);
  const entries = await withUserToken(access, (ctx) =>
    listFolder(ctx.base, ctx.token, mapping.drive_id, folder),
  );
  return {
    entries: relativizeCaseEntries(folder, entries),
    case: {
      kind,
      entityId,
      number: record.number,
      title: record.title,
    },
  };
}

export async function withCaseDrive<T>(
  access: FilesAccess,
  kind: FilesEntityKind,
  entityId: string,
  fn: (ctx: { base: string; token: string; driveId: string; folderPath: string }) => Promise<T>,
): Promise<T> {
  const { mapping } = await ensureEntityFolder(access, kind, entityId);
  return withUserToken(access, (ctx) =>
    fn({
      base: ctx.base,
      token: ctx.token,
      driveId: mapping.drive_id,
      folderPath: mapping.path,
    }),
  );
}

export async function listVisibleCases(access: FilesAccess): Promise<FilesCase[]> {
  if (!(await hasFinanceRead(access))) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("files")
    .from("entity_folders")
    .select("entity_kind, entity_id")
    .eq("tenant_id", access.tenantId)
    .order("created_at", { ascending: false });
  if (error || data === null) return [];

  const byKind = new Map<FilesEntityKind, string[]>();
  for (const row of data as Array<{ entity_kind: string; entity_id: string }>) {
    const kind = parseEntityKind(row.entity_kind);
    if (kind === null) continue;
    const list = byKind.get(kind) ?? [];
    list.push(row.entity_id);
    byKind.set(kind, list);
  }

  const cases: FilesCase[] = [];
  for (const kind of byKind.keys()) {
    const records = await loadFinanceRecords(kind, byKind.get(kind) ?? []);
    for (const entityId of byKind.get(kind) ?? []) {
      const record = records.get(entityId);
      if (record === undefined) continue;
      cases.push({
        kind,
        entityId,
        number: record.number,
        title: record.title,
      });
    }
  }
  return cases;
}

export async function resolvePrimaryForDocument(
  documentType: string,
  documentId: string,
): Promise<{ kind: FilesEntityKind; entityId: string } | null> {
  const kind = parseEntityKind(documentType);
  if (kind === null) return null;
  const record = await loadFinanceRecord(kind, documentId);
  if (record === null) return null;
  return resolvePrimaryEntity(kind, documentId, { orderId: record.orderId });
}

/**
 * Legt die Datei nach erfolgreichem ERP-Anhang in den Fallordner.
 *
 * Fehler werden geschluckt: der Beleg im ERP bleibt stehen.
 */
export async function mirrorAttachmentToCase(input: {
  documentType: string;
  documentId: string;
  fileName: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<boolean> {
  if (!CASE_DOCUMENT_TYPES.has(input.documentType)) return false;
  try {
    const access = await requireFilesAccess();
    const primary = await resolvePrimaryForDocument(input.documentType, input.documentId);
    if (primary === null) return false;
    const { mapping } = await ensureEntityFolder(access, primary.kind, primary.entityId);
    const path = joinRelativePath(mapping.path, input.fileName);
    await withUserToken(access, (ctx) =>
      putFile(
        ctx.base,
        ctx.token,
        mapping.drive_id,
        path,
        input.bytes,
        input.contentType,
      ),
    );
    return true;
  } catch (error) {
    console.warn(
      "[files] Spiegel in den Vorgangsordner fehlgeschlagen",
      error instanceof Error ? error.name : typeof error,
    );
    return false;
  }
}

export function isCaseDocumentType(documentType: string): boolean {
  return CASE_DOCUMENT_TYPES.has(documentType);
}
