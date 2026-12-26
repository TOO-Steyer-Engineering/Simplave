"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { resolveFinanceDocumentNumber } from "@/lib/sequences/finance-document-sequence";
import {
  buildAttachmentStorageTarget,
  persistDocumentAttachmentRow,
  uploadDocumentAttachmentObject,
} from "@/lib/documents/attachment-storage-actions";
import { parseAttachmentStorageRef } from "@/lib/documents/attachment-storage";
import { LocalLlmError } from "@/lib/ai/local-llm-client";
import { getAiRuntimeConfig } from "@/lib/ai/ai-config";
import { classifyReceiptImageScene } from "@/lib/finance/receipt-scan/scene-classify.server";
import {
  extractReceipt,
  ReceiptScanExtractionError,
} from "@/lib/finance/receipt-scan/extract.server";
import { extractReceiptOcr } from "@/lib/finance/receipt-scan/ocr-extract.server";
import { ReceiptScanBinaryError } from "@/lib/finance/receipt-scan/receipt-scan-binary";
import {
  parseReceiptScanMethod,
  resolveReceiptScanRetryMethod,
} from "@/lib/finance/receipt-scan/receipt-scan-method";
import type { ReceiptSceneKind } from "@/lib/finance/receipt-scan/scene-hint";
import { createEmptyExtractedReceipt } from "@/lib/finance/receipt-scan/parse";
import { buildScanMatches, hydrateScanAssignmentLabels } from "@/lib/finance/receipt-scan/match.server";
import { buildQuestions, resolveScan } from "@/lib/finance/receipt-scan/questions";
import type {
  ExtractedReceipt,
  ReceiptExtractionMethod,
  ReceiptScanStatus,
  ScanAnswers,
  ScanField,
  ScanMatches,
  ScanQuestion,
  ScanResolved,
} from "@/lib/finance/receipt-scan/types";
import {
  mapReceiptScanRows,
  parseQuestionsPayload,
  RECEIPT_SCAN_LIST_SELECT,
  type ReceiptScanListItem,
} from "@/lib/finance/receipt-scan/scan-list.server";
import { notifyReceiptScanReady } from "@/lib/notifications/notify-receipt-scan";
import type { ReceiptScanNotifyStatus } from "@/lib/notifications/receipt-scan-notify";

const SCAN_PATH = "/dashboard/finance/belegscan";
const EXPENSE_RECEIPTS_PATH = "/dashboard/finance/finance-core-expense-receipts";

function revalidateReceiptScanPaths() {
  revalidatePath(SCAN_PATH);
  revalidatePath(EXPENSE_RECEIPTS_PATH);
}
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_SIZE = 15 * 1024 * 1024;

type QuestionsPayload = { list: ScanQuestion[]; matches: ScanMatches };

type Ctx = { supabase: Awaited<ReturnType<typeof createClient>>; userId: string; tenantId: string };

async function requireFinanceContext(): Promise<Ctx | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "unauthenticated" };
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();
  if (!profile?.tenant_id) return { error: "no_tenant" };
  return { supabase, userId: user.id, tenantId: profile.tenant_id };
}

function validateReceiptScanFile(file: File | null): string | null {
  if (!file || file.size === 0) return "no_file";
  if (!ALLOWED_TYPES.has(file.type)) return "invalid_type";
  if (file.size > MAX_SIZE) return "file_too_large";
  return null;
}

async function persistScanUpload(
  ctx: Ctx,
  scanId: string,
  file: File,
): Promise<{ ok: true } | { ok: false; error: "storage_failed" }> {
  const target = buildAttachmentStorageTarget(ctx.tenantId, "receipt_scan", scanId, file.name);
  const uploadResult = await uploadDocumentAttachmentObject(target.bucket, target.objectPath, file);
  if (!uploadResult.success) return { ok: false, error: "storage_failed" };

  const fileRow = await persistDocumentAttachmentRow(
    ctx.tenantId,
    `${target.bucket}/${target.objectPath}`,
    file.name,
    file.type,
    file.size,
    ctx.userId,
  );
  if (!fileRow.id) return { ok: false, error: "storage_failed" };
  await ctx.supabase
    .schema("finance")
    .from("receipt_scans")
    .update({
      file_id: fileRow.id,
      file_name: file.name,
      mime_type: file.type,
    })
    .eq("id", scanId);
  return { ok: true };
}

