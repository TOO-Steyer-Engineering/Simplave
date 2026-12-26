"use server";

import { adoptManualNumber, customerSequenceContext } from "@/lib/sequences/manual-number";
import { createClient } from "@/lib/database/server";
import { revalidatePath } from "next/cache";
import { buildCompanySnapshotForConsumer } from "@/lib/company/snapshot";
import {
  locationIdForSnapshotInput,
  resolveLocationIdFromSiteForTenant,
} from "@/lib/company/site-location-resolve";
import {
  requireFinanceWrite,
  requireFinanceManage,
} from "@/lib/permissions/requirePermission";
import { isBankContextEditable, BANK_CONTEXT_FROZEN_ERROR_KEY } from "@/lib/company/bank-context-locking";
import { Routes } from "@/lib/routes";
import { getCompanyBankAccountById } from "@/lib/company/company-banking";
import { nextSequenceNumberOrFallback } from "@/lib/sequences/try-next-sequence";
import { resolveInvoiceLegalEntityAssignment } from "@/lib/company/legal-entity-assignment";
import { offerLinesAreEditable } from "@/lib/finance/finance-line-item-totals";
import { resolveOfferCurrencyCode } from "@/lib/finance/offer-currency";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

/**
 * Macht ein Angebot versandfertig, ohne den Status zu ändern: Gesellschaft, Nummer und
 * Firmen-Schnappschuss stehen danach fest, damit das PDF in der Mail die endgültige Nummer trägt.
 */
export async function prepareOfferForSending(offerId: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const tenantId = await getTenantId(supabase);
  if (!tenantId) throw new Error("TENANT_NOT_SET");

  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, tenant_id, legal_entity_id, bank_account_id, company_snapshot, status, offer_number, site_id, currency_code")
    .eq("id", offerId)
    .single();
  if (!offer) throw new Error("OFFER_NOT_FOUND");
  if (offer.status !== "draft" && offer.status !== "request") {
    throw new Error("INVALID_STATUS_TRANSITION");
  }

  const { count: itemCount } = await supabase
    .schema("finance")
    .from("offer_items")
    .select("id", { count: "exact", head: true })
    .eq("offer_id", offerId)
    .eq("line_type", "item");
  if (!itemCount) {
    throw new Error("financeOffers.sendRequiresItems");
  }

  let legalEntityId = (offer.legal_entity_id as string | null) ?? null;
  if (!legalEntityId) {
    const assignment = await resolveInvoiceLegalEntityAssignment({
      tenantId: offer.tenant_id as string,
    });
    legalEntityId = assignment.legalEntityId;
    if (legalEntityId) {
      await supabase
        .schema("finance")
        .from("offers")
        .update({ legal_entity_id: legalEntityId })
        .eq("id", offerId);
    }
  }

  const existingNo = (offer.offer_number as string | null)?.trim() ?? "";
  if (!existingNo) {
    const siteId = (offer.site_id as string | null) ?? null;
    const assigned = await nextSequenceNumberOrFallback(
      supabase,
      "offer",
      () => `ANG-${new Date().getFullYear()}-${offerId.replace(/-/g, "").slice(0, 8).toUpperCase()}`,
      siteId
    );
    const { error: numErr } = await supabase
      .schema("finance")
      .from("offers")
      .update({ offer_number: assigned })
      .eq("id", offerId);
    if (numErr) throw new Error(numErr.message);
  }

  if (!offer.company_snapshot) {
    const siteResolution = await resolveLocationIdFromSiteForTenant(supabase, {
      tenantId: offer.tenant_id as string,
      siteId: offer.site_id as string | null,
    });
    const snapshot = await buildCompanySnapshotForConsumer({
      tenantId: offer.tenant_id as string,
      consumer: "quote_pdf",
      legalEntityId: legalEntityId ?? undefined,
      locationId: locationIdForSnapshotInput(siteResolution),
      bankAccountId: (offer.bank_account_id as string | null) ?? undefined,
      documentCurrencyCode: offer.currency_code as string,
    });
    await supabase
      .schema("finance")
      .from("offers")
      .update({ company_snapshot: snapshot })
      .eq("id", offerId);
  }
}

export async function setOfferStatusSent(offerId: string) {
  await prepareOfferForSending(offerId);
  const supabase = await createClient();
  await supabase
    .schema("finance")
    .from("offers")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", offerId);

  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${offerId}`);
}

export async function updateOfferValidUntil(offerId: string, validUntil: string | null) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const tenantId = await getTenantId(supabase);
  if (!tenantId) throw new Error("TENANT_NOT_SET");

  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, status")
    .eq("id", offerId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!offer) throw new Error("OFFER_NOT_FOUND");
  if (!offerLinesAreEditable(String(offer.status))) {
    throw new Error("INVALID_STATUS_TRANSITION");
  }

  const next = validUntil?.trim() || null;
  const { error } = await supabase
    .schema("finance")
    .from("offers")
    .update({ valid_until: next })
    .eq("id", offerId);
  if (error) throw new Error(error.message);

  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${offerId}`);
}

/**
 * OBO-03: Explizites Bankkonto auf Angebot setzen/leeren. Nur status=draft/request;
 * bei Änderung company_snapshot verworfen; Konto muss aktiv und tenant-spezifisch sein.
 */
