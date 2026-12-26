import type { CompanySnapshot } from "@/lib/company/snapshot";
import {
  percentFromTaxRateBps,
  resolveTaxCategoryCode,
  resolveUnitCode,
} from "./en16931-codes";

export class EInvoiceMappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EInvoiceMappingError";
  }
}

export type FinanceEInvoiceItem = {
  position?: number | null;
  title?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  unit_price_cents?: number | null;
  tax_rate_bps: number;
  unit_code?: string | null;
  tax_category_code?: string | null;
};

export type FinanceEInvoiceCustomer = {
  name: string;
  legal_name?: string | null;
  email?: string | null;
  address_line1?: string | null;
  postal_code?: string | null;
  city?: string | null;
  country_code?: string | null;
  vat_id?: string | null;
  buyer_reference?: string | null;
  electronic_address?: string | null;
  electronic_address_scheme?: string | null;
  customer_number?: string | null;
};

export type FinanceEInvoiceSource = {
  invoice_number: string | null;
  issue_date: string | null;
  due_date?: string | null;
  currency_code: string;
  subject?: string | null;
  buyer_reference?: string | null;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  snapshot: CompanySnapshot;
  customer: FinanceEInvoiceCustomer;
  items: FinanceEInvoiceItem[];
};

type MoneyFields = {
  amount: string;
  currencyAttr: string;
};

type UblTaxScheme = {
  "cbc:CompanyID": string;
  "cac:TaxScheme": { "cbc:ID": string };
};

type UblParty = {
  "cbc:EndpointID"?: string;
  "cbc:EndpointID@schemeID"?: string;
  "cac:PartyName": { "cbc:Name": string };
  "cac:PostalAddress": {
    "cbc:StreetName"?: string;
    "cbc:CityName"?: string;
    "cbc:PostalZone"?: string;
    "cac:Country": { "cbc:IdentificationCode": string };
  };
  "cac:PartyTaxScheme"?: UblTaxScheme | UblTaxScheme[];
  "cac:PartyLegalEntity": { "cbc:RegistrationName": string };
  "cac:Contact"?: { "cbc:ElectronicMail": string };
};

export type EInvoiceUblDocument = {
  "ubl:Invoice": {
    "cbc:ID": string;
    "cbc:IssueDate": string;
    "cbc:DueDate"?: string;
    "cbc:InvoiceTypeCode": string;
    "cbc:Note"?: string[];
    "cbc:DocumentCurrencyCode": string;
    "cbc:BuyerReference": string;
    "cac:AccountingSupplierParty": { "cac:Party": UblParty };
    "cac:AccountingCustomerParty": { "cac:Party": UblParty };
    "cac:PaymentMeans": Array<{
      "cbc:PaymentMeansCode": string;
      "cbc:PaymentID"?: string;
      "cac:PayeeFinancialAccount"?: {
        "cbc:ID": string;
        "cbc:Name"?: string;
        "cac:FinancialInstitutionBranch"?: { "cbc:ID": string };
      };
    }>;
    "cac:TaxTotal": Array<{
      "cbc:TaxAmount": string;
      "cbc:TaxAmount@currencyID": string;
      "cac:TaxSubtotal": Array<{
        "cbc:TaxableAmount": string;
        "cbc:TaxableAmount@currencyID": string;
        "cbc:TaxAmount": string;
        "cbc:TaxAmount@currencyID": string;
        "cac:TaxCategory": {
          "cbc:ID": string;
          "cbc:Percent": string;
          "cac:TaxScheme": { "cbc:ID": string };
        };
      }>;
    }>;
    "cac:LegalMonetaryTotal": {
      "cbc:LineExtensionAmount": string;
      "cbc:LineExtensionAmount@currencyID": string;
      "cbc:TaxExclusiveAmount": string;
      "cbc:TaxExclusiveAmount@currencyID": string;
      "cbc:TaxInclusiveAmount": string;
      "cbc:TaxInclusiveAmount@currencyID": string;
      "cbc:PayableAmount": string;
      "cbc:PayableAmount@currencyID": string;
    };
    "cac:InvoiceLine": Array<{
      "cbc:ID": string;
      "cbc:InvoicedQuantity": string;
      "cbc:InvoicedQuantity@unitCode": string;
      "cbc:LineExtensionAmount": string;
      "cbc:LineExtensionAmount@currencyID": string;
      "cac:Item": {
        "cbc:Name": string;
        "cbc:Description"?: string;
        "cac:ClassifiedTaxCategory": {
          "cbc:ID": string;
          "cbc:Percent": string;
          "cac:TaxScheme": { "cbc:ID": string };
        };
      };
      "cac:Price": {
        "cbc:PriceAmount": string;
        "cbc:PriceAmount@currencyID": string;
      };
    }>;
  };
};

function money(cents: number): string {
  return (cents / 100).toFixed(2);
}

function moneyFields(cents: number, currency: string): MoneyFields {
  return { amount: money(cents), currencyAttr: currency };
}

function lineNetCents(item: FinanceEInvoiceItem): number {
  const unit = item.unit_price_cents ?? Math.round(Number(item.unit_price) * 100);
  return Math.round(Number(item.quantity) * unit);
}

