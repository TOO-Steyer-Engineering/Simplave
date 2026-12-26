# FPBW2 — Finance ↔ Projects: Boundary Workflow Next Bounded Step

## Gewählter Scope (ein isolierter nächster Schritt)

Nach FPIBF1 war die **Boundary-Karte** auf Commercials mit einem generischen Link zur Finance-Rechnungsliste verbunden. **FPBW2** ergänzt einen **projektbezogenen Handoff**:

- **Deep-Link** von Projects → Finance: `/dashboard/finance/invoices?projectId=<uuid>` (nur wenn `projectId` zum Mandanten gehört).
- **Finance-Rechnungsliste**: serverseitig validierter optionaler Filter; **Banner** mit Projektnamen, **Hinweis** dass Ausführung in Finance bleibt, **Link** „Filter aufheben“.
- **Ungültiger URL-Parameter**: sichtbare Meldung, Liste ungefiltert (kein Leaken fremder Projekte).

Kein Schema, keine neue Ausführungslogik in Projects, keine Workflow-Engine.

## Finance-owned vs. Projects review-owned

| Aspekt | Owner |
|--------|--------|
| Rechnungen anlegen, ausstellen, versenden, zahlen, mahnen | **Finance** |
| Projekt-Freigabe (Gate) | unverändert **Finance-UI** / kanonische Daten; Projects **read-only Spiegel** |
| Navigation „welche Rechnungen zu diesem Projekt in Finance?“ | **Review/Handoff** — Liste nur eingrenzen, **keine** Buchung |

## Rollen / Vertreter

Unverändert zu FPIBF1: **kein** neues Delegationsmodell. Freigabe-Berechtigung folgt weiter den implementierten Projektrollen in Finance; dieser Block betrifft nur **Sichtbarkeit und Navigation**.

## Geänderte Artefakte

| Bereich | Änderung |
|---------|-----------|
| `src/lib/finance/finance-invoices-list-project-filter.ts` | Konstante, UUID-Check, Href-Builder, reine Filterfunktion |
| `src/app/(main)/dashboard/finance/invoices/page.tsx` | `searchParams`, Tenant-Projekt-Lookup |
| `FinanceInvoicesClient.tsx` | Filter-State aus Props, Banner, Leer-Zustand |
| `ProjectInvoiceBoundaryApprovalCard.tsx` | Prop `projectId`, zwei CTAs (gefiltert / alle) |
| `commercials/page.tsx` | `projectId` an Boundary-Karte |
| i18n (8 Locales) | `finance.invoices.list.projectFilter*`, `boundaryCallout.cta*` |
| Tests | `finance-invoices-list-project-filter.test.ts` |

## Bewusst zurückgestellt

- Breites Rollen-/Delegations-Redesign.
- Bearbeitung von Rechnungen aus Projects.
- Zusätzliche Finance-Seiten außerhalb der bestehenden Rechnungsliste.

## Verifikation

- `npm run lint`, `npm run build`.
- Manuell: Commercials → gefilterte Finance-Liste; Filter löschen; ungültige `projectId` in URL.
