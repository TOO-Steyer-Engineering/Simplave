import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const timeline = readFileSync(join(dir, "../DocumentAuditTimeline.tsx"), "utf8");
const consequences = readFileSync(join(dir, "../DocumentStatusConsequences.tsx"), "utf8");
const bankSelector = readFileSync(join(dir, "../CompanyBankSelector.tsx"), "utf8");
const offerDetail = readFileSync(
  join(dir, "../../../app/(main)/dashboard/finance/finance-core-offers/[offerId]/OfferDetailClient.tsx"),
  "utf8",
);
const bankCard = readFileSync(join(dir, "../EffectiveBankAccountCard.tsx"), "utf8");
const meta = readFileSync(join(dir, "../DocumentMetaSummary.tsx"), "utf8");
const lineItems = readFileSync(join(dir, "../../finance/FinanceCoreLineItemsEditor.tsx"), "utf8");
const offerPage = readFileSync(
  join(dir, "../../../app/(main)/dashboard/finance/finance-core-offers/[offerId]/page.tsx"),
  "utf8",
);
const mailHandoff = readFileSync(join(dir, "../DocumentMailHandoffStatus.tsx"), "utf8");
const subjectField = readFileSync(join(dir, "../../finance/FinanceDocumentSubjectField.tsx"), "utf8");
const numberLink = readFileSync(join(dir, "../../finance/FinanceDocumentNumberLink.tsx"), "utf8");
const titleToken = "DOCUMENT_DETAIL_SECTION_TITLE_CLASS";