function llmErrorCode(err: unknown): string {
  if (err instanceof ReceiptScanBinaryError) return err.code;
  if (err instanceof ReceiptScanExtractionError) return err.code;
  if (err instanceof LocalLlmError) {
    if (err.code === "disabled" || err.code === "not_internal_host") return "ai_disabled";
    if (err.code === "no_vision_model") return "ai_no_vision_model";
    if (err.code === "model_not_found") return "ai_model_not_found";
    return "ai_unreachable";
  }
  return "extraction_failed";
}

/** Manueller Modus: Datei gespeichert, Felder werden vom Benutzer ausgefüllt (ohne KI). */
async function initManualExtraction(ctx: Ctx, scanId: string) {
  const { supabase, tenantId } = ctx;
  const extracted = createEmptyExtractedReceipt();
  const matches = await buildScanMatches(supabase, tenantId, extracted);
  const questions = buildQuestions(extracted, matches, {});
  const payload: QuestionsPayload = { list: questions, matches };
  await supabase
    .schema("finance")
    .from("receipt_scans")
    .update({
      status: "needs_review",
      extracted,
      questions: payload,
      answers: {},
      model: "manual",
      extraction_method: "manual",
      error_message: null,
    })
    .eq("id", scanId);
}

async function loadScanFileBuffer(
  ctx: Ctx,
  fileId: string,
): Promise<Buffer | null> {
  const { data: fileRow } = await ctx.supabase
    .schema("core")
    .from("files")
    .select("storage_path")
    .eq("id", fileId)
    .maybeSingle();
  const ref = parseAttachmentStorageRef(fileRow?.storage_path);
  if (!ref) return null;
  const { data: blob, error: downloadError } = await ctx.supabase.storage
    .from(ref.bucketName)
    .download(ref.objectPath);
  if (downloadError || !blob) return null;
  return Buffer.from(await blob.arrayBuffer());
}

function scheduleReceiptScanJob(ctx: Ctx, scanId: string) {
  const run = () => {
    void executeReceiptScanJob(ctx, scanId).catch(async (error) => {
      console.error("[belegscan] Hintergrundtask fehlgeschlagen:", error);
      await ctx.supabase
        .schema("finance")
        .from("receipt_scans")
        .update({
          status: "failed",
          error_message: `extraction_failed: ${error instanceof Error ? error.message : String(error)}`.slice(
            0,
            500,
          ),
        })
        .eq("id", scanId);
      await notifyReceiptScanReady({
        tenantId: ctx.tenantId,
        scanId,
        createdByUserId: ctx.userId,
        status: "failed",
      });
    });
  };
  try {
    after(run);
  } catch {
    run();
  }
}

/** Extraktion + Matching + Fragen für einen Scan ausführen und persistieren. */
async function executeReceiptScanJob(ctx: Ctx, scanId: string) {
  const { supabase, tenantId } = ctx;
  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, mime_type, file_id, extraction_method, created_by")
    .eq("id", scanId)
    .maybeSingle();
  const createdByUserId = (scan?.created_by as string | null | undefined) ?? ctx.userId;
  if (!scan?.file_id || !scan.mime_type) {
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ status: "failed", error_message: "not_found" })
      .eq("id", scanId);
    await notifyReceiptScanReady({
      tenantId,
      scanId,
      createdByUserId,
      status: "failed",
    });
    return;
  }

  const buffer = await loadScanFileBuffer(ctx, scan.file_id);
  if (!buffer) {
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ status: "failed", error_message: "file_missing" })
      .eq("id", scanId);
    await notifyReceiptScanReady({
      tenantId,
      scanId,
      createdByUserId,
      status: "failed",
    });
    return;
  }

  const method = resolveReceiptScanRetryMethod(scan.extraction_method);
  await supabase
    .schema("finance")
    .from("receipt_scans")
    .update({ status: "extracting", error_message: null })
    .eq("id", scanId);

  try {
    const { extracted, model } =
      method === "ocr"
        ? await extractReceiptOcr(buffer, scan.mime_type)
        : await extractReceipt(buffer, scan.mime_type);
    const matches = await buildScanMatches(supabase, tenantId, extracted);
    const questions = buildQuestions(extracted, matches, {});
    const payload: QuestionsPayload = { list: questions, matches };
    const status: ReceiptScanNotifyStatus = questions.length > 0 ? "needs_review" : "ready";
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({
        status,
        extracted,
        questions: payload,
        answers: {},
        model,
      })
      .eq("id", scanId);
    await notifyReceiptScanReady({
      tenantId,
      scanId,
      createdByUserId,
      status,
    });
  } catch (err) {
    const code = llmErrorCode(err);
    let scenePart = "";
    if (method === "ai" && scan.mime_type.startsWith("image/")) {
      const scene = await classifyReceiptImageScene(buffer, scan.mime_type);
      if (scene && scene !== "receipt") {
        scenePart = `|scene=${scene}`;
      }
    }
    const detail = err instanceof Error ? err.message : String(err);
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({
        status: "failed",
        error_message: `${code}${scenePart}: ${detail}`.slice(0, 500),
      })
      .eq("id", scanId);
    await notifyReceiptScanReady({
      tenantId,
      scanId,
      createdByUserId,
      status: "failed",
    });
  }
}

