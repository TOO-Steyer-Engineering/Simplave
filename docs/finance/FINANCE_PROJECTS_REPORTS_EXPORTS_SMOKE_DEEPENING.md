# Finance + Projects — Post-Closure 03a: Reports/Exports Smoke Deepening

**Quelle:** `finance_projects_postclosure_03a_reports_exports_smoke_deepening.json`  
**Ziel:** Praktische Vertiefung über den bisherigen Closure-03-Stand hinaus; keine Migration; keine Reporting-Neuarchitektur.

---

## 1. Executive Summary

In diesem Block wurden **fünf Pfadgruppen** aus dem JSON abgearbeitet: Rechnungslisten-Exporte, Kundenexporte, Projekt-Reportseiten, Vendor-Payment-Run-Exporte und optional der Rechnungs-PDF-Export. Es gibt **neue UI-Einstiege** für Rechnungs- und Kunden-CSV/Excel-Exporte, einen **PDF-Download-Link** auf der Rechnungsdetailseite, einen **Server-Guard** für die zuvor ungeschützte Report-Route **Budget vs. Ist**, **i18n** für sichtbare Export-Texte in allen acht Locales, einen **Vitest** mit statischen Route-/Page-/Layout-Nachweisen sowie die Deliverables **Registry**, **Matrix** und **Summary**.

---

## 2. Scope und Auswahl der Vertiefungspfade

Auswahl entspricht den JSON-Feldern `must_prioritize_additional_flows` (RPT-03A-01 bis 05). Abdeckung: mindestens **drei** Gruppen praktisch vertieft — hier **alle fünf** mit unterschiedlichem Reifegrad (`result_vocab`: überwiegend `passed`, `partial` wo dokumentiert).

---

## 3. Ausgeführte Vertiefungspfade

| ID | Kurz | Maßnahme / Nachweis |
|----|------|---------------------|
| RPT-03A-01 | Invoice list exports | UI-Panel auf Rechnungsliste; Vitest: vier `route.ts` mit `requireAnyPermissionOr403` + `getUser` |
| RPT-03A-02 | Customers exports | UI-Panel auf Kundenliste; Vitest: zwei Export-Routen |
| RPT-03A-03 | Projects reports | Vitest: `requireProjectsRead` auf status, milestones, budget-vs-ist; Plus-Reports über `requireProjectsPlus` in Layouts |
| RPT-03A-04 | Vendor run exports | Vitest: `export.json` / `export.xml` unter **finance-core-vendor-payment-runs**; UI-Links im Detail-Client verifiziert |
| RPT-03A-05 | Invoice PDF | UI-Link auf Detailseite; Vitest: Session in `export.pdf/route.ts` |

---

## 4. Deepening-Matrix

Vollständige Tabelle: [`FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_MATRIX.md`](./FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_MATRIX.md).

---

## 5. Kleine Fixes oder Stabilisierungsschritte

- **`FinanceInvoicesClient.tsx`:** Export-Bereich mit vier Links (`export.csv`, `export-excel.csv`, `items-export.csv`, `items-export-excel.csv`).
- **`FinanceCustomersClient.tsx`:** Export-Bereich mit zwei Links.
- **`invoices/[invoiceId]/page.tsx`:** Link zu `export.pdf` (neuer Tab).
- **`projects/reports/budget-vs-ist/page.tsx`:** `createClient`, Login-Redirect, `requireProjectsRead` — Angleichung an andere Server-Reportseiten.
- **i18n:** `finance.customers.*` und `finance.invoices.list.*` / `finance.invoices.detail.downloadPdf` in **en, de, es, fr, it, nl, pl, ru**.

---

## 6. Bewusst offene Restpunkte

- **Vendor-Run-Pfadbezeichner:** JSON nennt `/dashboard/finance/vendor-payment-runs/...`; das Produkt nutzt **`/dashboard/finance/finance-core-vendor-payment-runs/...`**. Funktionalität ist am produktiven Pfad nachgewiesen; ein URL-Alias liegt nicht in diesem Block.
- **Invoice-PDF-Route:** Kein explizites `requireAnyPermissionOr403` wie bei CSV-Exporten; Absicherung über Session und RLS — optional später angleichbar.
- **Runtime-Smoke** (echter Browser/Download mit Tenant-Daten): in diesem Block **nicht** ausgeführt; Nachweise sind **code-/test-nah** (Vitest + statische Dateien).

---

## 7. Fortschritt gegenüber Closure 03

Closure 03 priorisierte Reports/Exports; 03a **verbreitert** die belastbaren Nachweise um: (a) sichtbare Einstiege für Rechnungs- und Kundenexporte, (b) PDF-Einstieg, (c) geschlossene Guard-Lücke bei **budget-vs-ist**, (d) automatisierte Regression auf Guards/Links für die genannten Routen.

---

## 8. Ehrliches Abschlussurteil für 03a

Der Block erfüllt die JSON-Vorgaben zu **Ausführung, Dokumentation, Registry, Matrix, Summary** und **mindestens drei vertieften Pfadgruppen** (tatsächlich fünf Gruppen, zwei mit `partial`). Der Status „mostly_done“ aus Closure 03 wird **substanzielle** schärfer, bleibt aber für **End-to-End-Runtime-Smoke** und **PDF-Permission-Parität** nicht vollständig „done“.
