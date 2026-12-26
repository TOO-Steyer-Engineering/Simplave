# Finance — Follow-up / Workflow — Phase-1-Bundle (Umsetzung)

**Version:** 2026-03-29  
**JSON:** `finance_followup_workflow_phase1_bundle.json` v1.0.0  
**Modus:** Implementierung der ersten produktiven Stufe — **keine** neue persistierte Wiedervorlage-/Task-/Owner-/Team-Queue-Entität, **keine** zweite Filtersemantik.

---

## 1. Phase 1 (Open Items Workflow & Saved Views)

- **Open Items** als Workflow-/Arbeitsfläche: Titelzeilen, Hinweise und Abgrenzung zu Reminder-/Task-Systemen (i18n, keine neue Logik).
- **Receivables Saved Views** (`surface: open_items`) sind in **`/dashboard/finance/open-items`** eingebunden, wenn **Finance Plus** aktiv ist — dieselbe kanonische Query wie Liste/Export über `buildOpenItemsCanonicalQueryFromPageParams` in `receivables-saved-views.ts` und `ReceivablesSavedViewsBar`.
- **Triage / Fokus**: Abschnitt „Arbeits- und Fokusansichten“ gruppiert Triage, Collections-Fokus und Aging-Navigation (bestehende Priorisierung).
- **Tests:** `receivables-saved-views-build-canonical.test.ts` für die kanonische Query-Hilfsfunktion.

---

## 2. Phase 2 (Workflow-Views & Handover-Kohärenz)

- **Forderungsreporting:** Schnellzugriff ergänzt um Link zur **Plus-Segmentierung** (`finance-plus-receivables-analytics`), nur bei Finance Plus — gleiche operative Kette, keine neue Datenlogik.
- **Mahnungsliste (Legacy):** Kurzer Hinweis zum operativen Fluss Reporting → Open Items → Dunning (i18n `workflowCoherenceHint`).

---

## 3. Phase 3 (AP-Parity) — bewusst nicht umgesetzt

Eine **minimale AP-Parity** (gespeicherte Ansichten / gleicher Workflow wie Open Items) würde **eigenes** Persistenz- und Produkt-Design für die AP-Worklist voraussetzen (`AP_OPEN_ITEMS_DEFINITION`, `AP_DOMAIN_RULES`). Im Sinne des Bundles (**kein** Scope-Creep, **keine** erzwungene Domänenvereinheitlichung) bleibt Phase 3 **aus** und ist **gesondert** zu alignen.

---

## 4. Grenzen (unverändert)

- Keine Reminder-/Wiedervorlage-Datum-Entität, kein Owner/Assignment, keine Team-Queue.
- Keine KPI-/Trend-/Forecast-/Management-Vermischung in diesem Bundle.
- Kanonische URL-/Saved-View-Parameter bleiben die **einzige** Semantik.

---

## 5. Quellen

- `FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md`
- `OPEN_ITEMS_DEFINITION.md`
- `BASIC_VS_PLUS_RECEIVABLES_DUNNING.md`
- `COLLECTIONS_PRIORITIZATION.md`

---

## 6. Kohärenz-Nachzug: `legacyDunning` in kanonischen Saved Views

Der GET-Parameter **`legacyDunning=1`** (Filter „Mit aktiver Legacy-Mahnung“) ist Bestandteil der **kanonischen** `OpenItemsCanonicalQuery` in `receivables-saved-views.ts` (Parser, Serializer, `buildOpenItemsCanonicalQueryFromPageParams`) — damit entsprechen gespeicherte Ansichten derselben Semantik wie URL, Liste und Export.