function lineUnitPriceCents(item: FinanceEInvoiceItem): number {
  return item.unit_price_cents ?? Math.round(Number(item.unit_price) * 100);
}

function quantityString(quantity: number): string {
  const n = Number(quantity);
  return Number.isInteger(n) ? String(n) : String(n);
}

function streetFromHq(snapshot: CompanySnapshot): string | undefined {
  const street = [snapshot.hq.street, snapshot.hq.houseNo].filter(Boolean).join(" ").trim();
  return street || undefined;
}

function firstNonEmpty(...values: Array<string | null | undefined>): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
}

function partyTaxScheme(
  vatId: string | null | undefined,
  asArray: boolean,
): UblParty["cac:PartyTaxScheme"] {
  const id = vatId?.replace(/\s+/g, "") ?? "";
  if (!id) return undefined;
  const scheme: UblTaxScheme = { "cbc:CompanyID": id, "cac:TaxScheme": { "cbc:ID": "VAT" } };
  return asArray ? [scheme] : scheme;
}

function buildParty(input: {
  name: string;
  registrationName: string;
  email?: string | null;
  electronicAddress?: string | null;
  electronicAddressScheme?: string | null;
  street?: string | null;
  city?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  vatId?: string | null;
  taxSchemeAsArray: boolean;
}): UblParty {
  const endpoint = firstNonEmpty(input.electronicAddress, input.email);
  const country = firstNonEmpty(input.countryCode) ?? "DE";
  const party: UblParty = {
    "cac:PartyName": { "cbc:Name": input.name },
    "cac:PostalAddress": {
      "cac:Country": { "cbc:IdentificationCode": country },
    },
    "cac:PartyLegalEntity": { "cbc:RegistrationName": input.registrationName },
  };
  if (input.street?.trim()) party["cac:PostalAddress"]["cbc:StreetName"] = input.street.trim();
  if (input.city?.trim()) party["cac:PostalAddress"]["cbc:CityName"] = input.city.trim();
  if (input.postalCode?.trim()) party["cac:PostalAddress"]["cbc:PostalZone"] = input.postalCode.trim();
  if (endpoint) {
    party["cbc:EndpointID"] = endpoint;
    party["cbc:EndpointID@schemeID"] = firstNonEmpty(input.electronicAddressScheme) ?? "EM";
  }
  const tax = partyTaxScheme(input.vatId, input.taxSchemeAsArray);
  if (tax) party["cac:PartyTaxScheme"] = tax;
  if (input.email?.trim()) party["cac:Contact"] = { "cbc:ElectronicMail": input.email.trim() };
  return party;
}

