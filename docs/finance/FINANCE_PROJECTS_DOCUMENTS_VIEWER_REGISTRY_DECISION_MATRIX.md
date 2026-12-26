# Finance + Projects — Documents / Viewer / Registry: Decision-Matrix (DVR-08-02)

**Quelle:** `finance_projects_closure_08_of_13_documents_viewer_registry_closure.json` (Deliverable DVR-08-02).  
**Registry:** `src/lib/finance/finance-projects-documents-viewer-registry-closure-scope.ts` (DVR-08-03).  
**Spalten:** exakt laut JSON `required_matrix_columns`.

| building_block | repo_path_or_surface | current_state | current_user_value | closure_readiness | execute_now_or_later | decision | rationale | repo_action | notes |
|----------------|---------------------|---------------|-------------------|-------------------|---------------------|----------|-----------|-------------|-------|
| Finance Documents Hub | `src/app/(main)/dashboard/finance/documents/page.tsx` | Vorher nur `groupDescs`-Text; ohne Gate | Leerer semantischer Einstieg | high | execute_now | stabilize_now | Hub ohne neue Architektur möglich | `requireFinanceRead`, Navigations-Kacheln, Callouts, i18n | DVR-08-Umsetzung |
| Document Inbox | `…/documents/inbox/page.tsx` | Vollständige Seite mit Gate | Triage | medium | later | defer_with_scope_label | Daten/Work-Items weiter vertiefbar | keine Änderung in 08 | — |
| Document Operations | `…/documents/operations/page.tsx` | Großes Cockpit | Operationssteuerung | medium | later | defer_with_scope_label | Eigenes Audit sinnvoll | keine Änderung in 08 | — |
| Document Registry | `…/document-registry/page.tsx` | Liste + Filter + Detail-Links | Querschnitt-Registry | high | later | close_now | Bereits produktiv nutzbar | keine Codeänderung | Abschluss = Einordnung |
| Expense Receipt Detail | `…/finance-core-expense-receipts/[id]/page.tsx` | Attachment-/Policy-Pipeline | Operativer Beleg | high | later | close_now | Viewer auf Detailseite | keine Codeänderung | Hub erklärt Muster |
| Payment Confirmations | `…/finance-core-payment-confirmations/**` | Liste + Detail | Ausgangszahlungsbelege | medium | later | close_now | Core-Muster konsistent | Hub-Link | — |
| Receipts | `…/finance-core-receipts/**` | Liste + Detail | Zahlungseingang | medium | later | close_now | Core-Muster | Hub-Link | — |
| Proforma / Delivery Notes | `finance-core-proforma-*`, `finance-core-delivery-notes` | Core-Routen | Dokumenttypen laut Produktgruppe | medium | later | close_now | Standard-Listen | Hub-Link | — |
| Global PDF/Viewer-Route | *(nicht im Repo als eigenständige Finance-Viewer-Route nachweisbar)* | Vorschau angebunden an Detailseiten | Kontextgebundene Vorschau | high | execute_now | stabilize_now | Transparenz statt neue Route | Hub-Text `viewerNoteBody` | Kein OCR/KI |
| Finance Control | `…/finance/control/page.tsx` | Link zum Registry | Sekundärer Einstieg | high | later | not_in_current_scope | Außerhalb Fokus 08 | keine Änderung | — |
