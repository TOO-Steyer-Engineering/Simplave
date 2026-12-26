"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import {
  createVendorPaymentRun as createRun,
  addItemToVendorPaymentRun as addItem,
  closeVendorPaymentRunManually,
  reopenVendorPaymentRun,
  finalizeVendorPaymentRun,
  reopenVendorPaymentRunFinalization,
  VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS,
  VENDOR_PAYMENT_RUN_FINALIZATION_ERROR_KEYS,
  removeItemFromVendorPaymentRun as removeItem,
  validateVendorPaymentRun as validateRun,
  markVendorPaymentRunExported as markExported,
  cancelVendorPaymentRun as cancelRun,
  submitVendorPaymentRun as submitRun,
  markVendorPaymentRunItemExecuted as markItemExecuted,
  markVendorPaymentRunItemFailed as markItemFailed,
  markVendorPaymentRunExecuted as markRunExecuted,
  reverseVendorPaymentRun as reverseRun,
} from "@/lib/company/vendor-payment-run-service";
import {
  generateExportArtifact,
  approveExport,
  rejectExport,
} from "@/lib/company/vendor-payment-run-export";
import { markVendorPaymentRunSubmittedManually } from "@/lib/company/vendor-payment-run-service";
import { createReconciliationEvent } from "@/lib/company/vendor-payment-run-reconciliation";
import { VPBR_REASON_CODES } from "@/lib/company/vendor-payment-run-reconciliation-types";
import {
  previewVendorPaymentRunBankFeedbackImport,
  importVendorPaymentRunBankFeedback,
} from "@/lib/company/vendor-payment-run-bank-feedback-import";
import type { VendorPaymentItemSourceType, ExportArtifactType } from "@/lib/company/vendor-payment-run-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  if (!profile?.tenant_id) redirect("/dashboard?error=no_tenant");
  return profile.tenant_id;
}

export async function createVendorPaymentRunAction(formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const bankAccountId = formData.get("bank_account_id") as string;
  const exportProfileCode = (formData.get("export_profile_code") as string) || null;
  const currencyCode = (formData.get("currency_code") as string) || "EUR";
  const executionDate = (formData.get("execution_date") as string) || null;
  const notes = (formData.get("notes") as string) || null;

  if (!bankAccountId?.trim()) {
    redirect(`${Routes.finance.vendorPaymentRuns}/new?error=missing_bank_account`);
  }

  const result = await createRun(supabase, tenantId, {
    bankAccountId: bankAccountId.trim(),
    exportProfileCode: exportProfileCode?.trim() || null,
    currencyCode,
    executionDate: executionDate?.trim() || null,
    createdBy: user?.id ?? null,
    notes: notes?.trim() || null,
  });

  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRuns}/new?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(Routes.finance.vendorPaymentRun(result.run.id));
}

export async function addItemToVendorPaymentRunAction(
  runId: string,
  formData: FormData
) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);

  const payeeVendorId = formData.get("payee_vendor_id") as string;
  const amountStr = formData.get("amount_gross") as string;
  const currencyCode = (formData.get("currency_code") as string) || null;
  const paymentReference = (formData.get("payment_reference") as string) || null;
  const remittanceText = (formData.get("remittance_text") as string) || null;
  const sourceType = (formData.get("source_type") as VendorPaymentItemSourceType) || "manual";
  const sourceId = (formData.get("source_id") as string) || null;

  if (!payeeVendorId?.trim() || !amountStr) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=missing_fields`);
  }
  const amountGross = parseFloat(amountStr);
  if (isNaN(amountGross) || amountGross <= 0) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=invalid_amount`);
  }

  const result = await addItem(supabase, tenantId, runId, {
    payeeVendorId: payeeVendorId.trim(),
    amountGross,
    currencyCode: currencyCode?.trim() || undefined,
    paymentReference: paymentReference?.trim() || null,
    remittanceText: remittanceText?.trim() || null,
    sourceType,
    sourceId: sourceId?.trim() || null,
  });

  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(Routes.finance.vendorPaymentRun(runId));
}

export async function removeItemFromVendorPaymentRunAction(
  runId: string,
  itemId: string
) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);

  const result = await removeItem(supabase, tenantId, runId, itemId);
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(Routes.finance.vendorPaymentRun(runId));
}

export async function validateVendorPaymentRunAction(runId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);

  const result = await validateRun(supabase, tenantId, runId);
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=validated`);
}

export async function markVendorPaymentRunExportedAction(runId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);

  const result = await markExported(supabase, tenantId, runId);
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=exported`);
}

export async function generateVendorPaymentRunExportAction(runId: string, artifactType: ExportArtifactType) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();

  const result = await generateExportArtifact(
    supabase,
    tenantId,
    runId,
    artifactType,
    user?.id ?? null
  );
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=export_generated`);
}

/** VPSR-03 / VPGH-04: Approve SEPA export – Governance-geprüft, Dual-Approval. */
export async function approveVendorPaymentRunExportAction(runId: string, exportId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.id) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=forbidden`);
  const { resolveActorRoleCodes } = await import("@/lib/company/vendor-payment-governance-service");
  const roleCodes = await resolveActorRoleCodes(supabase);
  const result = await approveExport(supabase, tenantId, exportId, {
    actorUserId: user.id,
    actorRoleCodes: roleCodes,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=export_approved`);
}

/** VPSR-03: Reject SEPA export. */
export async function rejectVendorPaymentRunExportAction(runId: string, exportId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const result = await rejectExport(supabase, tenantId, exportId);
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=export_rejected`);
}