export async function updateOfferBankAccount(input: {
  offer_id: string;
  bank_account_id: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

  const { data: offer, error: loadErr } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, tenant_id, status")
    .eq("id", input.offer_id)
    .single();
  if (loadErr || !offer) return { ok: false, error: "OFFER_NOT_FOUND" };
  if (!isBankContextEditable("quote_pdf", offer.status as string)) {
    return { ok: false, error: BANK_CONTEXT_FROZEN_ERROR_KEY };
  }

  const nextBankId = input.bank_account_id?.trim() || null;
  if (nextBankId) {
    const bank = await getCompanyBankAccountById(supabase, tenantId, nextBankId);
    if (!bank) return { ok: false, error: "company.bank.invalidBankAccount" };
    if (!bank.isActive) return { ok: false, error: "company.bank.inactiveNotAllowed" };
  }

  const patch: Record<string, unknown> = {
    bank_account_id: nextBankId,
    company_snapshot: null,
  };

  const { error: updErr } = await supabase
    .schema("finance")
    .from("offers")
    .update(patch)
    .eq("id", input.offer_id)
    .eq("tenant_id", tenantId);
  if (updErr) return { ok: false, error: updErr.message };

  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${input.offer_id}`);
  return { ok: true };
}

export async function updateOfferCurrency(input: {
  offer_id: string;
  currency_code: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

  const { data: offer, error: loadErr } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, status")
    .eq("id", input.offer_id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (loadErr || !offer) return { ok: false, error: "OFFER_NOT_FOUND" };
  if (!offerLinesAreEditable(String(offer.status))) {
    return { ok: false, error: "INVALID_STATUS_TRANSITION" };
  }

  const currencyCode = resolveOfferCurrencyCode(input.currency_code, "");
  if (currencyCode !== (input.currency_code ?? "").trim().toUpperCase()) {
    return { ok: false, error: "INVALID_CURRENCY" };
  }

  const { error: updErr } = await supabase
    .schema("finance")
    .from("offers")
    .update({ currency_code: currencyCode })
    .eq("id", input.offer_id)
    .eq("tenant_id", tenantId);
  if (updErr) return { ok: false, error: updErr.message };

  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${input.offer_id}`);
  return { ok: true };
}

export async function setOfferStatusAccepted(offerId: string) {
  const supabase = await createClient();
  await requireFinanceManage(supabase);

  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, status")
    .eq("id", offerId)
    .single();
  if (!offer) throw new Error("OFFER_NOT_FOUND");
  if (offer.status !== "sent" && offer.status !== "negotiation") {
    throw new Error("INVALID_STATUS_TRANSITION");
  }

  await supabase
    .schema("finance")
    .from("offers")
    .update({ status: "accepted" })
    .eq("id", offerId);

  const tenantId = await getTenantId(supabase);
  if (tenantId) {
    const { data: wonStage } = await supabase
      .schema("crm")
      .from("pipeline_stages")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("is_won", true)
      .maybeSingle();
    if (wonStage?.id) {
      const { data: opps } = await supabase
        .schema("crm")
        .from("opportunities")
        .select("id, lead_id")
        .eq("offer_id", offerId);
      for (const opp of opps ?? []) {
        await supabase
          .schema("crm")
          .from("opportunities")
          .update({ stage_id: wonStage.id, probability: 100 })
          .eq("id", opp.id);
        if (opp.lead_id) {
          await supabase
            .schema("crm")
            .from("leads")
            .update({ status: "won", stage_id: wonStage.id })
            .eq("id", opp.lead_id);
        }
      }
    }
  }

  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${offerId}`);
  revalidatePath(Routes.crm.pipeline);
  revalidatePath(Routes.finance.sales);
}

export async function setOfferStatusRejected(offerId: string) {
  const supabase = await createClient();
  await requireFinanceManage(supabase);

  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, status")
    .eq("id", offerId)
    .single();
  if (!offer) throw new Error("OFFER_NOT_FOUND");
  if (offer.status !== "sent" && offer.status !== "negotiation") {
    throw new Error("INVALID_STATUS_TRANSITION");
  }

  await supabase
    .schema("finance")
    .from("offers")
    .update({ status: "rejected" })
    .eq("id", offerId);

  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${offerId}`);
}

export type UpdateOfferNumberResult = { ok: true } | { ok: false; error: string };

/**
 * Angebotsnummer im Entwurf ändern (Umstieg auf Simplave: eigene, fortlaufende Nummern
 * weiterführen). Nur draft/request; je Mandant eindeutig (Index uq_offers_tenant_number).
 */
export async function updateOfferNumber(offerId: string, rawNumber: string): Promise<UpdateOfferNumberResult> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { ok: false, error: "financeOffers.numberEdit.failed" };

  const number = rawNumber.trim().replace(/\s+/g, " ");
  if (!number || number.length > 40) return { ok: false, error: "financeOffers.numberEdit.invalid" };

  const { data: offer } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, status, offer_number")
    .eq("id", offerId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!offer) return { ok: false, error: "financeOffers.numberEdit.failed" };
  if (!offerLinesAreEditable(String(offer.status))) return { ok: false, error: "financeOffers.numberEdit.notDraft" };
  if (offer.offer_number === number) return { ok: true };

  const { data: taken } = await supabase
    .schema("finance")
    .from("offers")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("offer_number", number)
    .neq("id", offerId)
    .limit(1);
  if (taken?.length) return { ok: false, error: "financeOffers.numberEdit.taken" };

  const { error } = await supabase.schema("finance").from("offers").update({ offer_number: number }).eq("id", offerId);
  if (error) {
    return { ok: false, error: error.code === "23505" ? "financeOffers.numberEdit.taken" : "financeOffers.numberEdit.failed" };
  }
  await adoptManualNumber(supabase, "offer", number, null, await customerSequenceContext(supabase, "offers", offerId));
  revalidatePath("/dashboard/finance/finance-core-offers");
  revalidatePath(`/dashboard/finance/finance-core-offers/${offerId}`);
  return { ok: true };
}