export async function uploadReceiptScanAction(
  formData: FormData
): Promise<{ ok: true; scanId: string } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const file = formData.get("file") as File | null;
  const fileError = validateReceiptScanFile(file);
  if (fileError) return { ok: false, error: fileError };
  if (!file) return { ok: false, error: "no_file" };

  const { supabase, tenantId, userId } = ctx;
  const method = parseReceiptScanMethod(formData.get("method"));
  if (!method) return { ok: false, error: "unsupported_type" };

  const { data: scan, error: insertError } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .insert({
      tenant_id: tenantId,
      status: "uploaded",
      file_name: file.name,
      mime_type: file.type,
      created_by: userId,
      extraction_method: method,
    })
    .select("id")
    .single();
  if (insertError || !scan) {
    return { ok: false, error: insertError?.message ?? "insert_failed" };
  }

  const stored = await persistScanUpload(ctx, scan.id, file);
  if (!stored.ok) {
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ status: "failed", error_message: "storage_failed" })
      .eq("id", scan.id);
    return { ok: false, error: "storage_failed" };
  }

  if (method === "manual") {
    await initManualExtraction(ctx, scan.id);
  } else {
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ status: "extracting", error_message: null })
      .eq("id", scan.id);
    scheduleReceiptScanJob(ctx, scan.id);
  }

  revalidateReceiptScanPaths();
  return { ok: true, scanId: scan.id };
}

/** Belegscan ohne Datei starten — reine manuelle Erfassung. */
export async function createManualReceiptScanAction(): Promise<
  { ok: true; scanId: string } | { ok: false; error: string }
> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId, userId } = ctx;

  const { data: scan, error: insertError } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .insert({
      tenant_id: tenantId,
      status: "uploaded",
      file_name: "Manuell",
      created_by: userId,
      extraction_method: "manual",
    })
    .select("id")
    .single();
  if (insertError || !scan) {
    return { ok: false, error: insertError?.message ?? "insert_failed" };
  }

  await initManualExtraction(ctx, scan.id);
  revalidateReceiptScanPaths();
  return { ok: true, scanId: scan.id };
}

/** Datei an einen bestehenden Scan hängen (Manuell ohne Datei, oder nachträglich). */
export async function attachReceiptScanFileAction(
  scanId: string,
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const file = formData.get("file") as File | null;
  const fileError = validateReceiptScanFile(file);
  if (fileError) return { ok: false, error: fileError };
  if (!file) return { ok: false, error: "no_file" };

  const { data: row } = await ctx.supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, status, file_id")
    .eq("id", scanId)
    .maybeSingle();
  if (!row) return { ok: false, error: "not_found" };
  if (row.status === "confirmed" || row.status === "discarded") {
    return { ok: false, error: "not_ready" };
  }
  if (row.file_id) return { ok: false, error: "not_ready" };

  const stored = await persistScanUpload(ctx, scanId, file);
  if (!stored.ok) return { ok: false, error: stored.error };
  revalidateReceiptScanPaths();
  return { ok: true };
}

/** Bestehenden Scan (z. B. nach KI-Fehler) auf manuelle Eingabe umstellen — Datei bleibt erhalten. */
export async function switchReceiptScanToManualAction(
  scanId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { data: row } = await ctx.supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, status")
    .eq("id", scanId)
    .maybeSingle();
  if (!row) return { ok: false, error: "not_found" };
  if (row.status === "confirmed" || row.status === "discarded") {
    return { ok: false, error: "not_ready" };
  }
  await initManualExtraction(ctx, scanId);
  revalidateReceiptScanPaths();
  return { ok: true };
}

export type ReceiptScanFieldsInput = {
  vendorName?: string;
  address?: string;
  creditCardLast4?: string;
  documentDate?: string;
  totalGross?: string;
  currencyCode?: string;
  documentNumber?: string;
  category?: string;
};

