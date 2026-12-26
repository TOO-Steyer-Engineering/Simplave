import { DEFAULT_LETTERHEAD_HTML_TEMPLATE } from "@/lib/company/letterhead-types";
import {
  resolveCompanyVariable,
  type CompanyDefaultsResolvable,
} from "@/lib/company/defaults";
import { interpolateTokens } from "@/lib/templates/interpolate";

export type FinancePreviewLine = {
  /** Zeilenart; fehlt = Position. Bei Zwischensumme steht der Betrag in lineTotal. */
  type?: "item" | "heading" | "text" | "spacer" | "subtotal";
  description: string;
  /** Detailbeschreibung (Langtext) unter der Bezeichnung. */
  details?: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  lineTotal: string;
};

export type FinancePreviewModel = {
  typeLabel: string;
  number: string;
  subject: string | null;
  customerLabel: string;
  customerName: string;
  customerAddress: string[];
  lines: FinancePreviewLine[];
  emptyLinesLabel: string;
  columnLabels: {
    description: string;
    quantity: string;
    unit: string;
    price: string;
    amount: string;
  };
  meta: Array<{ label: string; value: string; role?: "due" }>;
  netLabel: string;
  grossLabel: string;
  net: string;
  gross: string;
  bankLines: string[];
  /** Einleitung über der Tabelle (Klartext, Zeilenumbrüche bleiben). */
  introText?: string;
  /** Schlusstext unter den Summen. */
  closingText?: string;
  subtotalLabel?: string;
};

export type FinancePreviewCustomer = {
  name: string;
  legalName: string;
  vatId: string;
  taxNumber: string;
  paymentTerms: string;
  addressLines: string[];
  street?: string;
  postalCode?: string;
  city?: string;
  country?: string;
  /** Ansprechpartner (Hauptkontakt), z. B. „Herr Mehmet Manis“. */
  contact?: string;
  partyNumber?: string;
};

export type FinancePreviewUser = {
  name: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  personalBlock: string;
};

