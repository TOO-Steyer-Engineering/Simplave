/**
 * Atlas-Recherche: RLS-gefilterte Mandanten-Schnappschüsse pro Domäne.
 * server-only — gelangt nie in den Browser.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AtlasDomain } from "@/lib/ai/atlas-domains";
import { formatDunningQueueContextBlock } from "@/lib/ai/dunning-queue-briefing";
import { loadDunningQueueRowsForContext } from "@/lib/ai/dunning-queue-briefing.server";
import { requireFilesAccess } from "@/lib/files/access.server";
import {
  formatOutgoingSharesForAtlas,
  listOutgoingShares,
} from "@/lib/files/outgoing-shares.server";
import { listAccountsPayableItems } from "@/lib/finance/accounts-payable-service";
import { listOpenItems, summarizeOpenItemsMonetaryTotals } from "@/lib/finance/open-items-service";

const MAX_ROWS = 8;
const MAX_MILESTONES = 6;

function isoDate(value: string | null | undefined): string {
  if (!value) return "offen";
  const s = String(value);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

function formatMoneyCents(cents: number, currency: string): string {
  return `${(cents / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function formatMinor(minor: number, currency: string): string {
  return formatMoneyCents(minor, currency);
}

const PROJECT_STATUS_LEGEND =
  "Status: ACTIVE=laufend, ON_HOLD=pausiert, COMPLETED=abgeschlossen, CANCELLED=storniert.";

export async function buildAtlasProjectsSection(
  supabase: SupabaseClient,
  tenantId: string,
  today: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("code, name, status, customer_name, start_date, end_date, budget_hours")
    .eq("tenant_id", tenantId)
    .in("status", ["ACTIVE", "ON_HOLD"])
    .order("end_date", { ascending: true, nullsFirst: false })
    .limit(MAX_ROWS);

  if (error) return null;

  const { data: milestones } = await supabase
    .from("project_milestones")
    .select("title, due_date, projects(code, name)")
    .eq("tenant_id", tenantId)
    .is("completed_at", null)
    .not("due_date", "is", null)
    .lt("due_date", today)
    .order("due_date", { ascending: true })
    .limit(MAX_MILESTONES);

  const projectLines =
    data && data.length > 0
      ? data.map((p) => {
          const r = p as {
            code: string | null;
            name: string | null;
            status: string | null;
            customer_name: string | null;
            end_date: string | null;
          };
          return `- [${r.status}] ${r.code ?? "—"} ${r.name ?? ""} | Kunde: ${r.customer_name ?? "–"} | Ende: ${isoDate(r.end_date)}`;
        })
      : ["- keine laufenden Projekte"];

  const msLines =
    milestones && milestones.length > 0
      ? milestones.map((m) => {
          const row = m as {
            title: string;
            due_date: string;
            projects: { code: string | null; name: string | null } | { code: string | null; name: string | null }[] | null;
          };
          const proj = Array.isArray(row.projects) ? row.projects[0] : row.projects;
          const days = Math.floor(
            (new Date(today).getTime() - new Date(row.due_date).getTime()) / 86400000,
          );
          return `- Meilenstein „${row.title}" | Projekt: ${proj?.code ?? proj?.name ?? "–"} | ${days} Tage überfällig`;
        })
      : [];

  return [
    `PROJEKTE (${data?.length ?? 0} laufend/pausiert):`,
    ...projectLines,
    ...(msLines.length > 0 ? ["Überfällige Meilensteine:", ...msLines] : ["Keine überfälligen Meilensteine."]),
    PROJECT_STATUS_LEGEND,
  ].join("\n");
}

export async function buildAtlasOffersSection(
  supabase: SupabaseClient,
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("finance")
    .from("offers")
    .select("offer_number, status, valid_until, total_gross_minor, currency_code, customers(name)")
    .in("status", ["draft", "sent"])
    .order("valid_until", { ascending: true, nullsFirst: false })
    .limit(MAX_ROWS);

  if (error) return null;
  if (!data?.length) return "ANGEBOTE: keine offenen Entwürfe oder versendeten Angebote.";

  const today = new Date().toISOString().slice(0, 10);
  const lines = data.map((o) => {
    const r = o as {
      offer_number: string;
      status: string;
      valid_until: string | null;
      total_gross_minor: number;
      currency_code: string;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(r.customers) ? r.customers[0]?.name : r.customers?.name;
    const expiring =
      r.valid_until && r.valid_until <= today
        ? ", **abgelaufen**"
        : r.valid_until && r.valid_until <= addDays(today, 14)
          ? ", läuft bald ab"
          : "";
    return `- ${r.offer_number} [${r.status}] | ${cust ?? "–"} | gültig bis ${isoDate(r.valid_until)}${expiring} | ${formatMinor(r.total_gross_minor, r.currency_code)}`;
  });

  return [`ANGEBOTE (${data.length} offen/versendet):`, ...lines].join("\n\n");
}

export async function buildAtlasOrdersSection(
  supabase: SupabaseClient,
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("finance")
    .from("orders")
    .select("order_number, status, order_date, total_gross_minor, currency_code, customers(name)")
    .eq("status", "open")
    .order("order_date", { ascending: true })
    .limit(MAX_ROWS);

  if (error) return null;
  if (!data?.length) return "AUFTRÄGE: keine offenen Kundenaufträge.";

  const lines = data.map((o) => {
    const r = o as {
      order_number: string;
      status: string;
      order_date: string;
      total_gross_minor: number;
      currency_code: string;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(r.customers) ? r.customers[0]?.name : r.customers?.name;
    return `- ${r.order_number} | ${cust ?? "–"} | Datum ${isoDate(r.order_date)} | ${formatMinor(r.total_gross_minor, r.currency_code)}`;
  });

  return [`AUFTRÄGE (${data.length} offen):`, ...lines].join("\n");
}

export async function buildAtlasDeliveriesSection(
  supabase: SupabaseClient,
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("finance")
    .from("delivery_notes")
    .select("delivery_note_number, status, delivery_date, issue_date, customers(name)")
    .in("status", ["draft", "sent"])
    .order("delivery_date", { ascending: true, nullsFirst: false })
    .limit(MAX_ROWS);

  if (error) return null;
  if (!data?.length) return "LIEFERUNGEN: keine offenen Lieferscheine (Entwurf/versendet).";

  const lines = data.map((d) => {
    const r = d as {
      delivery_note_number: string;
      status: string;
      delivery_date: string | null;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(r.customers) ? r.customers[0]?.name : r.customers?.name;
    return `- ${r.delivery_note_number} [${r.status}] | ${cust ?? "–"} | Lieferdatum ${isoDate(r.delivery_date)}`;
  });

  return [`LIEFERUNGEN (${data.length} ausstehend):`, ...lines].join("\n");
}

export async function buildAtlasCreditNotesSection(
  supabase: SupabaseClient,
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("finance")
    .from("credit_notes")
    .select("credit_note_number, status, created_at, total_gross_minor, currency_code, customers(name)")
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);

  if (error) return null;
  if (!data?.length) return "GUTSCHRIFTEN: keine vorhandenen Gutschriften.";

  const lines = data.map((c) => {
    const r = c as {
      credit_note_number: string;
      status: string;
      created_at: string;
      total_gross_minor: number | null;
      currency_code: string | null;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(r.customers) ? r.customers[0]?.name : r.customers?.name;
    const amount =
      r.total_gross_minor != null && r.currency_code
        ? formatMinor(r.total_gross_minor, r.currency_code)
        : "–";
    return `- ${r.credit_note_number} [${r.status}] | ${cust ?? "–"} | ${isoDate(r.created_at)} | ${amount}`;
  });

  return [`GUTSCHRIFTEN (${data.length} zuletzt):`, ...lines].join("\n");
}

export async function buildAtlasInvoicesSection(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  try {
    const items = await listOpenItems(supabase, tenantId, { limit: MAX_ROWS });
    if (items.length === 0) return "RECHNUNGEN (Debitoren): keine offenen Rechnungen.";
    const totals = summarizeOpenItemsMonetaryTotals(items);
    const lines = items.map((r) => {
      const overdue = r.is_overdue ? `, ${r.days_overdue} Tage überfällig` : "";
      return `- ${r.invoice_number ?? "(o. Nr.)"} | ${r.customer_name ?? "–"} | fällig ${isoDate(r.due_date)} | offen ${formatMoneyCents(r.open_amount_cents, r.currency_code)}${overdue}`;
    });
    const sum =
      totals.sumOpenCents != null && totals.currencyCode
        ? formatMoneyCents(totals.sumOpenCents, totals.currencyCode)
        : "gemischte Währungen";
    return [`RECHNUNGEN / OFFENE POSTEN (${items.length}, gesamt ${sum}):`, ...lines].join("\n\n");
  } catch {
    return null;
  }
}

export async function buildAtlasDunningSection(
  supabase: SupabaseClient,
  tenantId: string,
  today: string,
): Promise<string | null> {
  try {
    const rows = await loadDunningQueueRowsForContext(supabase, tenantId);
    return formatDunningQueueContextBlock(rows, today);
  } catch {
    return null;
  }
}

export async function buildAtlasProcurementSection(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const items = await listAccountsPayableItems(supabase, tenantId, { limit: MAX_ROWS });
    const open = items.filter((i) => i.remainingMinor > 0);
    if (open.length === 0) return "EINKAUF / KREDITOREN: keine offenen Verbindlichkeiten.";
    const lines = open.slice(0, MAX_ROWS).map((r) => {
      const overdue = r.dueDate && r.dueDate < today;
      const days =
        overdue && r.dueDate
          ? Math.floor((new Date(today).getTime() - new Date(r.dueDate).getTime()) / 86400000)
          : 0;
      const overdueLabel = overdue ? `, ${days} Tage überfällig` : "";
      return `- ${r.vendorInvoiceNumber || "–"} | ${r.vendorName ?? "–"} | fällig ${isoDate(r.dueDate)} | offen ${formatMinor(r.remainingMinor, r.currencyCode)}${overdueLabel}`;
    });
    return [`EINKAUF / KREDITOREN (${open.length} offen):`, ...lines].join("\n");
  } catch {
    return null;
  }
}

export async function buildAtlasFilesSection(): Promise<string | null> {
  try {
    const access = await requireFilesAccess();
    const shares = await listOutgoingShares(access);
    return formatOutgoingSharesForAtlas(shares);
  } catch {
    return null;
  }
}

export async function buildAtlasHrSection(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("hr_core_employees")
    .select("first_name, last_name, code, status, is_active")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .limit(12);
  if (error || !data) return null;
  if (data.length === 0) return "PERSONAL: keine aktiven Mitarbeitenden.";
  const lines = data.map((e) => {
    const r = e as { first_name: string | null; last_name: string | null; code: string | null; status: string | null };
    const name = [r.first_name, r.last_name].filter(Boolean).join(" ") || "(ohne Namen)";
    return `- ${name} | Nr. ${r.code ?? "–"} | ${r.status ?? "aktiv"}`;
  });
  return [`PERSONAL (${data.length} aktiv):`, ...lines].join("\n");
}

function addDays(isoYmd: string, days: number): string {
  const d = new Date(isoYmd);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const EVERYDAY_OVERVIEW_SKIP = new Set<AtlasDomain>([
  "files",
  "crm",
  "tasks",
  "notes",
  "mail",
  "calendar",
  "inventory",
  "documents",
  "receipt_scan",
]);

export async function buildAtlasCrmSection(supabase: SupabaseClient): Promise<string | null> {
  try {
    const [{ data: leads }, { data: opps }] = await Promise.all([
      supabase
        .schema("crm")
        .from("leads")
        .select("company, contact_name, status, score")
        .order("updated_at", { ascending: false })
        .limit(MAX_ROWS),
      supabase
        .schema("crm")
        .from("opportunities")
        .select("title, status, amount_minor, currency_code")
        .order("updated_at", { ascending: false })
        .limit(MAX_ROWS),
    ]);
    const leadLines = (leads ?? []).map((row) => {
      const r = row as { company: string | null; contact_name: string | null; status: string | null };
      return `- Lead ${r.company ?? r.contact_name ?? "–"} [${r.status ?? "offen"}]`;
    });
    const oppLines = (opps ?? []).map((row) => {
      const r = row as {
        title: string | null;
        status: string | null;
        amount_minor: number | null;
        currency_code: string | null;
      };
      const amount =
        typeof r.amount_minor === "number"
          ? formatMinor(r.amount_minor, r.currency_code ?? "EUR")
          : "–";
      return `- Opportunity ${r.title ?? "–"} [${r.status ?? "offen"}] | ${amount}`;
    });
    return [
      `CRM LEADS (${leads?.length ?? 0}):`,
      ...(leadLines.length ? leadLines : ["- keine Leads"]),
      `CRM OPPORTUNITIES (${opps?.length ?? 0}):`,
      ...(oppLines.length ? oppLines : ["- keine Opportunities"]),
    ].join("\n");
  } catch {
    return null;
  }
}

export async function buildAtlasTasksSection(
  supabase: SupabaseClient,
  tenantId: string,
  today: string,
): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let query = supabase
    .from("tenant_tasks")
    .select("title, status, due_date, assignee_user_id")
    .eq("tenant_id", tenantId)
    .in("status", ["open", "in_progress", "todo", "doing"])
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(MAX_ROWS);
  if (user?.id) {
    query = query.eq("assignee_user_id", user.id);
  }
  const { data, error } = await query;
  if (error) return null;
  if (!data?.length) return "AUFGABEN: keine offenen Aufgaben.";
  const lines = data.map((row) => {
    const r = row as { title: string | null; status: string | null; due_date: string | null };
    const overdue = r.due_date && r.due_date < today ? ", überfällig" : "";
    return `- ${r.title ?? "–"} [${r.status ?? "offen"}] | fällig ${isoDate(r.due_date)}${overdue}`;
  });
  return [`AUFGABEN (${data.length} offen):`, ...lines].join("\n");
}

export async function buildAtlasNotesSection(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .schema("notes")
    .from("notes")
    .select("title, folder_id, updated_at")
    .order("updated_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) return null;
  if (!data?.length) return "NOTIZEN: keine Notizen.";
  const folderIds = [
    ...new Set(
      data
        .map((row) => (row as { folder_id?: string | null }).folder_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const folderNames = new Map<string, string>();
  if (folderIds.length > 0) {
    const { data: folders } = await supabase
      .schema("notes")
      .from("folders")
      .select("id, name")
      .in("id", folderIds);
    for (const folder of folders ?? []) {
      const f = folder as { id: string; name: string | null };
      folderNames.set(f.id, f.name?.trim() || "–");
    }
  }
  const lines = data.map((row) => {
    const r = row as { title: string | null; folder_id: string | null; updated_at: string | null };
    const folder = r.folder_id ? (folderNames.get(r.folder_id) ?? "–") : "–";
    return `- ${r.title?.trim() || "(ohne Titel)"} | Ordner ${folder} | ${isoDate(r.updated_at)}`;
  });
  return [`NOTIZEN (nur Titel, ${data.length}):`, ...lines].join("\n");
}

export async function buildAtlasMailSection(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("subject, from_name, from_address, is_read, received_at")
    .eq("is_draft", false)
    .order("received_at", { ascending: false, nullsFirst: false })
    .limit(MAX_ROWS);
  if (error) return null;
  if (!data?.length) return "MAIL: keine Nachrichten im eigenen Kontext.";
  const unread = data.filter((row) => (row as { is_read?: boolean }).is_read === false).length;
  const lines = data.map((row) => {
    const r = row as {
      subject: string | null;
      from_name: string | null;
      from_address: string | null;
      is_read: boolean | null;
    };
    const flag = r.is_read ? "" : " UNGELESEN";
    return `- ${r.subject ?? "(kein Betreff)"} | ${r.from_name ?? r.from_address ?? "–"}${flag}`;
  });
  return [`MAIL (letzte ${data.length}, ${unread} ungelesen in der Stichprobe):`, ...lines].join("\n");
}

export async function buildAtlasCalendarSection(
  supabase: SupabaseClient,
  _tenantId: string,
  today: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("mail")
    .from("calendar_events")
    .select("title, starts_at, ends_at")
    .gte("starts_at", today)
    .order("starts_at", { ascending: true })
    .limit(MAX_ROWS);
  if (error) return null;
  if (!data?.length) return "KALENDER: keine kommenden Termine.";
  const lines = data.map((row) => {
    const r = row as { title: string | null; starts_at: string | null };
    return `- ${r.title ?? "Termin"} | ${isoDate(r.starts_at)}`;
  });
  return [`KALENDER (${data.length} kommend):`, ...lines].join("\n");
}

export async function buildAtlasInventorySection(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .schema("inventory")
    .from("articles")
    .select("article_number, name, min_stock_level, status")
    .eq("status", "active")
    .order("article_number")
    .limit(MAX_ROWS);
  if (error) return null;
  if (!data?.length) return "LAGER: keine aktiven Artikel.";
  const lines = data.map((row) => {
    const r = row as { article_number: string | null; name: string | null; min_stock_level: number | null };
    return `- ${r.article_number ?? "–"} ${r.name ?? ""} | Mindestbestand ${r.min_stock_level ?? "–"}`;
  });
  return [`LAGER ARTIKEL (${data.length}):`, ...lines].join("\n");
}

export async function buildAtlasDocumentsSection(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .schema("core")
    .from("documents")
    .select("title, status, created_at")
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) return null;
  if (!data?.length) return "DOKUMENTE: keine Plattform-Dokumente.";
  const lines = data.map((row) => {
    const r = row as { title: string | null; status: string | null };
    return `- ${r.title ?? "–"} [${r.status ?? "–"}]`;
  });
  return [`DOKUMENTE (${data.length} zuletzt):`, ...lines].join("\n");
}

export async function buildAtlasReceiptScanSection(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase
    .schema("finance")
    .from("receipt_scans")
    .select("status, created_at, error_message")
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);
  if (error) return null;
  if (!data?.length) return "BELEGSCAN: keine Scans.";
  const lines = data.map((row) => {
    const r = row as { status: string | null; created_at: string | null; error_message: string | null };
    return `- ${r.status ?? "–"} | ${isoDate(r.created_at)}${r.error_message ? ` | ${r.error_message}` : ""}`;
  });
  return [`BELEGSCAN (${data.length} zuletzt):`, ...lines].join("\n");
}

const SECTION_BUILDERS: Record<
  Exclude<AtlasDomain, "overview">,
  (supabase: SupabaseClient, tenantId: string, today: string) => Promise<string | null>
> = {
  projects: buildAtlasProjectsSection,
  offers: (s) => buildAtlasOffersSection(s),
  orders: (s) => buildAtlasOrdersSection(s),
  deliveries: (s) => buildAtlasDeliveriesSection(s),
  invoices: buildAtlasInvoicesSection,
  dunning: buildAtlasDunningSection,
  credit_notes: (s) => buildAtlasCreditNotesSection(s),
  procurement: buildAtlasProcurementSection,
  hr: buildAtlasHrSection,
  files: () => buildAtlasFilesSection(),
  crm: (s) => buildAtlasCrmSection(s),
  tasks: buildAtlasTasksSection,
  notes: (s) => buildAtlasNotesSection(s),
  mail: (s) => buildAtlasMailSection(s),
  calendar: buildAtlasCalendarSection,
  inventory: (s) => buildAtlasInventorySection(s),
  documents: (s) => buildAtlasDocumentsSection(s),
  receipt_scan: (s) => buildAtlasReceiptScanSection(s),
};

export async function loadAtlasResearchSections(
  supabase: SupabaseClient,
  tenantId: string,
  domains: AtlasDomain[],
): Promise<{ domain: AtlasDomain; content: string }[]> {
  const today = new Date().toISOString().slice(0, 10);
  const toLoad = domains.includes("overview")
    ? (Object.keys(SECTION_BUILDERS) as Exclude<AtlasDomain, "overview">[]).filter(
        (domain) => !EVERYDAY_OVERVIEW_SKIP.has(domain),
      )
    : domains.filter((d): d is Exclude<AtlasDomain, "overview"> => d !== "overview");

  const unique = [...new Set(toLoad)];

  const results = await Promise.all(
    unique.map(async (domain) => {
      const content = await SECTION_BUILDERS[domain](supabase, tenantId, today);
      return content ? { domain, content } : null;
    }),
  );

  return results.flatMap((r) => (r ? [r] : []));
}
