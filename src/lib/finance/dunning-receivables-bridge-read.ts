/**
 * Phase 1–2: Read-only Brücke public.finance_invoices ↔ finance.invoices / finance.dunning_notices
 * über public.finance_receivables_dunning_bridge (explizites Mapping, keine Heuristik).
 * Gilt nur für Zeilen mit Mapping-Zeile; ohne Eintrag bleibt der Vor-Brücken-Stand (siehe Doku §6).
 *
 * @see docs/finance/DUNNING_RECEIVABLES_MAPPING.md §6, §9
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { LegacyDunningBridgeClaim, OpenItemRow } from "./open-items-service";

const CHUNK = 80;

type DunningRow = { id: string; invoice_id: string; status: string; dunning_level: number };

/**
 * Welche Legacy-Dunning-Status eine aktive „in Mahnung“-Anzeige auslösen: draft | sent.
 * paid/void gelten als abgeschlossen (only_closed / kein aktiver Claim).
 */
export function deriveLegacyDunningClaimFromNotices(
  notices: { id: string; status: string }[]
): LegacyDunningBridgeClaim {
  if (notices.length === 0) return { kind: "mapped_no_notice" };
  const active = notices.filter((n) => n.status === "draft" || n.status === "sent");
  if (active.length > 0) {
    const sent = active.find((n) => n.status === "sent");
    if (sent) return { kind: "sent", noticeId: sent.id };
    const draft = active.find((n) => n.status === "draft");
    if (draft) return { kind: "draft", noticeId: draft.id };
  }
  const paid = notices.find((n) => n.status === "paid");
  if (paid) return { kind: "only_closed", lastStatus: "paid" };
  const voided = notices.find((n) => n.status === "void");
  if (voided) return { kind: "only_closed", lastStatus: "void" };
  return { kind: "mapped_no_notice" };
}

/** Liest explizite Mapping-Zeilen (kein Fallback über Rechnungsnummern). */
export async function fetchBridgePublicToFinanceMap(
  supabase: SupabaseClient,
  tenantId: string,
  publicInvoiceIds: string[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const ids = [...new Set(publicInvoiceIds.filter(Boolean))];
  if (ids.length === 0) return out;

  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const { data, error } = await supabase
      .from("finance_receivables_dunning_bridge")
      .select("public_invoice_id, finance_invoice_id")
      .eq("tenant_id", tenantId)
      .in("public_invoice_id", chunk);
    if (error) throw error;
    for (const row of data ?? []) {
      const pub = row.public_invoice_id as string;
      const fin = row.finance_invoice_id as string;
      out.set(pub, fin);
    }
  }
  return out;
}

export async function fetchDunningNoticesForFinanceInvoices(
  supabase: SupabaseClient,
  tenantId: string,
  financeInvoiceIds: string[]
): Promise<Map<string, DunningRow[]>> {
  const byInvoice = new Map<string, DunningRow[]>();
  const ids = [...new Set(financeInvoiceIds.filter(Boolean))];
  if (ids.length === 0) return byInvoice;

  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const { data, error } = await supabase
      .schema("finance")
      .from("dunning_notices")
      .select("id, invoice_id, status, dunning_level")
      .eq("tenant_id", tenantId)
      .in("invoice_id", chunk);
    if (error) throw error;
    for (const row of data ?? []) {
      const invId = row.invoice_id as string;
      const list = byInvoice.get(invId) ?? [];
      list.push({
        id: row.id as string,
        invoice_id: invId,
        status: row.status as string,
        dunning_level: Number(row.dunning_level) || 1,
      });
      byInvoice.set(invId, list);
    }
  }
  return byInvoice;
}

export function legacyDunningClaimIsActiveDisplay(claim: LegacyDunningBridgeClaim): boolean {
  return claim.kind === "draft" || claim.kind === "sent";
}

/**
 * Reichert Open-Item-Zeilen mit read-only Legacy-Dunning-Claims an (Phase 2).
 */
export async function enrichOpenItemsWithLegacyDunningBridge(
  supabase: SupabaseClient,
  tenantId: string,
  rows: OpenItemRow[]
): Promise<OpenItemRow[]> {
  if (rows.length === 0) return rows;

  const bridge = await fetchBridgePublicToFinanceMap(
    supabase,
    tenantId,
    rows.map((r) => r.id)
  );
  const financeIds = [...new Set([...bridge.values()])];
  const noticesByFinance = await fetchDunningNoticesForFinanceInvoices(supabase, tenantId, financeIds);

  return rows.map((row) => {
    const financeInvoiceId = bridge.get(row.id) ?? null;
    if (!financeInvoiceId) {
      return {
        ...row,
        legacy_dunning_bridge: { finance_invoice_id: null, claim: { kind: "unmapped" } },
      };
    }
    const notices = noticesByFinance.get(financeInvoiceId) ?? [];
    const claim = deriveLegacyDunningClaimFromNotices(notices);
    return {
      ...row,
      legacy_dunning_bridge: { finance_invoice_id: financeInvoiceId, claim },
    };
  });
}