describe("Dokumentdetail-Chrome", () => {
  it("setzt Timeline-Icons als Lucide-SVGs mit Abstand zwischen den Einträgen", () => {
    expect(timeline).toMatch(/from "lucide-react"/);
    expect(timeline).toMatch(/space-y-6/);
    expect(timeline).not.toMatch(/📄|🏢|📸|🔄|📤|✉️|📬|✅|❌|🔁|🚫|🔀/);
    expect(timeline).not.toMatch(/absolute -left-3\.5/);
    expect(timeline).toMatch(/shrink-0/);
  });

  it("ersetzt Statusfolgen-Emojis durch Lucide-SVGs", () => {
    expect(consequences).toMatch(/from "lucide-react"/);
    expect(consequences).not.toMatch(/📸|🔒/);
  });

  it("bringt Bank-Select auf Input-Höhe h-8 mit Shell-Rahmen", () => {
    expect(bankSelector).toMatch(/h-8/);
    expect(bankSelector).toMatch(/--input\)/);
    expect(bankSelector).not.toMatch(/py-2/);
  });

  it("richtet Abschnittstitel auf gleiche Höhe und Ausrichtung aus", () => {
    expect(bankCard).toContain(titleToken);
    expect(meta).toContain(titleToken);
    expect(timeline).toContain(titleToken);
    expect(lineItems).toContain(titleToken);
  });

  it("macht Positionen zur beschreibbaren AppTable mit Live-Netto und Footer", () => {
    expect(lineItems).toMatch(/<AppTable/);
    expect(lineItems).toMatch(/TableFooter/);
    expect(lineItems).toMatch(/lineNetMinor/);
    expect(lineItems).toMatch(/sumDocumentLineTotals/);
    expect(offerDetail).not.toMatch(/rounded-lg border bg-gray-50 dark:bg-gray-800 p-4 text-sm/);
  });

  it("setzt Footer Netto/Brutto unter Stückpreis und Beträge unter Zeilen-Netto", () => {
    // #, Beschreibung, Menge | Einheit, Stückpreis | Netto | (USt) | (Aktionen)
    expect(lineItems).toMatch(/const countSpan = 3;/);
    expect(lineItems).toMatch(/const labelSpan = 2;/);
    expect(lineItems).toMatch(/<AppTableCell colSpan=\{labelSpan\}>\{t\("finance\.net"\)\}<\/AppTableCell>/);
    expect(lineItems).toMatch(/\{canEdit \? <AppTableCell \/> : null\}/);
  });

  it("baut die Angebotsseite auf der gemeinsamen Belegseiten-Hülle auf", () => {
    expect(offerDetail).toMatch(/<DocumentPageShell/);
    expect(offerDetail).toMatch(/backHref=\{Routes\.finance\.offers\}/);
    expect(offerDetail).toMatch(/facts=\{\[/);
    expect(offerDetail).toMatch(/t\("financeOffers\.sendOffer"\)/);
    expect(offerDetail).toMatch(/financeDocumentPage\.acceptAndConfirm/);
    expect(offerDetail).toMatch(/<DocumentMoreMenu/);
    expect(offerPage).toMatch(/<DocumentPageSide/);
    expect(offerPage).toMatch(/DocumentMailHandoffStatusComponent/);
  });

  it("legt Bank, Beleg-Meta und Verlauf zugeklappt unter „Verlauf und Details“", () => {
    const details = offerDetail.slice(offerDetail.indexOf("details={"), offerDetail.indexOf("<FinanceDocumentSubjectField"));
    expect(details).toMatch(/<EffectiveBankAccountCard/);
    expect(details).toMatch(/<DocumentMetaSummary/);
    expect(details).toMatch(/<DocumentAuditTimeline/);
  });

  it("formatiert Beleg-Meta wie die Bank-Section", () => {
    expect(meta).toMatch(/ui-section p-4/);
    expect(meta).not.toMatch(/bg-gray-50 dark:bg-gray-800\/50/);
  });

  it("öffnet den Kunden als Kontakte-Modal mit Bearbeitung", () => {
    expect(offerDetail).toMatch(/FinancePartyListDialogHost/);
    expect(offerDetail).toMatch(/FinanceCustomerNameLink/);
    expect(offerDetail).toMatch(/canWrite=\{canWrite\}/);
    expect(offerPage).toMatch(/loadCustomerViewByIds/);
  });

  it("zeigt die gewählte Bank sofort und lässt die Angebotswährung ändern", () => {
    expect(offerDetail).toMatch(/previewEffectiveBankCard/);
    expect(offerDetail).toMatch(/updateOfferCurrency/);
    expect(offerDetail).toMatch(/CurrencyCombobox|FinanceCreateCurrencyField/);
  });

  it("speichert Angebotsbank nur über den Speichern-Button", () => {
    const selectorStart = offerDetail.indexOf("<CompanyBankSelector");
    const selectorEnd = offerDetail.indexOf("/>", selectorStart);
    const selectorBlock = offerDetail.slice(selectorStart, selectorEnd);
    expect(selectorBlock).toMatch(/onChange=\{setSelectedBankId\}/);
    expect(selectorBlock).not.toMatch(/applyBankAccount/);
  });

  it("integriert die Bankauswahl in die wirksame Bankkarte", () => {
    const cardAt = offerDetail.indexOf("<EffectiveBankAccountCard");
    const selectorAt = offerDetail.indexOf("<CompanyBankSelector");
    const closeCard = offerDetail.indexOf("</EffectiveBankAccountCard>");
    expect(cardAt).toBeGreaterThan(-1);
    expect(selectorAt).toBeGreaterThan(cardAt);
    expect(selectorAt).toBeLessThan(closeCard);
    expect(offerDetail).not.toMatch(/company\.bank\.selector\.label/);
  });

  it("nutzt die volle Betreff-Breite minus Speichern", () => {
    expect(subjectField).not.toMatch(/max-w-md/);
    expect(subjectField).not.toMatch(/t\("common\.save"\)/);
    expect(subjectField).toMatch(/FinanceLineRememberedCombobox/);
    expect(subjectField).toMatch(/onCommit/);
    expect(subjectField).toMatch(/rememberDocumentLineCatalogAction\("subject"/);
  });

  it("legt eine neue Position an, sobald Beschreibung und Stückpreis stehen", () => {
    expect(lineItems).toMatch(/isCompleteLineDraft/);
    expect(lineItems).not.toMatch(/financeOffers\.addItem/);
    expect(lineItems).toMatch(/Trash2/);
    expect(lineItems).toMatch(/FinanceLineRememberedCombobox/);
    expect(lineItems).toMatch(/rememberDescription/);
  });

  it("öffnet Angebotszeilen immer auf der Detailseite", () => {
    expect(numberLink).toMatch(/kind === "offer"/);
    expect(numberLink).toMatch(/router\.push\(href\)/);
  });
});
