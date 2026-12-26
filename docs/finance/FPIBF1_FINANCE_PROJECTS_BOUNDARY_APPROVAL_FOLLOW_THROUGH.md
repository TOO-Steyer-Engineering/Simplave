# FPIBF1 — Finance ↔ Projects: Boundary, Approval, Follow-Through

**Block-ID:** FPIBF1  
**Modus:** Begrenzter nächster Schritt zur Produktisierung der bereits im Code verankerten Projekt-Freigabe (`finance_invoice_project_approvals`, Gates in Finance), ohne Projects zur Ausführungswahrheit zu machen.

---

## 1. Repo-Audit (Kurzfassung)

**Bereits implementiert (vor FPIBF1):**

- Kanonische Tabelle `finance_invoice_project_approvals`, Loader/Parser in `src/lib/finance/finance-invoice-project-approval.ts`.
- Gate vor Ausstellung/Versand bei verknüpftem Projekt (`assertProjectApprovalAllowsExternalBinding` in Rechnungsaktionen).
- Finance-Rechnungsdetail: Abschnitt „Projektbezug & Freigabe“ mit Freigabe/Ablehnung für berechtigte Projektrollen (`InvoiceProjectAxisClient`).
- Projects Commercials: read-only Read-Modell `loadProjectFinanceReadModel` + Tabelle mit Freigabe-Spalte (`ProjectFinanceTrackingOverview`).

**Lücken vor FPIBF1:**

- Grenze „Finance führt aus / Projects sieht zu“ war nicht überall in einem sichtbaren Callout auf der Projektseite gebündelt.
- Fehlende Freigabe-Zeile bei verknüpftem Projekt war in der Finance-UI nicht explizit als Datenproblem benannt.
- KPI „freigegeben“ und einheitliche Kennzeichnung fehlender Freigabe-Zeilen in der Projekt-Tabelle fehlten.
- Navigationsanker von der Rechnung zur Projekt-Commercials-Review-Liste fehlte.

Die konzeptionelle Phase-0-Abstimmung (FPIBAT0) ist im Repo als **implementierte** FPIBAT1-Hilfen und Kommentare in `finance-invoice-project-approval.ts` nachvollziehbar; eine separate FPIBAT0-Datei liegt in diesem Stand nicht vor.

---

## 2. Gewählter Follow-Through-Scope (und warum)

**Umsetzung in diesem Block:**

1. **Projects / Commercials:** neue Karte `ProjectInvoiceBoundaryApprovalCard` — erklärt Eigentumsgrenzen, Gate-Logik, ehrliche Vertreter-/Rollen-Limitierung, Link zu Finance-Rechnungen.
2. **Finance / Rechnung:** Link zu Projekt-Commercials, Kurzreminder zu Ausführung in Finance, sichtbarer Zustand wenn **keine** Freigabe-Zeile existiert trotz Projektbezug.
3. **Projects-Tabelle:** KPI „approved“, Zellen-Text für fehlende Freigabe-Zeile statt bloß „—“.

**Begründung:** Kleinster zusammenhängender Schritt, der Sichtbarkeit und Navigation verbessert, ohne neue kanonische Quelle, ohne Workflow-Engine und ohne Ausführungslogik in Projects.

---

## 3. Finance-owned vs. Projects review-owned

| Aspekt | Owner |
|--------|--------|
| Rechnung anlegen/ändern, Ausstellung, Versand, Zahlungen, Mahnwesen | **Finance** |
| Projekt-Freigabe (pending / approved / rejected) als Gate für Ausstellung/Versand bei `project_id` | **Freigabe-Entscheid in Finance-UI**; sichtbar in Projects nur als **Spiegel** |
| Liste/KPIs projektbezogener Rechnungen auf Commercials | **Projects (read-only)** |

---

## 4. Wie sich die Projekt-Freigabe nach der Umsetzung verhält

Unverändert zur bestehenden Geschäftslogik: Freigabe wirkt als **Gate** für issue/send, nicht als Ersatz für `finance_invoices.status` oder Zahlungsbuchungen. FPIBF1 ändert **keine** Server-Gates, nur UI/Doku/Transparenz.

---

## 5. Projektleitung und Vertreter

Berechtigung folgt **`project_members.member_role`** gegenüber der in `FINANCE_INVOICE_PROJECT_APPROVAL_ELIGIBLE_MEMBER_ROLES` definierten Menge (u. a. `project_lead`, `site_manager`, …). **Kein** separates universelles Vertretermodell — Limitierung ist in UI und dieser Doku explizit.

---

## 6. Geänderte / erweiterte Routen, Komponenten, Services

| Bereich | Änderung |
|---------|----------|
| `commercials/page.tsx` | Einbindung `ProjectInvoiceBoundaryApprovalCard` |
| Neu | `ProjectInvoiceBoundaryApprovalCard.tsx` |
| `InvoiceProjectAxisClient.tsx` | Commercials-Link, Reminder, Block bei fehlender Freigabe-Zeile |
| `ProjectFinanceTrackingOverview.tsx` | KPI approved, Freigabe-Zelle bei `null` |
| `src/lib/finance/finance-invoice-project-approval.ts` | unverändert (Referenzkanon) |
| i18n | `finance.invoices.projectAxis.*`, `projectFinanceTracking.boundaryCallout.*`, KPI/Tabellentexte |

---

## 7. Bewusst zurückgestellt

- Mehrstufige Workflow-Engine über Finance und Projects hinweg.
- Eigenständige Ausführungsaktionen für Kerngeschäft in Projects.
- Breites Rollen-/Delegations-Redesign.
- Neue DB-Felder (nicht erforderlich für diesen Follow-Through).

---

## 8. Verifikation

- `npm run lint`, `npm run build`.
- Manuell: Commercials zeigen Boundary-Callout; Rechnungsseite verlinkt Commercials; fehlende Freigabe-Zeile ist erklärt; Finance bleibt der Ort für operative Schritte.

---

## 9. Follow-up (nach JSON)

Erneut priorisieren: tiefere Boundary-Workflows, weitere Review-Flächen Finance↔Projects, oder nächster Roadmap-Block — je nach Produktlage.