function manualField<T>(value: T | null): ScanField<T> {
  const empty = value === null || value === "";
  return { value: empty ? null : value, confidence: empty ? 0 : 1 };
}

/** Manuelle Korrektur der erkannten Felder — setzt hohe Konfidenz und löst Scan neu auf. */
export async function updateReceiptScanFieldsAction(
  scanId: string,
  input: ReceiptScanFieldsInput,
): Promise<{ ok: true; status: ReceiptScanStatus } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase } = ctx;

  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, status, extracted, questions, answers")
    .eq("id", scanId)
    .maybeSingle();
  if (!scan) return { ok: false, error: "not_found" };
  if (!["needs_review", "ready", "failed"].includes(scan.status)) {
    return { ok: false, error: "invalid_status" };
  }

  const payload = scan.questions as QuestionsPayload | null;
  const previous = (scan.extracted as ExtractedReceipt | null) ?? createEmptyExtractedReceipt();
  const { parseAmount, parseDateISO } = await import("@/lib/finance/receipt-scan/parse");

  const vendorName =
    input.vendorName !== undefined ? input.vendorName.trim() || null : previous.vendorName.value;
  const address =
    input.address !== undefined ? input.address.trim() || null : previous.vendorStreet.value;
  const creditCardLast4 =
    input.creditCardLast4 !== undefined
      ? input.creditCardLast4.replace(/\D/gu, "").slice(-4) || null
      : previous.creditCardLast4.value;
  const documentDate =
    input.documentDate !== undefined
      ? parseDateISO(input.documentDate) ?? (input.documentDate.trim() || null)
      : previous.documentDate.value;
  const totalGross =
    input.totalGross !== undefined
      ? parseAmount(input.totalGross)
      : previous.totalGross.value;
  const currencyCode =
    input.currencyCode !== undefined
      ? input.currencyCode.trim().toUpperCase() || "EUR"
      : previous.currencyCode.value ?? "EUR";
  const documentNumber =
    input.documentNumber !== undefined
      ? input.documentNumber.trim() || null
      : previous.documentNumber.value;
  const category =
    input.category !== undefined
      ? input.category.trim() || "other"
      : previous.category.value ?? "other";

  const extracted: ExtractedReceipt = {
    ...previous,
    vendorName: manualField(vendorName),
    vendorStreet: manualField(address),
    vendorCity: manualField<string>(null),
    vendorCountry: manualField<string>(null),
    creditCardLast4: manualField(creditCardLast4),
    documentDate: manualField(documentDate),
    totalGross: manualField(totalGross),
    currencyCode: manualField(currencyCode),
    documentNumber: manualField(documentNumber),
    category: manualField(category),
  };

  const matches = payload?.matches ?? (await buildScanMatches(supabase, ctx.tenantId, extracted));
  const answers = (scan.answers as ScanAnswers) ?? {};
  const { resolved, openQuestions } = resolveScan(extracted, matches, answers);
  const status: ReceiptScanStatus = resolved ? "ready" : "needs_review";

  const { error } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .update({
      status,
      extracted,
      resolved,
      error_message: null,
      questions: { list: openQuestions, matches },
    })
    .eq("id", scanId);
  if (error) return { ok: false, error: error.message };

  revalidateReceiptScanPaths();
  return { ok: true, status };
}

export async function getReceiptScanDialogBootstrapAction(): Promise<
  { ok: true; aiEnabled: boolean } | { ok: false; error: string }
> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const aiConfig = await getAiRuntimeConfig();
  return { ok: true, aiEnabled: aiConfig.enabled };
}

/** Bildinhalt bei Fehlschlag klassifizieren (Finger, Selfie, …) für freundliche Hinweise. */
export async function classifyReceiptScanSceneAction(
  scanId: string,
): Promise<{ ok: true; scene: ReceiptSceneKind | null } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase } = ctx;

  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, mime_type, file_id")
    .eq("id", scanId)
    .maybeSingle();
  if (!scan?.file_id || !scan.mime_type?.startsWith("image/")) {
    return { ok: true, scene: null };
  }

  const { data: fileRow } = await supabase
    .schema("core")
    .from("files")
    .select("storage_path")
    .eq("id", scan.file_id)
    .maybeSingle();
  const ref = parseAttachmentStorageRef(fileRow?.storage_path);
  if (!ref) return { ok: true, scene: null };

  const { data: blob, error: downloadError } = await supabase.storage
    .from(ref.bucketName)
    .download(ref.objectPath);
  if (downloadError || !blob) return { ok: true, scene: null };

  const buffer = Buffer.from(await blob.arrayBuffer());
  const scene = await classifyReceiptImageScene(buffer, scan.mime_type);
  return { ok: true, scene };
}

