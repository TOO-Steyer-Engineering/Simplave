import { createClient } from "@/lib/database/server";
import { getEffectiveCompanyContext } from "@/lib/company/effective-context";
import type { EffectiveCompanyContextConsumer } from "@/lib/company/effective-context";
import { resolveLetterheadProfile } from "@/lib/company/letterhead-profiles.server";
import type { StandardDocumentTypeCode } from "@/lib/company/document-type-catalog";
import { getServerTranslator } from "@/i18n/server";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { isFinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { resolveDocumentTexts } from "@/lib/finance/document-texts.server";
import { isFinanceLineType, lineStructure } from "@/lib/finance/finance-line-item-totals";
import {
  buildFinanceDocumentBodyHtml,
  fillLetterheadFooter,
  renderFinanceDocumentPreviewHtml,
  type FinancePreviewCustomer,
  type FinancePreviewLine,
} from "@/lib/finance/finance-document-preview";
import { formatCurrencyRegional, formatDateRegional } from "@/lib/regional";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import {
  companyWithCorrespondent,
  correspondentBankLines,
  loadLetterheadPreviewUser,
} from "@/lib/company/letterhead-html-preview.server";

type FinanceDb = Awaited<ReturnType<typeof createClient>>;

/** Kundenbelege plus Einkauf (Bestellung an Lieferanten, finance.purchase_orders). */
type PreviewKind = FinanceCoreDocumentKind | "purchase_order";

type PreviewDoc = {
  /** Empfänger ist ein Lieferant (Einkauf) statt eines Kunden. */
  vendorId?: string | null;
  /** Abweichender Belegtitel (Mahnstufe 0: „Zahlungserinnerung“ statt „Mahnung“). */
  typeLabel?: string;
  tenantId: string;
  number: string;
  subject: string | null;
  status: string;
  currencyCode: string | null;
  netMinor: number;
  grossMinor: number;
  customerId: string | null;
  legalEntityId: string | null;
  bankAccountId: string | null;
  companySnapshot: unknown;
  meta: Array<{ label: string; value: string; role?: "due" }>;
  /** Nur Auftragsbestätigung: Bestellnummer und -datum des Kunden. */
  customerOrderNumber?: string;
  customerOrderDate?: string;
  date: string;
  dueDate: string;
  validUntil: string;
  lines: FinancePreviewLine[];
  /** Roh aus dem Beleg: null = Standardvorlage, "" = bewusst leer. */
  introText?: string | null;
  closingText?: string | null;
};

const LETTERHEAD_CODE: Record<PreviewKind, StandardDocumentTypeCode> = {
  purchase_order: "order",
  offer: "quote",
  invoice: "invoice",
  order: "order",
  credit_note: "credit_note",
  dunning: "dunning",
};

const CONSUMER: Record<PreviewKind, EffectiveCompanyContextConsumer> = {
  purchase_order: "order_confirmation_pdf",
  offer: "quote_pdf",
  invoice: "invoice_pdf",
  order: "order_confirmation_pdf",
  credit_note: "credit_note_pdf",
  dunning: "dunning_pdf",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function minor(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

async function loadLines(
  supabase: FinanceDb,
  table: "offer_items" | "order_items" | "invoice_items",
  foreignKey: "offer_id" | "order_id" | "invoice_id",
  documentId: string,
  money: (minorAmount: number) => string,
): Promise<FinancePreviewLine[]> {
  const { data } = await supabase
    .schema("finance")
    .from(table)
    .select("title, description, details, quantity, unit, unit_price_minor, total_net_minor, position, line_type")
    .eq(foreignKey, documentId)
    .order("position", { ascending: true });
  const rows = (data ?? []) as Record<string, unknown>[];
  const types = rows.map((row) => (isFinanceLineType(row.line_type) ? row.line_type : "item"));
  const { subtotals } = lineStructure(rows.map((row, i) => ({ lineType: types[i], netMinor: minor(row.total_net_minor) })));
  return rows.map((record, index) => {
    const type = types[index];
    if (type !== "item") {
      return {
        type,
        description: type === "subtotal" ? (text(record.description) ?? "") : (text(record.description) ?? ""),
        quantity: "",
        unit: "",
        unitPrice: money(0),
        lineTotal: money(subtotals.get(index) ?? 0),
      };
    }
    return {
      type,
      description: text(record.description) || text(record.title) || "—",
      details: text(record.details) ?? "",
      quantity: String(record.quantity ?? ""),
      unit: text(record.unit) ?? "",
      unitPrice: money(minor(record.unit_price_minor)),
      lineTotal: money(minor(record.total_net_minor)),
    };
  });
}


function countryName(code: string | null, locale: string): string {
  if (!code) return "";
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Ansprechpartner für die Anschrift: „Herr Mehmet Manis“, sonst der Name. */
function contactLine(row: Record<string, unknown> | null): string {
  if (!row) return "";
  const full = [text(row.first_name), text(row.last_name)].filter(Boolean).join(" ");
  return [text(row.salutation), full || text(row.name)].filter(Boolean).join(" ");
}

async function loadCustomer(
  supabase: FinanceDb,
  customerId: string | null,
  fallbackName: string | null,
  locale = "de-DE",
): Promise<FinancePreviewCustomer> {
  const empty: FinancePreviewCustomer = {
    name: fallbackName ?? "",
    legalName: "",
    vatId: "",
    taxNumber: "",
    paymentTerms: "",
    addressLines: [],
  };
  if (!customerId) return empty;
  const [{ data }, { data: addresses }, { data: contacts }] = await Promise.all([
    supabase
      .schema("finance")
      .from("customers")
      .select("name, legal_name, vat_id, tax_number, payment_terms, customer_number")
      .eq("id", customerId)
      .maybeSingle(),
    supabase
      .schema("core")
      .from("addresses")
      .select("type, street, street2, postal_code, city, country_code")
      .eq("entity_type", "customer")
      .eq("entity_id", customerId),
    supabase
      .schema("finance")
      .from("customer_contacts")
      .select("name, salutation, first_name, last_name, is_primary")
      .eq("customer_id", customerId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(1),
  ]);
  if (!data) return empty;
  const row = data as Record<string, unknown>;
  const addressRows = (addresses ?? []) as Record<string, unknown>[];
  const address =
    addressRows.find((item) => item.type === "billing") ??
    addressRows.find((item) => item.type === "main") ??
    addressRows[0] ??
    null;
  const street = address ? [text(address.street), text(address.street2)].filter(Boolean).join(", ") : "";
  const postalCode = address ? (text(address.postal_code) ?? "") : "";
  const city = address ? (text(address.city) ?? "") : "";
  const country = address ? countryName(text(address.country_code), locale) : "";
  return {
    name: text(row.name) || fallbackName || "",
    legalName: text(row.legal_name) ?? "",
    vatId: text(row.vat_id) ?? "",
    taxNumber: text(row.tax_number) ?? "",
    paymentTerms: text(row.payment_terms) ?? "",
    partyNumber: text(row.customer_number) ?? "",
    addressLines: [street, [postalCode, city].filter(Boolean).join(" "), country].filter(Boolean),
    street,
    postalCode,
    city,
    country,
    contact: contactLine(((contacts ?? [])[0] as Record<string, unknown> | undefined) ?? null),
  };
}

export async function loadFinanceDocumentPreviewHtml(
  kind: string,
  documentId: string,
): Promise<string | null> {
  return (await loadFinanceDocumentRender(kind, documentId))?.html ?? null;
}

export type FinanceDocumentRender = {
  html: string;
  tenantId: string;
  number: string;
  typeLabel: string;
  logoUrl: string | null;
  /** Wie html, aber ohne die Vorschau-Fußzeile (das PDF setzt sie als Seitenband). */
  pdfHtml: string;
  /** Fußzeile fürs PDF mit Seitenzählern (pageNumber/totalPages), null = keine. */
  footerHtml: string | null;
};

/** Gefülltes Briefpapier-HTML eines Belegs plus Angaben für Dateiname und Logo (Vorschau, PDF, Versand). */
export async function loadFinanceDocumentRender(
  kind: string,
  documentId: string,
): Promise<FinanceDocumentRender | null> {
  if (!(isFinanceCoreDocumentKind(kind) || kind === "purchase_order") || !documentId) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regional = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);
  const { t } = await getServerTranslator();
  const date = (value: unknown) => (typeof value === "string" && value ? formatDateRegional(regional, value) : "");

  const doc = await loadPreviewDoc(supabase, kind, documentId, {
    customer: t("nav.customers"),
    validUntil: t("finance.validUntil"),
    invoiceDate: t("financeInvoices.invoiceDate"),
    dueDate: t("finance.dueDate"),
    orderDate: t("financeOrders.orderDate"),
    customerOrder: t("financeOrders.customerOrder.label"),
    from: t("financeOrders.customerOrder.from"),
    issueDate: t("financeDunning.issueDate"),
    level: t("financeDunning.level"),
    reason: t("financeCreditNotes.reason"),
    paymentReminder: t("financeDocumentPreview.kinds.paymentReminder"),
    levelValue: (level: number) =>
      level === 0 ? t("financeDunning.levelReminder") : t("financeDunning.levelValue", { level }),
    invoiceRef: (number: string, invoiceDate: string) =>
      invoiceDate
        ? t("financeDunning.invoiceRefWithDate", { number, date: invoiceDate })
        : t("financeDunning.invoiceRef", { number }),
    date,
  });
  if (!doc) return null;

  const money = (amount: number) => formatCurrencyRegional(regional, amount, doc.currencyCode);
  const company = await companyWithCorrespondent(
    supabase,
    doc.tenantId,
    await getEffectiveCompanyContext({
      tenantId: doc.tenantId,
      consumer: CONSUMER[kind],
      legalEntityId: doc.legalEntityId,
      overrideData: doc.bankAccountId ? { bank_account_id: doc.bankAccountId } : undefined,
      snapshotData: doc.companySnapshot as Parameters<typeof getEffectiveCompanyContext>[0]["snapshotData"],
    }),
    doc.currencyCode,
  );
  const letterhead = await resolveLetterheadProfile({
    tenantId: doc.tenantId,
    documentTypeCode: LETTERHEAD_CODE[kind],
  });
  const customer = doc.vendorId
    ? await loadVendorParty(supabase, doc.vendorId, regional.intlLocale)
    : await loadCustomer(supabase, doc.customerId, null, regional.intlLocale);
  const kindKey = kind === "credit_note" ? "creditNote" : kind === "purchase_order" ? "purchaseOrder" : kind;
  const typeLabel = doc.typeLabel ?? t(`financeDocumentPreview.kinds.${kindKey}`);
  const bankLines = [
    company.bank.bankName,
    company.bank.iban,
    company.bank.bic,
    company.bank.accountHolder,
    ...correspondentBankLines(company, {
      title: t("company.bank.effective.correspondentTitle"),
      account: t("company.bank.effective.labels.correspondentAccount"),
    }),
  ].filter((line): line is string => Boolean(line?.trim()));
  const bodyHtml = buildFinanceDocumentBodyHtml({
    typeLabel,
    number: doc.number,
    subject: doc.subject,
    customerLabel: doc.vendorId ? t("nav.vendors") : t("nav.customers"),
    customerName: customer.name,
    customerAddress: [customer.contact ?? "", ...customer.addressLines],
    lines: doc.lines.map((line) => ({
      ...line,
      unitPrice: money(Number(line.unitPrice) || 0),
      lineTotal: money(Number(line.lineTotal) || 0),
    })),
    emptyLinesLabel: t("financeOffers.noPositionsHint"),
    columnLabels: {
      description: t("finance.invoices.detail.items.desc"),
      quantity: t("financeOffers.qty"),
      unit: t("financeOffers.unit"),
      price: t("financeOffers.unitPrice"),
      amount: t("finance.net"),
    },
    meta: doc.meta,
    netLabel: t("finance.net"),
    grossLabel: t("finance.gross"),
    net: money(doc.netMinor),
    gross: money(doc.grossMinor),
    bankLines,
    subtotalLabel: t("financeOffers.structure.subtotal"),
    ...(kind === "purchase_order"
      ? { introText: doc.introText ?? undefined, closingText: doc.closingText ?? undefined }
      : await resolveDocumentTexts(supabase, kind, documentId, user.id, doc)),
  });

  const previewUser = await loadLetterheadPreviewUser(supabase, doc.tenantId, user.id, company);

  const fillInput = {
    company,
    document: {
      id: documentId,
      number: doc.number,
      subject: doc.subject ?? "",
      type: typeLabel,
      status: doc.status,
      date: doc.date,
      dueDate: doc.dueDate,
      validUntil: doc.validUntil,
      customerOrderNumber: doc.customerOrderNumber,
      customerOrderDate: doc.customerOrderDate,
      bodyHtml: "",
    },
    customer,
    user: previewUser,
  };
  const { data: brandingRow } = await supabase
    .schema("core")
    .from("company_branding")
    .select("letterhead_footer_html, letterhead_mode")
    .eq("tenant_id", doc.tenantId)
    .maybeSingle();
  const footerSource =
    (brandingRow as { letterhead_mode?: string | null } | null)?.letterhead_mode === "html"
      ? ((brandingRow as { letterhead_footer_html?: string | null } | null)?.letterhead_footer_html ?? "").trim()
      : "";
  const footerPdf = footerSource
    ? fillLetterheadFooter(footerSource, fillInput, {
        page: '<span class="pageNumber"></span>',
        pages: '<span class="totalPages"></span>',
      })
    : null;

  const filledHtml = renderFinanceDocumentPreviewHtml({
    htmlTemplate: letterhead.htmlTemplate,
    stationeryPdfUrl: letterhead.pdfUrl,
    company,
    document: {
      id: documentId,
      number: doc.number,
      subject: doc.subject ?? "",
      type: typeLabel,
      status: doc.status,
      date: doc.date,
      dueDate: doc.dueDate,
      validUntil: doc.validUntil,
      customerOrderNumber: doc.customerOrderNumber,
      customerOrderDate: doc.customerOrderDate,
      bodyHtml,
    },
    customer,
    user: previewUser,
  });
  // Vorschau: Fußzeile einmal am Ende (das PDF setzt sie auf jede Seite).
  const footerPreview = footerSource
    ? `<footer class="letterhead-footer-preview" style="margin:8mm 10mm 4mm;padding-top:3mm;border-top:1px solid #ddd">${fillLetterheadFooter(footerSource, fillInput, { page: "1", pages: "1" })}</footer>`
    : "";
  const html = footerPreview
    ? filledHtml.includes("</body>")
      ? filledHtml.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${footerPreview}</body>`)
      : filledHtml + footerPreview
    : filledHtml;
  return {
    html,
    pdfHtml: filledHtml,
    footerHtml: footerPdf,
    tenantId: doc.tenantId,
    number: doc.number,
    typeLabel,
    logoUrl: company.branding.logoUrl ?? null,
  };
}

async function loadPreviewDoc(
  supabase: FinanceDb,
  kind: PreviewKind,
  documentId: string,
  labels: {
    customer: string;
    validUntil: string;
    invoiceDate: string;
    dueDate: string;
    orderDate: string;
    customerOrder: string;
    from: string;
    issueDate: string;
    level: string;
    reason: string;
    paymentReminder: string;
    levelValue: (level: number) => string;
    invoiceRef: (number: string, invoiceDate: string) => string;
    date: (value: unknown) => string;
  },
): Promise<PreviewDoc | null> {
  if (kind === "purchase_order") return loadPurchaseOrderDoc(supabase, documentId, labels);
  if (kind === "offer") {
    const { data } = await supabase
      .schema("finance")
      .from("offers")
      .select(
        "id, tenant_id, offer_number, subject, status, currency_code, total_net_minor, total_gross_minor, valid_until, sent_at, created_at, customer_id, legal_entity_id, bank_account_id, company_snapshot, intro_text, closing_text",
      )
      .eq("id", documentId)
      .maybeSingle();
    const row = asRecord(data);
    if (!row) return null;
    return {
      tenantId: String(row.tenant_id),
      number: text(row.offer_number) ?? "",
      subject: text(row.subject),
      status: String(row.status ?? ""),
      currencyCode: text(row.currency_code),
      netMinor: minor(row.total_net_minor),
      grossMinor: minor(row.total_gross_minor),
      customerId: text(row.customer_id),
      legalEntityId: text(row.legal_entity_id),
      bankAccountId: text(row.bank_account_id),
      companySnapshot: row.company_snapshot,
      date: labels.date(row.sent_at ?? row.created_at),
      dueDate: "",
      validUntil: labels.date(row.valid_until),
      meta: [{ label: labels.validUntil, value: labels.date(row.valid_until) }],
      lines: await loadLines(supabase, "offer_items", "offer_id", documentId, (amount) => String(amount)),
      introText: (row.intro_text as string | null | undefined) ?? null,
      closingText: (row.closing_text as string | null | undefined) ?? null,
    };
  }

  if (kind === "invoice") {
    const { data } = await supabase
      .schema("finance")
      .from("invoices")
      .select(
        "id, tenant_id, invoice_number, subject, status, currency_code, total_net_minor, total_gross_minor, invoice_date, due_date, customer_id, legal_entity_id, intro_text, closing_text",
      )
      .eq("id", documentId)
      .maybeSingle();
    const row = asRecord(data);
    if (!row) return null;
    return {
      tenantId: String(row.tenant_id),
      number: text(row.invoice_number) ?? "",
      subject: text(row.subject),
      status: String(row.status ?? ""),
      currencyCode: text(row.currency_code),
      netMinor: minor(row.total_net_minor),
      grossMinor: minor(row.total_gross_minor),
      customerId: text(row.customer_id),
      legalEntityId: text(row.legal_entity_id),
      bankAccountId: null,
      companySnapshot: null,
      date: labels.date(row.invoice_date),
      dueDate: labels.date(row.due_date),
      validUntil: "",
      meta: [
        { label: labels.invoiceDate, value: labels.date(row.invoice_date) },
        { label: labels.dueDate, value: labels.date(row.due_date), role: "due" as const },
      ],
      lines: await loadLines(supabase, "invoice_items", "invoice_id", documentId, (amount) => String(amount)),
      introText: (row.intro_text as string | null | undefined) ?? null,
      closingText: (row.closing_text as string | null | undefined) ?? null,
    };
  }

  if (kind === "order") {
    const { data } = await supabase
      .schema("finance")
      .from("orders")
      .select(
        "id, tenant_id, order_number, subject, status, currency_code, total_net_minor, total_gross_minor, order_date, customer_id, legal_entity_id, company_snapshot, customers(name), intro_text, closing_text, customer_order_number, customer_order_date",
      )
      .eq("id", documentId)
      .maybeSingle();
    const row = asRecord(data);
    if (!row) return null;
    return {
      tenantId: String(row.tenant_id),
      number: text(row.order_number) ?? "",
      subject: text(row.subject),
      status: String(row.status ?? ""),
      currencyCode: text(row.currency_code),
      netMinor: minor(row.total_net_minor),
      grossMinor: minor(row.total_gross_minor),
      customerId: text(row.customer_id),
      legalEntityId: text(row.legal_entity_id),
      bankAccountId: null,
      companySnapshot: row.company_snapshot,
      date: labels.date(row.order_date),
      dueDate: "",
      validUntil: "",
      meta: [
        { label: labels.orderDate, value: labels.date(row.order_date) },
        // „Ihre Bestellung Nr. … vom …“: Konzernkunden brauchen ihre Bestellnummer auf der AB.
        ...(text(row.customer_order_number)
          ? [
              {
                label: labels.customerOrder,
                value: [text(row.customer_order_number), row.customer_order_date ? `${labels.from} ${labels.date(row.customer_order_date)}` : ""]
                  .filter(Boolean)
                  .join(" "),
              },
            ]
          : []),
      ],
      customerOrderNumber: text(row.customer_order_number) ?? "",
      customerOrderDate: labels.date(row.customer_order_date),
      lines: await loadLines(supabase, "order_items", "order_id", documentId, (amount) => String(amount)),
      introText: (row.intro_text as string | null | undefined) ?? null,
      closingText: (row.closing_text as string | null | undefined) ?? null,
    };
  }

  if (kind === "credit_note") {
    const { data } = await supabase
      .schema("finance")
      .from("credit_notes")
      .select(
        "id, tenant_id, credit_note_number, status, currency_code, total_net_minor, total_gross_minor, issue_date, reason, customer_id, legal_entity_id, company_snapshot",
      )
      .eq("id", documentId)
      .maybeSingle();
    const row = asRecord(data);
    if (!row) return null;
    return {
      tenantId: String(row.tenant_id),
      number: text(row.credit_note_number) ?? "",
      subject: text(row.reason),
      status: String(row.status ?? ""),
      currencyCode: text(row.currency_code),
      netMinor: minor(row.total_net_minor),
      grossMinor: minor(row.total_gross_minor),
      customerId: text(row.customer_id),
      legalEntityId: text(row.legal_entity_id),
      bankAccountId: null,
      companySnapshot: row.company_snapshot,
      date: labels.date(row.issue_date),
      dueDate: "",
      validUntil: "",
      meta: [
        { label: labels.issueDate, value: labels.date(row.issue_date) },
        { label: labels.reason, value: text(row.reason) ?? "" },
      ],
      lines: [],
    };
  }

  const { data } = await supabase
    .schema("finance")
    .from("dunning_notices")
    .select(
      "id, tenant_id, dunning_number, status, currency_code, outstanding_amount_minor, fee_amount_minor, due_date, issue_date, dunning_level, customer_id, legal_entity_id, company_snapshot, invoice_id",
    )
    .eq("id", documentId)
    .maybeSingle();
  const row = asRecord(data);
  if (!row) return null;
  const outstanding = minor(row.outstanding_amount_minor);
  const fee = minor(row.fee_amount_minor);
  const level = Number(row.dunning_level ?? 1);
  // Bezug auf die gemahnte Rechnung als Betreff („Rechnung RE-… vom …“).
  let invoiceSubject: string | null = null;
  if (text(row.invoice_id)) {
    const { data: inv } = await supabase
      .schema("finance")
      .from("invoices")
      .select("invoice_number, invoice_date")
      .eq("id", String(row.invoice_id))
      .maybeSingle();
    const invRow = asRecord(inv);
    if (invRow && text(invRow.invoice_number)) {
      invoiceSubject = labels.invoiceRef(String(invRow.invoice_number), labels.date(invRow.invoice_date));
    }
  }
  return {
    typeLabel: level === 0 ? labels.paymentReminder : undefined,
    tenantId: String(row.tenant_id),
    number: text(row.dunning_number) ?? "",
    subject: invoiceSubject,
    status: String(row.status ?? ""),
    currencyCode: text(row.currency_code),
    netMinor: outstanding,
    grossMinor: outstanding + fee,
    customerId: text(row.customer_id),
    legalEntityId: text(row.legal_entity_id),
    bankAccountId: null,
    companySnapshot: row.company_snapshot,
    date: labels.date(row.issue_date),
    dueDate: labels.date(row.due_date),
    validUntil: "",
    meta: [
      { label: labels.level, value: labels.levelValue(level) },
      { label: labels.issueDate, value: labels.date(row.issue_date) },
      { label: labels.dueDate, value: labels.date(row.due_date), role: "due" as const },
    ],
    lines: [],
  };
}


/** Einkauf: Bestellung an einen Lieferanten mit Positionen (Steuersatz je Position). */
async function loadPurchaseOrderDoc(
  supabase: FinanceDb,
  documentId: string,
  labels: { orderDate: string; date: (value: unknown) => string },
): Promise<PreviewDoc | null> {
  const finance = supabase.schema("finance");
  const [{ data }, { data: items }] = await Promise.all([
    finance
      .from("purchase_orders")
      .select(
        "id, tenant_id, po_number, vendor_id, status, order_date, delivery_date, currency_code, subject, intro_text, closing_text, total_net_minor, total_gross_minor, legal_entity_id",
      )
      .eq("id", documentId)
      .maybeSingle(),
    finance
      .from("purchase_order_items")
      .select("title, description, quantity, unit, unit_price_minor, total_net_minor, position")
      .eq("purchase_order_id", documentId)
      .order("position", { ascending: true }),
  ]);
  const row = asRecord(data);
  if (!row) return null;
  const lines: FinancePreviewLine[] = ((items ?? []) as Record<string, unknown>[]).map((item) => ({
    type: "item",
    description: text(item.title) || text(item.description) || "—",
    details: text(item.title) && text(item.description) ? (text(item.description) ?? "") : "",
    quantity: String(item.quantity ?? ""),
    unit: text(item.unit) ?? "",
    // Wie loadLines: Rohwerte in Minor-Einheiten, das Formatieren macht der Aufrufer.
    unitPrice: String(minor(item.unit_price_minor)),
    lineTotal: String(minor(item.total_net_minor)),
  }));
  return {
    vendorId: text(row.vendor_id),
    tenantId: String(row.tenant_id),
    number: text(row.po_number) ?? "",
    subject: text(row.subject),
    status: String(row.status ?? ""),
    currencyCode: text(row.currency_code),
    netMinor: minor(row.total_net_minor),
    grossMinor: minor(row.total_gross_minor),
    customerId: null,
    legalEntityId: text(row.legal_entity_id),
    bankAccountId: null,
    companySnapshot: null,
    date: labels.date(row.order_date),
    dueDate: labels.date(row.delivery_date),
    validUntil: "",
    meta: [{ label: labels.orderDate, value: labels.date(row.order_date) }],
    lines,
    introText: text(row.intro_text),
    closingText: text(row.closing_text),
  };
}

/** Lieferant als Empfänger (gleiche Form wie loadCustomer). */
async function loadVendorParty(supabase: FinanceDb, vendorId: string, locale = "de-DE"): Promise<FinancePreviewCustomer> {
  const empty: FinancePreviewCustomer = { name: "", legalName: "", vatId: "", taxNumber: "", paymentTerms: "", addressLines: [] };
  const [{ data }, { data: addresses }, { data: contacts }] = await Promise.all([
    supabase
      .schema("finance")
      .from("vendors")
      .select("name, legal_name, vat_id, tax_number, payment_terms, vendor_number")
      .eq("id", vendorId)
      .maybeSingle(),
    supabase
      .schema("core")
      .from("addresses")
      .select("type, street, street2, postal_code, city, country_code")
      .eq("entity_type", "vendor")
      .eq("entity_id", vendorId),
    supabase
      .schema("finance")
      .from("vendor_contacts")
      .select("name, salutation, first_name, last_name, is_primary")
      .eq("vendor_id", vendorId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(1),
  ]);
  if (!data) return empty;
  const row = data as Record<string, unknown>;
  const addressRows = (addresses ?? []) as Record<string, unknown>[];
  const address =
    addressRows.find((item) => item.type === "billing") ??
    addressRows.find((item) => item.type === "main") ??
    addressRows[0] ??
    null;
  const street = address ? [text(address.street), text(address.street2)].filter(Boolean).join(", ") : "";
  const postalCode = address ? (text(address.postal_code) ?? "") : "";
  const city = address ? (text(address.city) ?? "") : "";
  const country = address ? countryName(text(address.country_code), locale) : "";
  return {
    name: text(row.name) ?? "",
    legalName: text(row.legal_name) ?? "",
    vatId: text(row.vat_id) ?? "",
    taxNumber: text(row.tax_number) ?? "",
    paymentTerms: text(row.payment_terms) ?? "",
    partyNumber: text(row.vendor_number) ?? "",
    addressLines: [street, [postalCode, city].filter(Boolean).join(" "), country].filter(Boolean),
    street,
    postalCode,
    city,
    country,
    contact: contactLine(((contacts ?? [])[0] as Record<string, unknown> | undefined) ?? null),
  };
}
