# P2.9 – Approval Policies, Resolution Workflow & Compliance Closure

**Spec:** p2_9_approval_policies_resolution_workflow_compliance_closure

## Übersicht

Verbindliche Freigabe- und Entscheidungsregeln, formalisierter Resolution-Workflow und Compliance-Closure-Logik.

## Approval Policies

Baut auf `legal.admin` auf. Keine Parallelrechte.

**Erlaubte Aktionen pro Resolution-Status:**

| Status | Erlaubte Aktionen |
|--------|-------------------|
| open | confirm, grant_exception, reject_exception, escalate |
| in_review | confirm, grant_exception, reject_exception, escalate |
| confirmed | approve_closure, close_case |
| exception_granted | approve_closure, close_case |
| rejected | reopen_case |
| closed | reopen_case |

## Resolution Workflow

**Tabelle:** `legal.legal_compliance_resolutions`

| Feld | Bedeutung |
|------|-----------|
| case_type | snapshot_review \| exception \| campaign |
| case_id | ID des verknüpften Falls |
| resolution_status | open \| in_review \| confirmed \| exception_granted \| rejected \| closed |
| closed_at, closed_by, closure_reason | Closure-Metadaten |

**Statusübergänge:** open → in_review, confirmed, exception_granted, rejected, closed; confirmed → closed; closed → open (reopen).

## Compliance Closure

- **Closure erlaubt:** wenn resolution_status = confirmed oder exception_granted; bei exception_granted zusätzlich dokumentierte Begründung erforderlich.
- **Reopen erlaubt:** wenn resolution_status = rejected oder closed.
- Closure-Metadaten: closedAt, closedBy, closureReason.

## Decision Audit Trail

**Tabelle:** `legal.legal_compliance_decision_events`

Erfasst: event_type (approve, reject, grant_exception, close, reopen), from_status, to_status, performed_by, performed_at, reason.

## Actions (guard: legal.admin)

- `getResolutionsAction` – Resolutionen auflisten
- `transitionResolutionAction` – generischer Statusübergang
- `closeResolutionAction` – Fall abschließen (closure_reason Pflicht)
- `reopenResolutionAction` – Fall wiedereröffnen