/** Erneuter Extraktionsversuch (z. B. nachdem die lokale KI gestartet wurde). */
export async function retryReceiptScanAction(
  scanId: string,
  method?: ReceiptExtractionMethod,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase } = ctx;

  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, status, file_id, mime_type")
    .eq("id", scanId)
    .maybeSingle();
  if (!scan?.file_id || !scan.mime_type) return { ok: false, error: "not_found" };
  if (!["failed", "extracting", "uploaded"].includes(scan.status)) {
    return { ok: false, error: "not_ready" };
  }

  const nextMethod = method === "ai" || method === "ocr" ? method : undefined;
  if (nextMethod) {
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ extraction_method: nextMethod, status: "extracting", error_message: null })
      .eq("id", scanId);
  } else {
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ status: "extracting", error_message: null })
      .eq("id", scanId);
  }

  scheduleReceiptScanJob(ctx, scanId);
  revalidateReceiptScanPaths();
  return { ok: true };
}

export async function answerReceiptScanAction(
  scanId: string,
  newAnswers: ScanAnswers
): Promise<{ ok: true; status: ReceiptScanStatus } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase } = ctx;

  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, status, extracted, questions, answers")
    .eq("id", scanId)
    .maybeSingle();
  if (!scan) return { ok: false, error: "not_found" };
  if (!["needs_review", "ready"].includes(scan.status)) {
    return { ok: false, error: "invalid_status" };
  }

  const extracted = scan.extracted as ExtractedReceipt | null;
  const rawQuestions = scan.questions;
  if (!extracted || rawQuestions == null) return { ok: false, error: "not_extracted" };

  let payload: QuestionsPayload;
  if (Array.isArray(rawQuestions)) {
    payload = { list: rawQuestions as ScanQuestion[], matches: await buildScanMatches(supabase, ctx.tenantId, extracted) };
  } else {
    const p = rawQuestions as Partial<QuestionsPayload>;
    const list = Array.isArray(p.list) ? p.list : [];
    const matches = p.matches ?? (await buildScanMatches(supabase, ctx.tenantId, extracted));
    payload = { list, matches };
  }

  const answers: ScanAnswers = { ...((scan.answers as ScanAnswers) ?? {}), ...newAnswers };
  const { resolved, openQuestions } = resolveScan(extracted, payload.matches, answers);

  const status: ReceiptScanStatus = resolved ? "ready" : "needs_review";
  const { error } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .update({
      status,
      answers,
      resolved,
      questions: { list: openQuestions, matches: payload.matches },
    })
    .eq("id", scanId);
  if (error) return { ok: false, error: error.message };

  revalidateReceiptScanPaths();
  return { ok: true, status };
}

