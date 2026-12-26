import { redirect } from "next/navigation";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { AuftragDashboardClient, type AuftragDashboardData } from "./AuftragDashboardClient";

const OPEN_OFFER_STATUSES = new Set(["draft", "sent", "negotiation", "request"]);
const CLOSED_ORDER_STATUSES = new Set(["cancelled", "completed", "closed"]);
const OPEN_INVOICE_STATUSES = new Set(["draft", "sent", "partially_paid", "overdue"]);

function isStaleOffer(status: string, sentAt: string | null): boolean {
  if (!sentAt) return false;
  const days = (Date.now() - new Date(sentAt).getTime()) / (1000 * 60 * 60 * 24);
  return days >= 14 && !["accepted", "rejected"].includes(status);
}

export async function AuftragDashboardPanel() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase } = ctx;
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const [{ data: offers }, { data: orders }, { data: invoices }] = await Promise.all([
    supabase
      .schema("finance")
      .from("offers")
      .select("id, offer_number, status, sent_at, total_gross_minor, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .schema("finance")
      .from("orders")
      .select("id, order_number, status, total_gross_minor, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .schema("finance")
      .from("invoices")
      .select("id, invoice_number, status, due_date, total_gross_minor, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const offerRows = offers ?? [];
  const orderRows = orders ?? [];
  const invoiceRows = invoices ?? [];

  const openOffersCount = offerRows.filter((o) => OPEN_OFFER_STATUSES.has(String(o.status))).length;
  const staleOffersCount = offerRows.filter((o) =>
    isStaleOffer(String(o.status), o.sent_at as string | null),
  ).length;
  const openOrdersCount = orderRows.filter((o) => !CLOSED_ORDER_STATUSES.has(String(o.status))).length;
  const openInvoicesCount = invoiceRows.filter((i) =>
    OPEN_INVOICE_STATUSES.has(String(i.status)),
  ).length;
  const overdueInvoicesCount = invoiceRows.filter((i) => {
    if (String(i.status) === "paid") return false;
    const due = i.due_date as string | null;
    return due ? new Date(due).getTime() < Date.now() : false;
  }).length;
  const pipelineValueMinor = offerRows
    .filter((o) => OPEN_OFFER_STATUSES.has(String(o.status)))
    .reduce((sum, o) => sum + Number(o.total_gross_minor ?? 0), 0);

  const data: AuftragDashboardData = {
    openOffersCount,
    staleOffersCount,
    openOrdersCount,
    openInvoicesCount,
    overdueInvoicesCount,
    pipelineValueMinor,
    recentOffers: offerRows.slice(0, 5).map((o) => ({
      id: o.id as string,
      label: String(o.offer_number ?? o.id),
      status: String(o.status),
      valueMinor: Number(o.total_gross_minor ?? 0),
    })),
    recentOrders: orderRows.slice(0, 5).map((o) => ({
      id: o.id as string,
      label: String(o.order_number ?? o.id),
      status: String(o.status),
      valueMinor: Number(o.total_gross_minor ?? 0),
    })),
    recentInvoices: invoiceRows.slice(0, 5).map((i) => ({
      id: i.id as string,
      label: String(i.invoice_number ?? i.id),
      status: String(i.status),
      valueMinor: Number(i.total_gross_minor ?? 0),
    })),
  };

  return <AuftragDashboardClient data={data} />;
}