export type FinancePreviewDocument = {
  id: string;
  number: string;
  subject: string;
  type: string;
  status: string;
  bodyHtml: string;
  /** Belegdatum. Beim Angebot das Versand- oder Erstelldatum. */
  date?: string;
  /** Zahlbar bis. Nur Rechnung und Mahnung, sonst leer. */
  dueDate?: string;
  /** Gültig bis. Nur Angebot, sonst leer. */
  validUntil?: string;
  /** Bestellnummer und -datum des Kunden. Nur Auftragsbestätigung, sonst leer. */
  customerOrderNumber?: string;
  customerOrderDate?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function numberCell(value: string): string {
  return `<td class="number" style="white-space:nowrap">${escapeHtml(value)}</td>`;
}

export function buildFinanceDocumentBodyHtml(model: FinancePreviewModel): string {
  const heading = `${model.typeLabel} ${model.number}`.trim();
  const recipient = [model.customerName, ...model.customerAddress].map((line) => line.trim()).filter(Boolean);
  const recipientHtml =
    recipient.length > 0
      ? `<div class="recipient">${recipient
          .map((line, index) => (index === 0 ? `<strong>${escapeHtml(line)}</strong>` : escapeHtml(line)))
          .join("<br />")}</div>`
      : "";
  const subject = model.subject?.trim() ? `<p>${escapeHtml(model.subject.trim())}</p>` : "";
  const metaRows = (role: "due" | "other") =>
    model.meta
      .filter((row) => row.value.trim() && (role === "due" ? row.role === "due" : row.role !== "due"))
      .map((row) => `<div><span>${escapeHtml(row.label)}</span> <span>${escapeHtml(row.value)}</span></div>`)
      .join("");
  const dueMeta = metaRows("due");
  const otherMeta = metaRows("other");
  const meta = `${dueMeta ? `<div class="invoice-meta">${dueMeta}</div>` : ""}${otherMeta ? `<div class="document-meta">${otherMeta}</div>` : ""}`;
  const lines =
    model.lines.length === 0
      ? `<p>${escapeHtml(model.emptyLinesLabel)}</p>`
      : `<table>
          <thead>
            <tr>
              <th>${escapeHtml(model.columnLabels.description)}</th>
              <th class="number">${escapeHtml(model.columnLabels.quantity)}</th>
              <th>${escapeHtml(model.columnLabels.unit)}</th>
              <th class="number">${escapeHtml(model.columnLabels.price)}</th>
              <th class="amount">${escapeHtml(model.columnLabels.amount)}</th>
            </tr>
          </thead>
          <tbody>
            ${model.lines
              .map((line) => {
                if (line.type === "heading") {
                  return `<tr class="line-heading"><td colspan="5" style="font-weight:700;padding-top:3mm">${escapeHtml(line.description)}</td></tr>`;
                }
                if (line.type === "text") {
                  return `<tr class="line-text"><td colspan="5" style="white-space:pre-line">${escapeHtml(line.description)}</td></tr>`;
                }
                if (line.type === "spacer") {
                  return `<tr class="line-spacer"><td colspan="5" style="height:5mm;border-bottom:0"></td></tr>`;
                }
                if (line.type === "subtotal") {
                  return `<tr class="line-subtotal"><td colspan="4" style="text-align:right;font-weight:700">${escapeHtml(line.description || model.subtotalLabel || "")}</td><td class="amount" style="white-space:nowrap;font-weight:700">${escapeHtml(line.lineTotal)}</td></tr>`;
                }
                return `<tr><td>${escapeHtml(line.description)}${line.details ? `<div class="line-details" style="margin-top:2px;font-size:0.9em;color:#555">${escapeHtml(line.details).replace(/\n/g, "<br>")}</div>` : ""}</td>${numberCell(line.quantity)}<td>${escapeHtml(line.unit)}</td>${numberCell(line.unitPrice)}<td class="amount" style="white-space:nowrap">${escapeHtml(line.lineTotal)}</td></tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
  const totals = `<table class="totals">
      <tr><td>${escapeHtml(model.netLabel)}</td><td class="amount">${escapeHtml(model.net)}</td></tr>
      <tr><td>${escapeHtml(model.grossLabel)}</td><td class="amount">${escapeHtml(model.gross)}</td></tr>
    </table>`;
  // Bankblock steht immer als letztes Element (auch leer): Briefpapiere blenden „letztes Element“ aus.
  const bank = `<p class="bank-details">${model.bankLines.map((line) => escapeHtml(line)).join("<br />")}</p>`;
  const textBlock = (cls: string, text: string | undefined, margin: string) =>
    text?.trim()
      ? `<div class="${cls}" style="margin:${margin};white-space:pre-line">${escapeHtml(text.trim())}</div>`
      : "";
  const intro = textBlock("intro-text", model.introText, "4mm 0");
  const closing = textBlock("closing-text", model.closingText, "4mm 0 6mm");

  return `${recipientHtml}<h1>${escapeHtml(heading)}</h1>${subject}${meta}${intro}${lines}${totals}${closing}${bank}`;
}

function companyAddressLine(company: CompanyDefaultsResolvable): string {
  const street = [company.hq.street, company.hq.houseNo].filter(Boolean).join(" ").trim();
  return street;
}

const EMPTY_PREVIEW_USER: FinancePreviewUser = {
  name: "",
  email: "",
  phone: "",
  jobTitle: "",
  department: "",
  personalBlock: "",
};

function resolvePreviewToken(
  key: string,
  company: CompanyDefaultsResolvable,
  document: FinancePreviewDocument,
  customer: FinancePreviewCustomer,
  user: FinancePreviewUser,
): string {
  if (key === "document.body") return document.bodyHtml;
  if (key === "document.id") return escapeHtml(document.id);
  if (key === "document.number") return escapeHtml(document.number);
  if (key === "document.subject") return escapeHtml(document.subject);
  if (key === "document.type") return escapeHtml(document.type);
  if (key === "document.status") return escapeHtml(document.status);
  if (key === "document.date") return escapeHtml(document.date ?? "");
  if (key === "document.dueDate") return escapeHtml(document.dueDate ?? "");
  if (key === "document.validUntil") return escapeHtml(document.validUntil ?? "");
  if (key === "document.customerOrderNumber") return escapeHtml(document.customerOrderNumber ?? "");
  if (key === "document.customerOrderDate") return escapeHtml(document.customerOrderDate ?? "");
  if (key === "customer.name") return escapeHtml(customer.name);
  if (key === "customer.number" || key === "customer.partyNumber") return escapeHtml(customer.partyNumber ?? "");
  if (key === "customer.legalName") return escapeHtml(customer.legalName);
  if (key === "customer.vatId" || key === "customer.tax.vat") return escapeHtml(customer.vatId);
  if (key === "customer.taxNumber" || key === "customer.tax.tax_number") return escapeHtml(customer.taxNumber);
  if (key === "customer.paymentTerms") return escapeHtml(customer.paymentTerms);
  if (key === "customer.street") return escapeHtml(customer.street ?? customer.addressLines[0] ?? "");
  if (key === "customer.zip") return escapeHtml(customer.postalCode ?? "");
  if (key === "customer.city") return escapeHtml(customer.city ?? "");
  if (key === "customer.country") return escapeHtml(customer.country ?? "");
  if (key === "customer.contact") return escapeHtml(customer.contact ?? "");
  if (key === "company.display_name") {
    return escapeHtml(resolveCompanyVariable("company.displayName", company));
  }
  if (key === "company.address_line1" || key === "company.address") {
    return escapeHtml(companyAddressLine(company));
  }
  if (key === "company.postal_code" || key === "company.zip") {
    return escapeHtml(company.hq.postalCode ?? "");
  }
  if (key === "company.city") return escapeHtml(company.hq.city ?? "");
  if (key === "company.street") return escapeHtml(companyAddressLine(company));
  if (key === "company.country") return escapeHtml(company.hq.countryCode ?? "");
  if (key === "company.legalForm") {
    return escapeHtml(company.legalEntity.legalFormOther || company.legalEntity.legalFormCode || "");
  }
  if (key === "company.register") return escapeHtml(company.legalEntity.commercialRegister ?? "");
  if (key === "company.registrationNo") {
    return escapeHtml(company.legalEntity.registrationNo || company.legalEntity.commercialRegister || "");
  }
  if (key === "user.name") return escapeHtml(user.name);
  if (key === "user.email") return escapeHtml(user.email);
  if (key === "user.phone") return escapeHtml(user.phone);
  if (key === "user.jobTitle") return escapeHtml(user.jobTitle);
  if (key === "user.department") return escapeHtml(user.department);
  if (key === "personal.block") return user.personalBlock;
  if (key === "company.vatId") return escapeHtml(company.legalEntity.vatId ?? "");
  if (key === "company.businessId") return escapeHtml(company.legalEntity.businessId ?? "");
  if (key === "brand.primaryColor") {
    return escapeHtml(resolveCompanyVariable("company.branding.primaryColor", company));
  }
  return escapeHtml(resolveCompanyVariable(key, company));
}

const LETTERHEAD_SETTINGS_DOCUMENT = {
  id: "00000000-0000-0000-0000-000000000001",
  number: "ANG-0001",
  subject: "Beispielbetreff",
  type: "Angebot",
  status: "Entwurf",
  date: "09.10.2026",
  dueDate: "",
  validUntil: "31.12.2026",
};

const LETTERHEAD_SETTINGS_CUSTOMER: FinancePreviewCustomer = {
  name: "Beispielkunde GmbH",
  legalName: "Beispielkunde GmbH",
  vatId: "DE123456789",
  taxNumber: "",
  paymentTerms: "14 Tage",
  partyNumber: "K-10042",
  addressLines: ["Musterstraße 1", "10115 Berlin", "DE"],
  street: "Musterstraße 1",
  postalCode: "10115",
  city: "Berlin",
  country: "Deutschland",
  contact: "Frau Erika Muster",
};

/** Einstellungsvorschau: ein Beispielangebot, keine Variablentabelle. Die Platzhalter stehen neben dem Editor. */
export function letterheadSettingsPreviewParts(input: {
  company: CompanyDefaultsResolvable;
  user?: FinancePreviewUser;
}): { document: FinancePreviewDocument; customer: FinancePreviewCustomer } {
  void input.user;
  const document: FinancePreviewDocument = { ...LETTERHEAD_SETTINGS_DOCUMENT, bodyHtml: "" };
  const bodyHtml = buildFinanceDocumentBodyHtml({
    typeLabel: document.type,
    number: document.number,
    subject: document.subject,
    customerLabel: "Kunde",
    customerName: LETTERHEAD_SETTINGS_CUSTOMER.name,
    customerAddress: LETTERHEAD_SETTINGS_CUSTOMER.addressLines,
    lines: [
      {
        description: "Beispielposition",
        quantity: "4",
        unit: "h",
        unitPrice: "79,00 €",
        lineTotal: "316,00 €",
      },
    ],
    emptyLinesLabel: "",
    columnLabels: {
      description: "Beschreibung",
      quantity: "Menge",
      unit: "Einheit",
      price: "Stückpreis",
      amount: "Betrag",
    },
    meta: [{ label: "Gültig bis", value: document.validUntil ?? "" }],
    netLabel: "Netto",
    grossLabel: "Brutto",
    net: "316,00 €",
    gross: "316,00 €",
    bankLines: [],
  });
  return {
    document: { ...document, bodyHtml },
    customer: LETTERHEAD_SETTINGS_CUSTOMER,
  };
}

function stationeryFrame(pdfUrl: string, documentHtml: string): string {
  const src = escapeHtml(pdfUrl);
  return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="utf-8" /><title>Vorschau</title></head>
<body style="margin:0;background:#f3f4f6">
  <p style="font:12px system-ui,sans-serif;padding:12px 16px;margin:0">Briefpapier</p>
  <iframe src="${src}" title="Briefpapier" style="display:block;width:210mm;height:297mm;margin:0 auto 16px;border:0;background:#fff"></iframe>
  ${documentHtml}
</body>
</html>`;
}

/** Festes „Invoice“ in der Vorlage wird zur Belegart, damit Angebot und Rechnung dieselbe HTML-Datei nutzen. */
function documentTypeLabel(template: string): string {
  return template
    .replace(/(<div\s+class="document-label">)\s*Invoice\s*(<\/div>)/i, "$1{{document.type}}$2")
    .replace(
      /(<div\s+class="invoice-title">)\s*invoice\s*\/\s*Счет\s*(<\/div>)/i,
      "$1{{document.type}}$2",
    )
    .replace(/(<title>)\s*Invoice\b/i, "$1{{document.type}}");
}

const PAGE_TOKEN = "\u0000PAGE\u0000";
const PAGES_TOKEN = "\u0000PAGES\u0000";

/**
 * Fußzeile des Briefpapiers füllen: dieselben Platzhalter wie im Briefpapier, dazu
 * {{page}} und {{pages}} (im PDF Seitenzähler, in der Vorschau `pageText`/`pagesText`).
 */
export function fillLetterheadFooter(
  html: string,
  input: {
    company: CompanyDefaultsResolvable;
    document: FinancePreviewDocument;
    customer: FinancePreviewCustomer;
    user?: FinancePreviewUser;
  },
  pages: { page: string; pages: string },
): string {
  const protectedHtml = html.replace(/\{\{\s*page\s*\}\}/gi, PAGE_TOKEN).replace(/\{\{\s*pages\s*\}\}/gi, PAGES_TOKEN);
  const user = input.user ?? EMPTY_PREVIEW_USER;
  return interpolateTokens(protectedHtml, (key) =>
    resolvePreviewToken(key, input.company, input.document, input.customer, user),
  )
    .split(PAGE_TOKEN)
    .join(pages.page)
    .split(PAGES_TOKEN)
    .join(pages.pages);
}

export function renderFinanceDocumentPreviewHtml(input: {
  htmlTemplate: string | null;
  stationeryPdfUrl: string | null;
  company: CompanyDefaultsResolvable;
  document: FinancePreviewDocument;
  customer: FinancePreviewCustomer;
  user?: FinancePreviewUser;
}): string {
  const template = documentTypeLabel(input.htmlTemplate?.trim() || DEFAULT_LETTERHEAD_HTML_TEMPLATE);
  const user = input.user ?? EMPTY_PREVIEW_USER;
  const filled = interpolateTokens(template, (key) =>
    resolvePreviewToken(key, input.company, input.document, input.customer, user),
  );
  if (input.stationeryPdfUrl && !input.htmlTemplate?.trim()) {
    return stationeryFrame(input.stationeryPdfUrl, filled);
  }
  return filled;
}