export async function confirmReceiptScanAction(
  scanId: string
): Promise<{ ok: true; expenseReceiptId: string } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, tenantId, userId } = ctx;

  const { data: scan } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("id, status, resolved, extracted, file_id, file_name")
    .eq("id", scanId)
    .maybeSingle();
  if (!scan) return { ok: false, error: "not_found" };
  if (scan.status !== "ready" || !scan.resolved) return { ok: false, error: "not_ready" };

  const resolved = scan.resolved as ScanResolved;
  const ex = scan.extracted as ExtractedReceipt | null;
  const expenseNumber = await resolveFinanceDocumentNumber(supabase, {
    sequenceType: "expense_receipt",
    explicitFromUser: "",
    idForFallback: randomUUID(),
    fallbackPrefix: "SP",
    siteId: null,
  });

  const noteLines = [
    "Erstellt per Belegscan.",
    resolved.documentNumber ? `Belegnummer laut Dokument: ${resolved.documentNumber}` : null,
    resolved.employeeLabel ? `Personalzuordnung: ${resolved.employeeLabel}` : null,
    resolved.costCenterLabel ? `Kostenstelle: ${resolved.costCenterLabel}` : null,
  ].filter(Boolean);

  if (ex) {
    const address = [ex.vendorStreet.value, ex.vendorCity.value, ex.vendorCountry.value]
      .filter(Boolean)
      .join(", ");
    if (address) noteLines.push(`Adresse: ${address}`);
    if (ex.creditCardLast4.value) noteLines.push(`Karte (letzte 4): ${ex.creditCardLast4.value}`);
  }

  const { data: receipt, error } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .insert({
      tenant_id: tenantId,
      expense_number: expenseNumber,
      title: resolved.vendorName
        ? `${resolved.vendorName} ${resolved.documentDate}`
        : (scan.file_name ?? "Belegscan"),
      amount_minor: Math.round(resolved.totalGross * 100),
      currency_code: resolved.currencyCode,
      expense_date: resolved.documentDate,
      category: resolved.category,
      vendor_name: resolved.vendorName,
      notes_internal: noteLines.join("\n"),
      project_id: resolved.projectId,
      receipt_attachment_id: scan.file_id,
      status: "draft",
      submitted_by: userId,
      created_by: userId,
    })
    .select("id")
    .single();
  if (error || !receipt) {
    return { ok: false, error: error?.message ?? "creation_failed" };
  }

  await supabase
    .schema("finance")
    .from("receipt_scans")
    .update({ status: "confirmed", expense_receipt_id: receipt.id })
    .eq("id", scanId);

  if (scan.file_id) {
    try {
      const { mirrorAttachmentToCase } = await import("@/lib/files/entity-folders.server");
      const { data: fileRow } = await supabase
        .schema("core")
        .from("files")
        .select("storage_path, mime_type, file_name")
        .eq("id", scan.file_id)
        .maybeSingle();
      const storagePath = typeof fileRow?.storage_path === "string" ? fileRow.storage_path : "";
      const slash = storagePath.indexOf("/");
      if (slash > 0) {
        const downloaded = await supabase.storage
          .from(storagePath.slice(0, slash))
          .download(storagePath.slice(slash + 1));
        if (downloaded.data) {
          void mirrorAttachmentToCase({
            documentType: "expense_receipt",
            documentId: receipt.id,
            fileName:
              (typeof scan.file_name === "string" && scan.file_name) ||
              (typeof fileRow?.file_name === "string" ? fileRow.file_name : "beleg"),
            bytes: new Uint8Array(await downloaded.data.arrayBuffer()),
            contentType:
              (typeof fileRow?.mime_type === "string" && fileRow.mime_type) ||
              "application/octet-stream",
          });
        }
      }
    } catch {
      // Spiegel ist Zusatz -- der Beleg bleibt.
    }
  }

  revalidateReceiptScanPaths();
  return { ok: true, expenseReceiptId: receipt.id };
}

export async function discardReceiptScanAction(
  scanId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { error } = await ctx.supabase
    .schema("finance")
    .from("receipt_scans")
    .update({ status: "discarded" })
    .eq("id", scanId);
  if (error) return { ok: false, error: error.message };
  revalidateReceiptScanPaths();
  return { ok: true };
}

export async function getReceiptScanAction(
  scanId: string,
): Promise<{ ok: true; scan: ReceiptScanListItem } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase } = ctx;

  const { data, error } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select(RECEIPT_SCAN_LIST_SELECT)
    .eq("id", scanId)
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "not_found" };

  const [scan] = await mapReceiptScanRows(supabase, [data], { resolvePreviews: true });
  if (!scan.matches && scan.extracted) {
    const matches = await buildScanMatches(supabase, ctx.tenantId, scan.extracted);
    scan.matches = matches;
    const { list } = parseQuestionsPayload(data.questions);
    await supabase
      .schema("finance")
      .from("receipt_scans")
      .update({ questions: { list, matches } })
      .eq("id", scanId);
  }

  const hydrated = await hydrateScanAssignmentLabels(
    supabase,
    scan.resolved,
    scan.matches,
    scan.answers,
  );
  scan.resolved = hydrated.resolved;
  scan.matches = hydrated.matches;

  return { ok: true, scan };
}

export async function listReceiptScansAction(options?: {
  scope?: "mine" | "all";
}): Promise<{ ok: true; scans: ReceiptScanListItem[] } | { ok: false; error: string }> {
  const ctx = await requireFinanceContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  let query = supabase
    .schema("finance")
    .from("receipt_scans")
    .select(RECEIPT_SCAN_LIST_SELECT)
    .neq("status", "discarded")
    .order("created_at", { ascending: false })
    .limit(200);

  if (options?.scope !== "all") {
    query = query.eq("created_by", userId);
  }

  const { data, error } = await query;
  if (error) return { ok: false, error: error.message };

  const scans = await mapReceiptScanRows(supabase, data ?? []);
  return { ok: true, scans };
}