/** VPSR-04: Mark run as submitted manually (no real Bank API). */
export async function markVendorPaymentRunSubmittedManuallyAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const submissionReference = formData.get("submission_reference") as string;
  const submittedNote = (formData.get("submitted_note") as string) || null;
  if (!submissionReference?.trim()) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=submissionReferenceRequired`);
  const result = await markVendorPaymentRunSubmittedManually(supabase, tenantId, runId, {
    submissionReference: submissionReference.trim(),
    submittedNote: submittedNote?.trim() || null,
    submittedBy: user?.id ?? null,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=submitted_manually`);
}

export async function cancelVendorPaymentRunAction(runId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);

  const result = await cancelRun(supabase, tenantId, runId);
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=cancelled`);
}

/** VPEL-03: Submit run for execution tracking. */
export async function submitVendorPaymentRunAction(runId: string, formData?: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const executionReference = formData?.get("execution_reference") as string | undefined;
  const executionNote = formData?.get("execution_note") as string | undefined;
  const result = await submitRun(supabase, tenantId, runId, {
    executionReference: executionReference?.trim() || null,
    executionNote: executionNote?.trim() || null,
    submittedBy: user?.id ?? null,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=submitted`);
}

/** VPEL-03: Mark item as executed. */
export async function markVendorPaymentRunItemExecutedAction(runId: string, itemId: string, formData?: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const executionReference = formData?.get("execution_reference") as string | undefined;
  const result = await markItemExecuted(supabase, tenantId, runId, itemId, {
    executionReference: executionReference?.trim() || null,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(Routes.finance.vendorPaymentRun(runId));
}

/** VPEL-03: Mark item as failed. */
export async function markVendorPaymentRunItemFailedAction(runId: string, itemId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const failureReason = formData.get("failure_reason") as string;
  if (!failureReason?.trim()) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=failureReasonRequired`);
  const result = await markItemFailed(supabase, tenantId, runId, itemId, { failureReason: failureReason.trim() });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(Routes.finance.vendorPaymentRun(runId));
}

/** VPEL-03: Mark run as executed (all items executed). */
export async function markVendorPaymentRunExecutedAction(runId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const result = await markRunExecuted(supabase, tenantId, runId);
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=run_executed`);
}

/** VPEL-03: Reverse run. */
export async function reverseVendorPaymentRunAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const reversalReason = formData.get("reversal_reason") as string;
  if (!reversalReason?.trim()) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=reversalReasonRequired`);
  const result = await reverseRun(supabase, tenantId, runId, { reversalReason: reversalReason.trim() });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=reversed`);
}


/** VPBR-04: Add generic reconciliation event. */
export async function addVendorPaymentRunReconciliationEventAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const sourceType = formData.get("source_type") as string;
  const eventType = formData.get("event_type") as string;
  const runItemId = (formData.get("run_item_id") as string)?.trim() || null;
  const note = (formData.get("note") as string)?.trim() || null;
  const externalReference = (formData.get("external_reference") as string)?.trim() || null;
  const bankReference = (formData.get("bank_reference") as string)?.trim() || null;
  const valueDate = (formData.get("value_date") as string)?.trim() || null;
  const bookingDate = (formData.get("booking_date") as string)?.trim() || null;
  const amountStr = formData.get("amount") as string;
  const amount = amountStr ? parseFloat(amountStr) : null;
  const currencyCode = (formData.get("currency_code") as string)?.trim() || null;

  if (!sourceType || !eventType) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(VPBR_REASON_CODES.invalidReconciliationEventType)}`);
  }
  const result = await createReconciliationEvent(supabase, tenantId, {
    runId,
    runItemId,
    sourceType: sourceType as "manual" | "bank_file_import" | "internal_correction",
    eventType: eventType as "submitted_confirmation" | "booking_confirmed" | "booking_failed" | "booking_rejected" | "booking_returned" | "reconciliation_note",
    externalReference,
    bankReference,
    valueDate: valueDate || null,
    bookingDate: bookingDate || null,
    amount: amount != null && !isNaN(amount) ? amount : null,
    currencyCode,
    note,
    createdBy: user?.id ?? null,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=reconciliation_event_added`);
}

