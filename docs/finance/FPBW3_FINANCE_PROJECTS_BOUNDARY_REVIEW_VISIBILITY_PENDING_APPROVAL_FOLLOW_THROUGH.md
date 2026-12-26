# FPBW3 — Finance ↔ Projects: Review-Sichtbarkeit ausstehende Projekt-Freigabe

## Gewählter Scope (begrenzt)

- **Projects (Commercials):** Wenn `approval_pending_count > 0`: **Banner** oberhalb der KPIs, **hervorgehobene** KPI-Kachel mit Kurzlink, **Boundary-Karte** mit Amber-Box (Zähler + Deep-Link). Alles **read-only**; Freigabe/Ablehnung nur in Finance.
- **Finance (Rechnungsliste):** URL `?projectId=<uuid>&approvalPending=1` — serverseitig Abfrage `finance_invoice_project_approvals` (`approval_state = pending`, gleicher Tenant/Projekt), clientseitige Filterung der Liste auf diese `invoice_id`s. **Ungültige Kombination** (`approvalPending` ohne gültiges Projekt): Hinweis, ungefilterte Liste.
- **Kein** Schema, **keine** Workflow-Engine, **keine** Ausführung in Projects.

## Wie ausstehende Freigaben sichtbarer wurden

- Expliziter **Callout** mit Anzahl und Erklärung (Finance-owned Ausführung).
- **Zwei** Einstiege zur gefilterten Finance-Liste (Banner + KPI-Link; Boundary-Karte bei Count > 0).

## Präzise Finance-Navigation

- `buildFinanceInvoicesPendingApprovalListHref(projectId)` → `/dashboard/finance/invoices?projectId=…&approvalPending=1`
- In der Liste: Banner mit Option **Pending-Filter entfernen** (nur `projectId` behalten) und **alle Filter löschen**.

## Finance-owned vs. Projects review-owned

| Aspekt | Owner |
|--------|--------|
| Freigabe entscheiden (UI/RPC) | **Finance** |
| Sichtbarkeit, KPIs, Links | **Projects = Transparenz** |

## Rollen / Vertreter

Unverändert FPIBF1/FPBW2: **kein** neues Delegationsmodell; `delegateLimit` / Boundary-Texte bleiben maßgeblich.

## Bewusst zurückgestellt

- Mehrstufige Workflows, Statusmaschinen, breites Rollenredesign.
- Collections/Mahn als Teil dieses Blocks.

## Geänderte Artefakte (Auszug)

| Bereich | Änderung |
|---------|-----------|
| `finance-invoices-list-project-filter.ts` | `approvalPending`, Href-Builder, Schnittmengen-Filter |
| `finance/invoices/page.tsx` | Query + pending-IDs laden |
| `FinanceInvoicesClient.tsx` | Banner, Links, Leerzustände |
| `ProjectFinanceTrackingOverview.tsx` | Banner + KPI-Hervorhebung |
| `ProjectInvoiceBoundaryApprovalCard.tsx` | Prop `approvalPendingCount`, Highlight |
| `commercials/page.tsx` | KPI an Boundary-Karte |
| i18n (8 Locales) | `finance.invoices.list.*`, `projectFinanceTracking.pendingApprovalBanner.*`, `boundaryCallout.pending*` |
| Tests | `finance-invoices-list-project-filter.test.ts` |

## Verifikation

- `npm run lint`, `npm run build`.
