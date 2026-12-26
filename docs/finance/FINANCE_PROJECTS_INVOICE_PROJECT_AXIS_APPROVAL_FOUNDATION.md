# Finance: Projektbezug auf kanonischen Rechnungen & Projekt-Freigabe (FPIBAT1)

## Zweck

- **Eine** kanonische Rechnungswelt: `public.finance_invoices` bleibt die Quelle; es gibt keine parallele Rechnungsinstanz in Projects.
- **Projektbezug** optional über `finance_invoices.project_id` (FK auf `projects`, mandantenkonform).
- **Projekt-Freigabe** ist ein **eigenes** Artefakt (`finance_invoice_project_approvals`), orthogonal zu `invoice.status` — keine Zahlungs- oder Mahnlogik in Projects.

## Schema (Kurz)

- `finance_invoices.project_id` — optional; Tenant-Trigger stellt Konsistenz mit `projects.tenant_id` sicher.
- `finance_invoice_project_approvals` — pro Rechnung (bei gesetztem Projekt) mit Status `pending` | `approved` | `rejected`, Zeitstempel und User-Referenzen; Synchronisation per Trigger bei Änderung von `project_id`.
- **RPC** `finance_invoice_project_approval_decide(p_invoice_id, p_decision)` (`SECURITY DEFINER`): Freigabe/Ablehnung durch berechtigte Projektrollen **ohne** `finance.manage`.

## Gate vor kundenbindenden Übergängen

Vor **`issue`** und **`sent`** (externe/kundenbindende Schritte): Wenn `project_id` gesetzt ist, muss die Projekt-Freigabe **`approved`** sein. Bei `rejected` oder fehlender Zeile → blockiert (Fehlerkeys `finance.invoice.projectApproval.*`).

## Rollen (Freigabe)

Basis: `project_members.member_role`. Als freigabefähig gelten u. a. (repo-konstant): `project_lead`, `site_manager`, `pl`, `tpl`, `bl`. Kein zentrales Stellvertreter-Modell in dieser Foundation.

## UI & Routen

- **Finance**: Rechnungsliste (Projektspalte, optionales Projekt beim „Neue Rechnung“-Entwurf), Rechnungsdetail (Projektachse, Freigabe-Status, Approve/Reject für Berechtigte).
- **Keine** neue Projects-Route in diesem Paket — nur falls später explizit gewünscht eine minimale Read-Only-Ankerseite.

## Grenzen

- Keine zweite Rechnungswelt; keine Duplikation von Zahlungs-/Mahnprozessen unter Projects.
