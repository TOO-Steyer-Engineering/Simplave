import { describe, expect, it } from "vitest";
import type { CompanyDefaultsResolvable } from "@/lib/company/defaults";
import {
  buildFinanceDocumentBodyHtml,
  letterheadSettingsPreviewParts,
  renderFinanceDocumentPreviewHtml,
} from "@/lib/finance/finance-document-preview";
import {
  financeDocumentAllowsDraftSave,
  financeDocumentDraftStatus,
} from "@/lib/finance/finance-document-draft";

const company: CompanyDefaultsResolvable = {
  identity: {
    companyName: "Mustermann",
    displayName: "Example Company",
    email: "office@example.com",
    phone: null,
    website: null,
    defaultLocale: "de",
  },
  hq: {
    countryCode: "DE",
    postalCode: "10115",
    city: "Berlin",
    street: "Musterweg",
    houseNo: "1",
    locationCode: null,
  },
  legalEntity: {
    id: null,
    name: null,
    legalFormCode: null,
    legalFormOther: null,
    commercialRegister: null,
    vatId: null,
    taxNumber: null,
    eori: null,
    businessId: null,
    otherTaxId: null,
  },
  bank: {
    id: null,
    accountHolder: null,
    iban: null,
    bic: null,
    bankName: null,
    currencyCode: null,
  },
  branding: {
    logoUrl: null,
    primaryColor: null,
    secondaryColor: null,
    accentColor: null,
    useLetterheadPdf: false,
    documentHeader: null,
    documentFooter: null,
  },
};

