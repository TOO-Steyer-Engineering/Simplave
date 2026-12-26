# Finance + Projects — Documents / Viewer / Registry: Umsetzungszusammenfassung (DVR-08-04)

**Quelle:** `finance_projects_closure_08_of_13_documents_viewer_registry_closure.json` (Deliverable DVR-08-04).

---

## 1. Was wurde konkret im Repo umgesetzt

- **`/dashboard/finance/documents`:** vollständiger **Hub** mit `requireFinanceRead`, **Navigation** zu Inbox, Operations, Document Registry und dokumentnahen **Finance-Core**-Routen (Spesenbelege, Quittungen, Zahlungsbestätigungen, Proforma, Lieferscheine).
- **Sichtbare Klarstellungen:** Callout **Read-only vs. operativ** und Hinweisblock **Previews/Anhänge** (kein separater globaler Viewer-Pfad).
- **Typisierte Registry** der Bausteine + **Vitest** für verwendete `Routes.finance.*`-Pfade.
- **Dokumentation:** DVR-08-01, DVR-08-02, diese Datei.

---

## 2. Welche Dateien wurden geändert/neu angelegt

### `changed_files`

- `src/app/(main)/dashboard/finance/documents/page.tsx`
- `src/i18n/messages/de.ts`
- `src/i18n/messages/en.ts`
- `src/i18n/messages/es.ts`
- `src/i18n/messages/fr.ts`
- `src/i18n/messages/it.ts`
- `src/i18n/messages/nl.ts`
- `src/i18n/messages/pl.ts`
- `src/i18n/messages/ru.ts`

### `new_files`

- `src/lib/finance/finance-projects-documents-viewer-registry-closure-scope.ts`
- `src/lib/finance/__tests__/finance-documents-viewer-registry-closure.test.ts`
- `docs/finance/FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_CLOSURE.md`
- `docs/finance/FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_DECISION_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_CLOSURE_SUMMARY.md`

---

## 3. Sichtbare Verbesserungen

- Nutzer sehen **sofort**, wohin dokumentnahe Arbeit führt; **kein** reiner Gruppenbeschreibungstext mehr.
- **Erwartung an Viewer:** explizit auf **Detailseiten** verankert.

---

## 4. `final_decision_requirements.must_include_lists`

### `closed_now`

- Semantischer Abschluss: **Documents-Hub** als belastbarer Einstieg.
- **Registry + dokumentnahe Core-Routen** als bereits tragfähige Oberflächen (kein Rewrite nötig).
- **Viewer-Realität** dokumentarisch + UI-hinweisend **festgezogen**.

### `remaining_later_items`

- Document **Inbox** Daten-/Queue-Tiefe.
- Document **Operations** Konsolidierung/Testsuite breiter abdecken.
- Optionale zukünftige **globale Viewer-Route** (Produktentscheid).

---

## `final_decision_requirements.must_answer` (Kurz)

| Frage | Antwort |
|--------|---------|
| Welche Bausteine geschlossen/verbessert? | Hub **verbessert**; Registry/Core **eingestuft als close**; Viewer-Modell **geklärt**. |
| Welche Repo-Änderungen? | Siehe Abschnitt 2. |
| Was später? | `remaining_later_items`. |
| Näher an grün? | **Ja** für Einstieg & Viewer-Erwartung; **teilweise** für Inbox/Operations. |
