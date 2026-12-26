# Finance Steering A12b — Assignment, Routing & Ownership

**Ziel:** Feinere, nachvollziehbare Zuweisung und Routing für A10-In-App-Signale und A11b-Workflow, ohne zweite Workflow-Wahrheit und ohne neue KPI-/Währungssemantik.

## 1. Ownership- und Assignment-Modell

| Begriff | Bedeutung |
|--------|-----------|
| **Signal-Owner (`user_id` im Workflow)** | Inhaber der In-App-Meldung / des Kanals (Empfänger der A10-Notification); Workflow-Zeile ist pro Owner und `(rule_id, context_key)` eindeutig. |
| **Assignee** | Nutzer, der die Bearbeitung übernommen hat (`assignee_user_id`); kann mit Owner identisch sein. |
| **Zuweisung durch** | `assigned_by_user_id` + `assigned_at`; Audit-Eintrag `assign` oder `reassign`. |
| **Rollen** | `finance.manage`: volle Delegation auf beliebige berechtigte Tenant-Nutzer. `finance.write`: nur **Reassign**, wenn der Actor **bereits Assignee** ist. Sonst nur Selbstzuweisung oder Owner-weite Zuweisung (Owner = Actor). |
| **Vertretung** | Kein separates Stellvertreter-Objekt: Reassign durch Manage oder durch aktuellen Assignee (write) ersetzt den Verantwortlichen explizit; immer auditierbar. |

**Persönlich vs. zugewiesen:** Solange kein Workflow-Eintrag oder Status `open` ohne Assignee, bleibt das Signal persönlich. Mit `assign` / `in_progress` ist die Ownership des Bearbeitungskontexts explizit dem Assignee zugeordnet.

## 2. Erweiterte Empfänger-Routing (A10)

- **critical:** weiterhin alle `finance.manage` im Tenant plus Actor.
- **Zusatz (A12b):** Ist der Actor **nicht** `finance.manage`, werden bis zu **fünf** weitere Nutzer mit `finance.write` (deterministisch sortiert nach User-Id) in die Empfängerliste aufgenommen — begrenzte Sichtbarkeit für Eskalation/Handlungspfad, kein offener Tenant-Broadcast.

Routing-Ziele (Deep Links, Worklists) unverändert aus A9/A10.

## 3. Persistenz und Actions (A11b)

- Zuweisung an **andere** Nutzer über Server Action `assignFinanceSteeringWorkflowSignal(notificationId, assigneeUserId)` (optional zweites Argument).
- Audit: neuer Typ **`reassign`**, wenn zuvor bereits ein Assignee gesetzt war und sich der Assignee ändert (Migration `20260502120000_finance_steering_a12b_workflow_audit_reassign.sql`).
- Konflikte: `terminal`, `forbidden`, `invalid_assignee`, `not_in_progress` etc. — in UI mit `finance.steeringA12b.workflowError.*` erklärt.

## 4. UI

- **`FinanceSteeringAttentionStrip`:** Trust-Zeilen für `escalation` / `action_required`, Hinweis wer zuweisen darf, kompaktes **Select + „Zuweisen“** für berechtigte Nutzer (`finance.manage` oder `finance.write`), Kandidatenliste aus `listFinanceSteeringAssignableUsers` (Finance-Rollen im Tenant, begrenzt).

## 5. Verweise

- A11b: `FINANCE_STEERING_A11B_WORKFLOW.md`
- A10: `FINANCE_STEERING_A10_NOTIFICATIONS.md`
- A12a: `FINANCE_STEERING_A12A_OPERATIONS.md`
- Basic Spec: Abschnitt Finance Steering / Notifications / Workflow