export function mapFinanceInvoiceToEInvoice(source: FinanceEInvoiceSource): EInvoiceUblDocument {
  const invoiceNumber = source.invoice_number?.trim();
  if (!invoiceNumber) throw new EInvoiceMappingError("invoice_number is required");
  if (!source.items.length) throw new EInvoiceMappingError("items are required");

  const issueDate = source.issue_date?.slice(0, 10);
  if (!issueDate) throw new EInvoiceMappingError("issue_date is required");

  const currency = source.currency_code?.trim() || "EUR";
  const snapshot = source.snapshot;
  const sellerName =
    firstNonEmpty(snapshot.legalEntity.name, snapshot.identity.displayName, snapshot.identity.companyName) ??
    "Seller";
  const sellerVat = firstNonEmpty(snapshot.taxes.vatId, snapshot.legalEntity.vatId);
  const buyerName = firstNonEmpty(source.customer.legal_name, source.customer.name) ?? "Buyer";
  const buyerReference =
    firstNonEmpty(
      source.buyer_reference,
      source.customer.buyer_reference,
      source.customer.customer_number,
      invoiceNumber,
    ) ?? "NA";

  const lines = source.items.map((item, index) => {
    const netCents = lineNetCents(item);
    const taxRateBps = item.tax_rate_bps ?? 0;
    const category = resolveTaxCategoryCode({ taxRateBps, explicit: item.tax_category_code });
    const percent = percentFromTaxRateBps(taxRateBps);
    const unitCode = resolveUnitCode(item.unit_code);
    const name = firstNonEmpty(item.title, item.description) ?? `Item ${index + 1}`;
    const unitCents = lineUnitPriceCents(item);
    return {
      netCents,
      category,
      percent,
      ubl: {
        "cbc:ID": String(item.position ?? index + 1),
        "cbc:InvoicedQuantity": quantityString(item.quantity),
        "cbc:InvoicedQuantity@unitCode": unitCode,
        "cbc:LineExtensionAmount": money(netCents),
        "cbc:LineExtensionAmount@currencyID": currency,
        "cac:Item": {
          "cbc:Name": name,
          ...(item.description?.trim() && item.description.trim() !== name
            ? { "cbc:Description": item.description.trim() }
            : {}),
          "cac:ClassifiedTaxCategory": {
            "cbc:ID": category,
            "cbc:Percent": percent,
            "cac:TaxScheme": { "cbc:ID": "VAT" },
          },
        },
        "cac:Price": {
          "cbc:PriceAmount": money(unitCents),
          "cbc:PriceAmount@currencyID": currency,
        },
      },
    };
  });

  const subtotals = new Map<string, { category: string; percent: string; taxableCents: number; taxCents: number }>();
  for (const line of lines) {
    const taxCents = Math.round((line.netCents * Number(line.percent)) / 100);
    const key = `${line.category}:${line.percent}`;
    const existing = subtotals.get(key) ?? {
      category: line.category,
      percent: line.percent,
      taxableCents: 0,
      taxCents: 0,
    };
    existing.taxableCents += line.netCents;
    existing.taxCents += taxCents;
    subtotals.set(key, existing);
  }

  const lineExtensionCents = lines.reduce((sum, line) => sum + line.netCents, 0);
  const taxExclusive = moneyFields(source.subtotal_cents || lineExtensionCents, currency);
  const taxInclusive = moneyFields(source.total_cents || lineExtensionCents + source.tax_cents, currency);
  const payable = moneyFields(source.total_cents || lineExtensionCents + source.tax_cents, currency);
  const taxAmount = moneyFields(source.tax_cents, currency);

  const paymentAccount = snapshot.bank.iban
    ? {
        "cbc:ID": snapshot.bank.iban.replace(/\s+/g, ""),
        ...(snapshot.bank.accountHolder ? { "cbc:Name": snapshot.bank.accountHolder } : {}),
        ...(snapshot.bank.bic
          ? { "cac:FinancialInstitutionBranch": { "cbc:ID": snapshot.bank.bic.replace(/\s+/g, "") } }
          : {}),
      }
    : undefined;

  const invoice: EInvoiceUblDocument["ubl:Invoice"] = {
    "cbc:ID": invoiceNumber,
    "cbc:IssueDate": issueDate,
    "cbc:InvoiceTypeCode": "380",
    "cbc:DocumentCurrencyCode": currency,
    "cbc:BuyerReference": buyerReference,
    "cac:AccountingSupplierParty": {
      "cac:Party": buildParty({
        name: firstNonEmpty(snapshot.identity.displayName, snapshot.identity.companyName, sellerName) ?? sellerName,
        registrationName: sellerName,
        email: snapshot.identity.email,
        street: streetFromHq(snapshot),
        city: snapshot.hq.city,
        postalCode: snapshot.hq.postalCode,
        countryCode: snapshot.hq.countryCode,
        vatId: sellerVat,
        taxSchemeAsArray: true,
      }),
    },
    "cac:AccountingCustomerParty": {
      "cac:Party": buildParty({
        name: firstNonEmpty(source.customer.name, buyerName) ?? buyerName,
        registrationName: buyerName,
        email: source.customer.email,
        electronicAddress: source.customer.electronic_address,
        electronicAddressScheme: source.customer.electronic_address_scheme,
        street: source.customer.address_line1,
        city: source.customer.city,
        postalCode: source.customer.postal_code,
        countryCode: source.customer.country_code,
        vatId: source.customer.vat_id,
        taxSchemeAsArray: false,
      }),
    },
    "cac:PaymentMeans": [
      {
        "cbc:PaymentMeansCode": "30",
        "cbc:PaymentID": invoiceNumber,
        ...(paymentAccount ? { "cac:PayeeFinancialAccount": paymentAccount } : {}),
      },
    ],
    "cac:TaxTotal": [
      {
        "cbc:TaxAmount": taxAmount.amount,
        "cbc:TaxAmount@currencyID": taxAmount.currencyAttr,
        "cac:TaxSubtotal": [...subtotals.values()].map((group) => ({
          "cbc:TaxableAmount": money(group.taxableCents),
          "cbc:TaxableAmount@currencyID": currency,
          "cbc:TaxAmount": money(group.taxCents),
          "cbc:TaxAmount@currencyID": currency,
          "cac:TaxCategory": {
            "cbc:ID": group.category,
            "cbc:Percent": group.percent,
            "cac:TaxScheme": { "cbc:ID": "VAT" },
          },
        })),
      },
    ],
    "cac:LegalMonetaryTotal": {
      "cbc:LineExtensionAmount": money(lineExtensionCents),
      "cbc:LineExtensionAmount@currencyID": currency,
      "cbc:TaxExclusiveAmount": taxExclusive.amount,
      "cbc:TaxExclusiveAmount@currencyID": taxExclusive.currencyAttr,
      "cbc:TaxInclusiveAmount": taxInclusive.amount,
      "cbc:TaxInclusiveAmount@currencyID": taxInclusive.currencyAttr,
      "cbc:PayableAmount": payable.amount,
      "cbc:PayableAmount@currencyID": payable.currencyAttr,
    },
    "cac:InvoiceLine": lines.map((line) => line.ubl),
  };

  if (source.due_date?.slice(0, 10)) {
    invoice["cbc:DueDate"] = source.due_date.slice(0, 10);
  }
  if (source.subject?.trim()) {
    invoice["cbc:Note"] = [source.subject.trim()];
  }

  return { "ubl:Invoice": invoice };
}