describe("finance document preview", () => {
  it("füllt Briefpapier mit Belegdaten und maskiert HTML im Kundennamen", () => {
    const bodyHtml = buildFinanceDocumentBodyHtml({
      typeLabel: "Angebot",
      number: "ANG-1",
      subject: "Dach",
      customerLabel: "Kunde",
      customerName: "A & B <script>",
      customerAddress: ["Schloßstrasse 22", "66687 Wadern-Lockweiler", "DE"],
      lines: [],
      emptyLinesLabel: "Keine Positionen",
      columnLabels: { description: "Beschr.", quantity: "Menge", unit: "Einheit", price: "Preis", amount: "Netto" },
      meta: [],
      netLabel: "Netto",
      grossLabel: "Brutto",
      net: "10,00 €",
      gross: "11,90 €",
      bankLines: [],
    });
    const html = renderFinanceDocumentPreviewHtml({
      htmlTemplate: "<p>{{company.display_name}}</p><p>{{company.city}}</p>{{document.body}}",
      stationeryPdfUrl: null,
      company,
      document: {
        id: "doc-1",
        number: "ANG-1",
        subject: "Dach",
        type: "Angebot",
        status: "draft",
        bodyHtml,
      },
      customer: { name: "A & B", legalName: "", vatId: "", taxNumber: "", paymentTerms: "", addressLines: [] },
    });
    expect(html).toContain("Example Company");
    expect(html).toContain("Berlin");
    expect(html).toContain("ANG-1");
    expect(html).toContain("A &amp; B &lt;script&gt;");
    expect(html).toContain("Schloßstrasse 22");
    expect(html).toContain("66687 Wadern-Lockweiler");
    expect(html).not.toContain("<script>");
    expect(html).toContain('class="totals"');
  });

  it("setzt die Belegart statt des festen Invoice und füllt den Kontakt", () => {
    const html = renderFinanceDocumentPreviewHtml({
      htmlTemplate:
        '<div class="document-label">Invoice</div><span>{{user.name}}</span><span>{{user.email}}</span><span>{{user.phone}}</span>{{document.body}}',
      stationeryPdfUrl: null,
      company,
      document: {
        id: "doc-1",
        number: "ANG-1",
        subject: "",
        type: "Angebot",
        status: "draft",
        bodyHtml: "<p>Inhalt</p>",
      },
      customer: { name: "", legalName: "", vatId: "", taxNumber: "", paymentTerms: "", addressLines: [] },
      user: {
        name: "Max Mustermann",
        email: "max@example.com",
        phone: "+7 700",
        jobTitle: "Geschäftsführer",
        department: "Leitung",
        personalBlock: "",
      },
    });
    expect(html).toContain(">Angebot</div>");
    expect(html).not.toContain(">Invoice<");
    expect(html).toContain("Max Mustermann");
    expect(html).toContain("max@example.com");
    expect(html).toContain("+7 700");
  });

  it("füllt die Kurzformen aus dem hinterlegten HTML-Briefpapier", () => {
    const html = renderFinanceDocumentPreviewHtml({
      htmlTemplate:
        "<p>{{company.street}}</p><p>{{company.zip}}</p><p style=\"color:{{brand.primaryColor}}\">{{document.body}}</p>",
      stationeryPdfUrl: null,
      company: { ...company, branding: { ...company.branding, primaryColor: "#0ea5e9" } },
      document: {
        id: "doc-1",
        number: "ANG-1",
        subject: "",
        type: "Angebot",
        status: "draft",
        bodyHtml: "<p>Inhalt</p>",
      },
      customer: { name: "", legalName: "", vatId: "", taxNumber: "", paymentTerms: "", addressLines: [] },
    });
    expect(html).toContain("Musterweg 1");
    expect(html).toContain("10115");
    expect(html).toContain("#0ea5e9");
    expect(html).toContain("Inhalt");
  });

  it("füllt die Kundenanschrift aus dem Briefpapier vollständig mit Ansprechpartner", () => {
    const html = renderFinanceDocumentPreviewHtml({
      htmlTemplate:
        "<div>{{customer.legalName}}</div><div>{{customer.contact}}</div><div>{{customer.street}}</div><div>{{customer.zip}} {{customer.city}}</div><div>{{customer.country}}</div>{{document.body}}",
      stationeryPdfUrl: null,
      company,
      document: { id: "doc-1", number: "AN-1", subject: "", type: "Angebot", status: "draft", bodyHtml: "" },
      customer: {
        name: "Musterwerk",
        legalName: "Musterwerk AG",
        vatId: "",
        taxNumber: "",
        paymentTerms: "",
        addressLines: ["Schloßstraße 22", "45128 Essen", "Deutschland"],
        street: "Schloßstraße 22",
        postalCode: "45128",
        city: "Essen",
        country: "Deutschland",
        contact: "Herr Mehmet Manis",
      },
    });
    expect(html).toContain("<div>Herr Mehmet Manis</div>");
    expect(html).toContain("<div>45128 Essen</div>");
    expect(html).toContain("<div>Deutschland</div>");
  });

  it("zeigt die Detailbeschreibung unter der Position", () => {
    const body = buildFinanceDocumentBodyHtml({
      typeLabel: "Angebot",
      number: "AN-1",
      subject: null,
      customerLabel: "Kunde",
      customerName: "Musterwerk",
      customerAddress: [],
      lines: [{ description: "Montage", details: "inkl. <Prüfung>\nund Protokoll", quantity: "1", unit: "Stk", unitPrice: "1 €", lineTotal: "1 €" }],
      emptyLinesLabel: "",
      columnLabels: { description: "Beschreibung", quantity: "Menge", unit: "Einheit", price: "Preis", amount: "Betrag" },
      meta: [],
      netLabel: "Netto",
      grossLabel: "Brutto",
      net: "1 €",
      gross: "1 €",
      bankLines: [],
    });
    expect(body).toContain("inkl. &lt;Prüfung&gt;<br>und Protokoll");
  });

  it("setzt die Belegart statt invoice und zeigt Zahlbar-bis nur bei der Rechnung", () => {
    const offer = buildFinanceDocumentBodyHtml({
      typeLabel: "Angebot",
      number: "ANG-1",
      subject: null,
      customerLabel: "Kunde",
      customerName: "Kunde",
      customerAddress: [],
      lines: [],
      emptyLinesLabel: "Keine Positionen",
      columnLabels: { description: "Beschr.", quantity: "Menge", unit: "Einheit", price: "Preis", amount: "Netto" },
      meta: [{ label: "Gültig bis", value: "31.12.2026" }],
      netLabel: "Netto",
      grossLabel: "Brutto",
      net: "0",
      gross: "0",
      bankLines: [],
    });
    const invoice = buildFinanceDocumentBodyHtml({
      typeLabel: "Rechnung",
      number: "RE-1",
      subject: null,
      customerLabel: "Kunde",
      customerName: "Kunde",
      customerAddress: [],
      lines: [],
      emptyLinesLabel: "Keine Positionen",
      columnLabels: { description: "Beschr.", quantity: "Menge", unit: "Einheit", price: "Preis", amount: "Netto" },
      meta: [
        { label: "Rechnungsdatum", value: "09.10.2026" },
        { label: "Fälligkeitsdatum", value: "23.10.2026", role: "due" },
      ],
      netLabel: "Netto",
      grossLabel: "Brutto",
      net: "0",
      gross: "0",
      bankLines: [],
    });
    expect(offer).toContain("document-meta");
    expect(offer).toContain("Gültig bis");
    expect(offer).not.toContain("invoice-meta");
    expect(invoice).toContain("invoice-meta");
    expect(invoice).toContain("23.10.2026");

    const html = renderFinanceDocumentPreviewHtml({
      htmlTemplate:
        '<title>Invoice {{document.number}}</title><div class="invoice-title">invoice / Счет</div><span>{{customer.number}}</span><span>{{document.date}}</span><span>{{document.dueDate}}</span>{{document.body}}',
      stationeryPdfUrl: null,
      company,
      document: {
        id: "doc-1",
        number: "ANG-1",
        subject: "",
        type: "Angebot",
        status: "draft",
        date: "09.10.2026",
        dueDate: "",
        validUntil: "31.12.2026",
        bodyHtml: offer,
      },
      customer: {
        name: "Kunde",
        legalName: "",
        vatId: "",
        taxNumber: "",
        paymentTerms: "",
        partyNumber: "K-10042",
        addressLines: [],
      },
    });
    expect(html).toContain("<title>Angebot ANG-1</title>");
    expect(html).toContain(">Angebot</div>");
    expect(html).not.toContain("invoice /");
    expect(html).toContain("K-10042");
    expect(html).toContain("09.10.2026");
    expect(html).not.toContain("invoice-meta");
  });

  it("zeigt in der Einstellungsvorschau jede Briefpapier-Variable mit Wert", () => {
    const sample = letterheadSettingsPreviewParts({
      company: {
        ...company,
        bank: {
          ...company.bank,
          bankName: "Kaspi",
          correspondent: {
            bankName: "Correspondent Bank",
            swift: "COBADEFF",
            accountNumber: "DE89370400440532013000",
            currencyCode: "EUR",
          },
        },
      },
      user: {
        name: "Max Mustermann",
        email: "max@example.com",
        phone: "+7 700",
        jobTitle: "Geschäftsführer",
        department: "Leitung",
        personalBlock: "<b>Signatur</b>",
      },
    });
    const html = renderFinanceDocumentPreviewHtml({
      htmlTemplate: "<div class=\"letterhead-body\">{{document.body}}</div>",
      stationeryPdfUrl: null,
      company: {
        ...company,
        bank: {
          ...company.bank,
          bankName: "Kaspi",
          correspondent: {
            bankName: "Correspondent Bank",
            swift: "COBADEFF",
            accountNumber: "DE89370400440532013000",
            currencyCode: "EUR",
          },
        },
      },
      document: sample.document,
      customer: sample.customer,
      user: {
        name: "Max Mustermann",
        email: "max@example.com",
        phone: "+7 700",
        jobTitle: "Geschäftsführer",
        department: "Leitung",
        personalBlock: "<b>Signatur</b>",
      },
    });
    expect(html).toContain("Beispielposition");
    expect(html).toContain("316,00 €");
    expect(html).toContain("Gültig bis");
    expect(html).toContain("31.12.2026");
    expect(html).toContain('class="totals"');
    expect(html).not.toContain("letterhead-variable-catalog");
    expect(html).not.toContain("{{company.name}}");
    expect(html).not.toContain("invoice-meta");
    expect(sample.document.dueDate).toBe("");
  });
});

describe("finance document draft save", () => {
  it("lässt Entwürfe speichern und macht aus einer Anfrage einen Entwurf", () => {
    expect(financeDocumentAllowsDraftSave("offer", "draft")).toBe(true);
    expect(financeDocumentAllowsDraftSave("offer", "sent")).toBe(false);
    expect(financeDocumentDraftStatus("offer", "request")).toBe("draft");
    expect(financeDocumentAllowsDraftSave("invoice", "draft")).toBe(true);
    expect(financeDocumentAllowsDraftSave("order", "open")).toBe(true);
    expect(financeDocumentAllowsDraftSave("dunning", "sent")).toBe(false);
    expect(financeDocumentAllowsDraftSave("credit_note", "draft")).toBe(true);
  });
});
