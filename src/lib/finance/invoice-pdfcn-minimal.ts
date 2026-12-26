import type { CompanyDefaultsHq, CompanyDefaultsIdentity } from "@/lib/company/defaults";
import { invoiceExportPdfSubjectLine } from "@/lib/finance/finance-document-subject";
import { formatCurrencyRegional, formatDateRegional } from "@/lib/regional";
import type { EffectiveRegionalSettings } from "@/lib/regional/types";

export type InvoicePdfcnMinimalItemInput = {
  title?: string | null;
  description?: string | null;
  quantity?: number | string | null;
  unit_price?: number | string | null;
  unit_price_cents?: number | null;
};

export type InvoicePdfcnMinimalCustomerInput = {
  name: string;
  email?: string | null;
  phone?: string | null;
  address_line1?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country_code?: string | null;
  vat_id?: string | null;
};

export type InvoicePdfcnMinimalView = {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  companyName: string;
  subtitle: string;
  companyAddress: string;
  companyEmail: string;
  billTo: {
    name: string;
    address: string;
    email: string;
    phone: string;
  };
  items: {
    description: string;
    quantity: number;
    unitPriceLabel: string;
    lineTotalLabel: string;
  }[];
  summary: {
    subtotalLabel: string;
    taxLabel: string;
    totalLabel: string;
    /** Steuer je Satz („USt 19 % auf 800,00 €“); ersetzt die eine Steuerzeile, wenn gesetzt. */
    taxLines?: { key: string; value: string }[];
    keys?: { subtotal: string; tax: string; total: string };
  };
  paymentTerms: {
    dueDate: string;
    method: string;
    gst: string;
  };
  notes?: string;
};

function joinAddress(parts: Array<string | null | undefined>): string {
  return parts
    .map((p) => p?.trim() ?? "")
    .filter(Boolean)
    .join(", ");
}

function companyAddressLine(hq: CompanyDefaultsHq): string {
  const street = [hq.street, hq.houseNo].filter(Boolean).join(" ").trim();
  const city = [hq.postalCode, hq.city].filter(Boolean).join(" ").trim();
  return joinAddress([street || null, city || null, hq.countryCode]);
}

function customerAddressLine(customer: InvoicePdfcnMinimalCustomerInput): string {
  const city = [customer.postal_code, customer.city].filter(Boolean).join(" ").trim();
  return joinAddress([customer.address_line1, city || null, customer.country_code]);
}

function itemUnitMinor(item: InvoicePdfcnMinimalItemInput): number {
  if (item.unit_price_cents != null) return Number(item.unit_price_cents);
  return Math.round(Number(item.unit_price ?? 0) * 100);
}

export function mapFinanceInvoiceToPdfcnMinimal(input: {
  regional: EffectiveRegionalSettings;
  currencyCode: string | null | undefined;
  invoiceNumber: string | null | undefined;
  issueDate: string | null | undefined;
  dueDate: string | null | undefined;
  subject: string | null | undefined;
  identity: CompanyDefaultsIdentity;
  hq: CompanyDefaultsHq;
  customer: InvoicePdfcnMinimalCustomerInput | null;
  items: InvoicePdfcnMinimalItemInput[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  /** Steuer je Satz aus den Positionen. */
  taxGroups?: { rateBps: number; netCents: number; taxCents: number }[];
  /** Pflichthinweis (Kleinunternehmer, Reverse Charge …). */
  taxNote?: string | null;
}): InvoicePdfcnMinimalView {
  const money = (minor: number) => formatCurrencyRegional(input.regional, minor, input.currencyCode);
  const german = input.regional.intlLocale.toLowerCase().startsWith("de");
  const keys = german
    ? { subtotal: "Netto", tax: "USt", total: "Gesamt" }
    : { subtotal: "Subtotal", tax: "Tax", total: "Balance Due" };
  const percent = (bps: number) =>
    `${(bps / 100).toLocaleString(input.regional.intlLocale, { maximumFractionDigits: 2 })} %`;
  const taxLines = (input.taxGroups ?? [])
    .filter((g) => g.rateBps > 0)
    .sort((a, b) => b.rateBps - a.rateBps)
    .map((g) => ({
      key: `${keys.tax} ${percent(g.rateBps)} ${german ? "auf" : "on"} ${money(g.netCents)}`,
      value: money(g.taxCents),
    }));
  const notes =
    [invoiceExportPdfSubjectLine(input.subject), input.taxNote?.trim()].filter(Boolean).join(" · ") || undefined;
  const dueDate = formatDateRegional(input.regional, input.dueDate);
  const mappedItems = input.items.map((item) => {
    const quantity = Number(item.quantity ?? 1);
    const unitMinor = itemUnitMinor(item);
    return {
      description: item.description?.trim() || item.title?.trim() || "Item",
      quantity,
      unitPriceLabel: money(unitMinor),
      lineTotalLabel: money(Math.round(unitMinor * quantity)),
    };
  });

  const items =
    mappedItems.length > 0
      ? mappedItems
      : [
          {
            description: "Total",
            quantity: 1,
            unitPriceLabel: money(input.totalCents),
            lineTotalLabel: money(input.totalCents),
          },
        ];

  return {
    invoiceNumber: input.invoiceNumber?.trim() || "(unassigned)",
    invoiceDate: formatDateRegional(input.regional, input.issueDate),
    dueDate,
    companyName: input.identity.displayName?.trim() || input.identity.companyName?.trim() || "",
    subtitle: input.identity.displayName ? input.identity.companyName?.trim() || "" : "",
    companyAddress: companyAddressLine(input.hq),
    companyEmail: input.identity.email?.trim() || "",
    billTo: {
      name: input.customer?.name?.trim() || "—",
      address: input.customer ? customerAddressLine(input.customer) : "",
      email: input.customer?.email?.trim() || "",
      phone: input.customer?.phone?.trim() || "",
    },
    items,
    summary: {
      subtotalLabel: money(input.subtotalCents),
      taxLabel: money(input.taxCents),
      totalLabel: money(input.totalCents),
      taxLines: input.taxGroups ? taxLines : undefined,
      keys,
    },
    paymentTerms: {
      dueDate,
      method: "—",
      gst: input.customer?.vat_id?.trim() || "—",
    },
    notes,
  };
}
