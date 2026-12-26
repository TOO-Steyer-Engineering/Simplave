import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { Routes } from "@/lib/routes";

/** Verknüpfter Beleg für die rechte Spalte der Belegseite (Labels setzt die Seite). */
export type DocumentLinkRow = {
  id: string;
  kind: "offer" | "order" | "invoice" | "credit_note" | "dunning" | "delivery_note";
  number: string;
  status: string;
  href: string;
};

type Row = Record<string, unknown>;

const HREF: Record<DocumentLinkRow["kind"], (id: string) => string> = {
  offer: (id) => `${Routes.finance.offers}/${id}`,
  order: (id) => `${Routes.finance.orders}/${id}`,
  invoice: (id) => `${Routes.finance.invoicesCore}/${id}`,
  credit_note: (id) => `${Routes.finance.creditNotes}/${id}`,
  dunning: (id) => `${Routes.finance.dunning}/${id}`,
  delivery_note: (id) => `${Routes.finance.deliveryNotes}/${id}`,
};

function rows(
  kind: DocumentLinkRow["kind"],
  numberColumn: string,
  data: unknown,
): DocumentLinkRow[] {
  return ((data ?? []) as Row[]).map((r) => ({
    id: String(r.id),
    kind,
    number: String(r[numberColumn] ?? "—"),
    status: String(r.status ?? ""),
    href: HREF[kind](String(r.id)),
  }));
}

/**
 * Belegkette über die direkten Fremdschlüssel:
 * Angebot ← AB (orders.offer_id) ← Rechnung (invoices.order_id) ← Gutschrift/Mahnung (invoice_id),
 * Lieferschein an der AB (delivery_notes.order_id).
 */
export async function loadDocumentLinks(
  supabase: SupabaseClient,
  kind: "offer" | "order" | "invoice",
  id: string,
): Promise<DocumentLinkRow[]> {
  const db = supabase.schema("finance");
  const out: DocumentLinkRow[] = [];

  const invoicesOf = async (orderIds: string[]) => {
    if (orderIds.length === 0) return [];
    const { data } = await db.from("invoices").select("id, invoice_number, status").in("order_id", orderIds);
    return rows("invoice", "invoice_number", data);
  };

  if (kind === "offer") {
    const { data: orders } = await db.from("orders").select("id, order_number, status").eq("offer_id", id).order("created_at");
    const orderRows = rows("order", "order_number", orders);
    out.push(...orderRows, ...(await invoicesOf(orderRows.map((o) => o.id))));
    return out;
  }

  if (kind === "order") {
    const { data: order } = await db.from("orders").select("offer_id").eq("id", id).maybeSingle();
    const offerId = (order as Row | null)?.offer_id as string | null | undefined;
    if (offerId) {
      const { data: offer } = await db.from("offers").select("id, offer_number, status").eq("id", offerId);
      out.push(...rows("offer", "offer_number", offer));
    }
    out.push(...(await invoicesOf([id])));
    const { data: notes } = await db.from("delivery_notes").select("id, delivery_note_number, status").eq("order_id", id);
    out.push(...rows("delivery_note", "delivery_note_number", notes));
    return out;
  }

  const { data: invoice } = await db.from("invoices").select("order_id").eq("id", id).maybeSingle();
  const orderId = (invoice as Row | null)?.order_id as string | null | undefined;
  if (orderId) {
    const { data: order } = await db.from("orders").select("id, order_number, status, offer_id").eq("id", orderId);
    out.push(...rows("order", "order_number", order));
    const offerId = ((order ?? [])[0] as Row | undefined)?.offer_id as string | null | undefined;
    if (offerId) {
      const { data: offer } = await db.from("offers").select("id, offer_number, status").eq("id", offerId);
      out.push(...rows("offer", "offer_number", offer));
    }
  }
  const [{ data: credits }, { data: dunnings }] = await Promise.all([
    db.from("credit_notes").select("id, credit_note_number, status").eq("invoice_id", id),
    db.from("dunning_notices").select("id, dunning_number, status").eq("invoice_id", id),
  ]);
  out.push(...rows("credit_note", "credit_note_number", credits), ...rows("dunning", "dunning_number", dunnings));
  return out;
}
