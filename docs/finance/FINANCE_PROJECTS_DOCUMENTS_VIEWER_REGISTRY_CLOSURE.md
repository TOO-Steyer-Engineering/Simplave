# Finance + Projects — Documents / Viewer / Registry: Closure-Hauptdokument (DVR-08-01)

**Quelle:** `finance_projects_closure_08_of_13_documents_viewer_registry_closure.json` (Deliverable DVR-08-01).  
**Modus:** `decide_now_execute_where_ready` / `allowed_productive_changes: true` (ohne Migration).  
**Registry:** `src/lib/finance/finance-projects-documents-viewer-registry-closure-scope.ts`.

---

## 1. Executive Summary

Der Bereich **Finance Documents / Viewer / Registry** war in den Audits als **heterogen „gelb“** beschrieben: Pfade existieren, die **semantische Einordnung** für Nutzer war jedoch an der zentralen Einstiegsseite **`/dashboard/finance/documents`** schwach. In diesem Block wurde **entschieden**, welche Bausteine **bereits abschlussreif** sind (Registry, dokumentnahe Core-Detailseiten mit Attachment-Pipeline) und wo **keine künstliche Großbaustelle** sinnvoll ist. **Umgesetzt** wurde eine **sichtbare Stabilisierung** des Documents-Hubs mit **Finance-Gate**, **Navigation** zu Inbox, Operations, Registry und zentralen dokumentnahen Core-Routen sowie **expliziter Read-only-/Viewer-Klarstellung** — **ohne** neue globale Viewer-Architektur und **ohne** Migration.

---

## 2. Problemabgrenzung

- **Im Scope:** Finance-Dokumente unter `dashboard/finance/documents`, Document Registry, dokumentnahe Core-Flächen (Spesenbelege, Quittungen, Zahlungsbestätigungen, Proforma, Lieferscheine), Viewer-/Preview-**Realität** (dezentral auf Detailseiten).
- **Nicht im Scope:** OCR/KI, globaler DMS-Refactor, neue externe Viewer-Integrationen (JSON `must_not`).
- **Abgrenzung Migration:** Standardannahme eingehalten — **keine** neue Migration.

---

## 3. Bestehende Documents-/Viewer-/Registry-Bausteine

| Baustein | Kurzbeschreibung |
|----------|------------------|
| `finance/documents/page.tsx` | Zentraler Einstieg (vorher minimal). |
| `finance/documents/inbox` | Inbox/Triage mit `requireFinanceRead`. |
| `finance/documents/operations` | Großes Operations-Cockpit. |
| `finance/document-registry` | Typgefilterte Registry mit Deep-Links. |
| `finance-core-expense-receipts` | Operative Belege inkl. Attachment-/Policy-Kette auf Detailseite. |
| `finance-core-payment-confirmations`, `finance-core-receipts` | Listen + Detailpfade. |
| `finance-core-proforma-invoices`, `finance-core-delivery-notes` | Dokumenttypen der Finance-Gruppe „documents“. |

**Viewer:** Im Repo **keine** separate globale Finance-„Viewer-Route“ identifiziert; Vorschau/Anhänge folgen dem **Detailseiten- + Attachment-Pipeline-Muster**.

---

## 4. Decision-Matrix

Vollständige Tabelle: **`docs/finance/FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_DECISION_MATRIX.md`**.

---

## 5. Direkt geschlossene oder umgesetzte Punkte

- **Documents-Hub:** von Platzhalter zu **navigierbarer, gated Hub-Seite** mit **Callouts** und **CTAs** (DVR-08-Umsetzung).
- **Viewer-Klarstellung:** offizielle Produktposition: **kein** separater globaler Viewer — **Vorschau auf Detailseiten** (sichtbar im Hub-Text).
- **Registry & Core-Dokumente:** fachlich als **„close_now“** eingestuft (bereits tragfähig); Hub **verlinkt** die Einstiege konsistent über `Routes.finance`.

---

## 6. Bewusst spätere oder ausgelagerte Punkte

- **Inbox/Operations:** vertiefte Daten-/Work-Item-Ausbaustufen → **defer_with_scope_label** (eigenes Audit/Backlog).
- **Globale Viewer-Route:** nur falls später Produktentscheid — aktuell **bewusst nicht** vorgesehen.

---

## 7. Auswirkung auf die bisherigen Audits

- Der gelbe Block **„Documents/Viewer/Registry“** wird für den **Einstieg `/finance/documents`** **ehrlicher und navigierbar**; bestehende Audit-Aussagen zu **heterogenität** adressieren primär die **fehlende Hub-Einordnung** — diese Lücke ist geschlossen.  
- Tiefer liegende Operations-/Inbox-Nachweise bleiben **explizit** als später markiert.

---

## 8. Ehrliches Abschlussurteil für diesen Block

- **Ja:** Es gibt **echte Repo-Umsetzung** (Hub + i18n + Test) und **klare Schließeinordnung** für Registry/Core-Dokumente **ohne** Datenfusion oder Migration.  
- **Teilweise gelb:** Inbox/Operations bleiben **funktional breit** und **nicht** in diesem Block konsolidiert — **bewusst** und **beschriftet**.

---

## `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Welche Bausteine wurden jetzt geschlossen oder verbessert? | Hub **stabilisiert**; Registry/Core-Dokumente **als bereits tragfähig geschlossen** (Doku+Links); Viewer-Modell **textlich fixiert**. |
| Welche echten Repo-Änderungen? | Siehe **`FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_CLOSURE_SUMMARY.md`** → `changed_files` / `new_files`. |
| Was bleibt später? | Inbox/Operations-Tiefe; ggf. globale Viewer-Entscheidung. |
| Näher an „grün“? | **Ja** für den **Documents-Einstieg** und die **Viewer-Erwartungshaltung**; Operations/Inbox **noch nicht** vollständig „grün“. |
