# Finance Steering A11b — Tasking, Acknowledgement & Workflow

**Status:** Implementiert (v1)  
**Bezug:** `finance_steering_a11b_tasking_acknowledgement_workflow_integration_v2.json`, A9/A10, `FINANCE_STEERING_BASIC_SPEC.md`

## 1. Zweck

Kritische Finance-Steering-Signale aus A9/A10 sollen **quittiert**, **zugewiesen** und **bearbeitbar** gemacht werden können, ohne eine ERP-weite Aufgabenplattform einzuführen. Routing und Kontext bleiben an **ruleId**, **contextKey** und die bestehenden Deep Links gebunden.

## 2. Modell (Notification vs. Workflow)

- **A10-In-App-Notification** (`hr_core_notifications`): sichtbarer Eintrag, Archivierung und Suppression wie in A10.
- **Workflow-Zeile** (`finance_steering_workflow_items`): pro **Empfänger** (`user_id` = Inhaber der Notification) und Signal **`(rule_id, context_key)`** höchstens eine Zeile; Status und Zuweisung sind die **Workflow-Wahrheit** für diesen Scope.
- Nicht jeder Alert erzwingt eine Workflow-Zeile: Zeilen entstehen bei **Acknowledge**, **Assign**, **Dismiss (Workflow-Markierung)** oder verwandten Übergängen.

## 3. Status (kanonisch, DB)

| Status            | Bedeutung (Kurz)        |
|-------------------|-------------------------|
| `open`            | technischer Anfangszustand (selten sichtbar) |
| `acknowledged`    | quittiert, ohne aktive Zuweisung |
| `in_progress`     | Bearbeitung mit `assignee_user_id` |
| `completed`       | fachlich abgeschlossen  |
| `dismissed`       | verworfen (Workflow), parallel zu A10-Archiv/Suppression |

## 4. Persistenz

- **Migration:** `supabase/migrations/20260422130000_finance_steering_a11b_workflow.sql`
- **Tabellen:** `finance_steering_workflow_items`, `finance_steering_workflow_audit`
- **RLS:** Mandant (`current_tenant_id()`), `has_finance_role()`, Sicht/Update für **Inhaber** (`user_id`), **Assignee** oder `finance.manage`.

## 5. Aktionen (Server)

Datei: `src/app/(main)/dashboard/finance/_actions/finance-steering-a11b-workflow.ts`

- `acknowledgeFinanceSteeringWorkflowSignal(notificationId)`
- `assignFinanceSteeringWorkflowSignal(notificationId, assigneeUserId?)` — ohne `assigneeUserId`: Selbstzuweisung; mit `assigneeUserId`: Zuweisung an anderen Tenant-Nutzer (Regeln in `finance-steering-workflow.ts` / **A12b**)
- `unassignFinanceSteeringWorkflowSignal(notificationId)`
- `completeFinanceSteeringWorkflowSignal(notificationId)`

**Dismiss (A10):** `dismissFinanceSteeringInAppNotification` setzt nach wie vor Archiv + Suppression und ruft `markFinanceSteeringWorkflowDismissedForSignal` auf (best effort).

## 6. Domänenlogik

Datei: `src/lib/finance/finance-steering-workflow.ts` — Statusübergänge, Audit-Einträge, Batch-Laden für den Attention Strip (`buildFinanceSteeringAttentionStripPayload`).

## 7. UI

- `FinanceSteeringAttentionStrip` (Dashboard + Steering): kompakte Buttons, Statuszeile, Zuständigkeit, **A12b:** kompakte Nutzerwahl für Zuweisung + Trust-Texte; Weiterleitung über bestehende Links; **keine** zweite Workflow-Oberfläche.
- i18n: `finance.steeringA11b.*`, `finance.steeringA12b.*` in allen Locales.
- Audit: zusätzlich **`reassign`** nach Migration `20260502120000_finance_steering_a12b_workflow_audit_reassign.sql` — siehe `docs/finance/FINANCE_STEERING_A12B_ASSIGNMENT_ROUTING.md`.

## 8. Nicht-Ziele (A11b v1)

- Keine neue Alert-/Query-/Währungssemantik; Anzeige-Zeiten über bestehende Regional-Formatter.
- Kein ERP-weites Task-System; kein stiller FX- oder Währungsmix.

## 9. Bewusst enger Scope

Zuweisung an **andere** Nutzer ist über die Server-Action parametrisierbar (`assigneeUserId`); die UI fokussiert **Selbstzuweisung** und die übrigen Kernaktionen im Attention-Strip.

## 10. A11c — Cross-Scope

- A10-Delivery wird für bereits **workflow-dismissed** Zeilen (gleiche `rule_id` + `context_key`) unterdrückt, wenn die Service Role verfügbar ist — siehe `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md`.