/** VPBR-04: Add item outcome (booking_confirmed|failed|rejected|returned). */
export async function addVendorPaymentRunItemOutcomeAction(runId: string, itemId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const eventType = formData.get("event_type") as string;
  const note = (formData.get("note") as string)?.trim() || null;
  const bankReference = (formData.get("bank_reference") as string)?.trim() || null;
  const valueDate = (formData.get("value_date") as string)?.trim() || null;
  const bookingDate = (formData.get("booking_date") as string)?.trim() || null;

  const validTypes = ["booking_confirmed", "booking_failed", "booking_rejected", "booking_returned"];
  if (!validTypes.includes(eventType)) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(VPBR_REASON_CODES.invalidReconciliationEventType)}`);
  }
  const result = await createReconciliationEvent(supabase, tenantId, {
    runId,
    runItemId: itemId,
    sourceType: "manual",
    eventType: eventType as "booking_confirmed" | "booking_failed" | "booking_rejected" | "booking_returned",
    bankReference,
    valueDate: valueDate || null,
    bookingDate: bookingDate || null,
    note,
    createdBy: user?.id ?? null,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=item_outcome_added`);
}

/** VPBI-05: Preview Bank-Feedback-JSON (kein DB-Schreibzugriff). */
export async function previewVendorPaymentRunBankFeedbackImportAction(
  runId: string,
  jsonString: string
): Promise<{ ok: boolean; preview: Awaited<ReturnType<typeof previewVendorPaymentRunBankFeedbackImport>> }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const preview = await previewVendorPaymentRunBankFeedbackImport(
    supabase,
    tenantId,
    jsonString
  );
  if (preview.payload && preview.payload.run_id !== runId) {
    return {
      ok: false,
      preview: {
        ...preview,
        ok: false,
        globalErrors: [
          ...preview.globalErrors,
          { eventIndex: -1, code: "RUN_ID_MISMATCH", message: "run_id im JSON stimmt nicht mit Run überein" },
        ],
      },
    };
  }
  return { ok: preview.ok, preview };
}

/** VPBI-05: Import Bank-Feedback-JSON (nur bei gültiger Preview). */
export async function importVendorPaymentRunBankFeedbackAction(runId: string, jsonString: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const parseResult = await (async () => {
    const { parseVendorPaymentRunBankFeedbackImportPayload } = await import(
      "@/lib/company/vendor-payment-run-bank-feedback-import-types"
    );
    return parseVendorPaymentRunBankFeedbackImportPayload(jsonString);
  })();
  if (!parseResult.ok || !parseResult.payload) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=INVALID_JSON`);
  }
  if (parseResult.payload.run_id !== runId) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=RUN_ID_MISMATCH`);
  }
  const result = await importVendorPaymentRunBankFeedback(
    supabase,
    tenantId,
    jsonString,
    user?.id ?? null
  );
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=bank_feedback_imported&count=${result.importedCount}`);
}

/** VPCR-03: Close run manually. */
export async function closeVendorPaymentRunManuallyAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const resolutionNote = formData.get("resolution_note") as string;
  if (!resolutionNote?.trim()) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS.resolutionNoteRequired)}`);
  }
  const result = await closeVendorPaymentRunManually(supabase, tenantId, runId, {
    resolutionNote: resolutionNote.trim(),
    closedBy: user?.id ?? null,
  });
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=manual_closed`);
}

/** VPFO-03: Finalize run. */
export async function finalizeVendorPaymentRunAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const finalizationNote = (formData.get("finalization_note") as string)?.trim() || null;

  const result = await finalizeVendorPaymentRun(supabase, tenantId, runId, {
    finalizationNote,
    finalizedBy: user?.id ?? null,
  });
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=finalized`);
}

/** VPFO-03: Reopen finalized run. Note required. */
export async function reopenVendorPaymentRunFinalizationAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const reopenNote = formData.get("reopen_note") as string;
  if (!reopenNote?.trim()) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(VENDOR_PAYMENT_RUN_FINALIZATION_ERROR_KEYS.vendorPaymentRunFinalizationReopenNotAllowed)}`);
  }
  const result = await reopenVendorPaymentRunFinalization(supabase, tenantId, runId, {
    reopenNote: reopenNote.trim(),
    reopenedBy: user?.id ?? null,
  });
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=finalization_reopened`);
}

/** VPCR-03: Reopen manually closed run. */
export async function reopenVendorPaymentRunAction(runId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const result = await reopenVendorPaymentRun(supabase, tenantId, runId);
  if (!result.ok) {
    redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  }
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=reopened`);
}

/** VPBR-04: Add submission confirmation (run-level, no run_item_id). */
export async function addVendorPaymentRunSubmissionConfirmationAction(runId: string, formData: FormData) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  const tenantId = await getTenantId(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const note = (formData.get("note") as string)?.trim() || null;
  const externalReference = (formData.get("external_reference") as string)?.trim() || null;
  const bankReference = (formData.get("bank_reference") as string)?.trim() || null;

  const result = await createReconciliationEvent(supabase, tenantId, {
    runId,
    sourceType: "manual",
    eventType: "submitted_confirmation",
    externalReference,
    bankReference,
    note,
    createdBy: user?.id ?? null,
  });
  if (!result.ok) redirect(`${Routes.finance.vendorPaymentRun(runId)}?error=${encodeURIComponent(result.error)}`);
  revalidatePath(Routes.finance.vendorPaymentRun(runId));
  revalidatePath(Routes.finance.vendorPaymentRuns);
  redirect(`${Routes.finance.vendorPaymentRun(runId)}?ok=submission_confirmation_added`);
}
