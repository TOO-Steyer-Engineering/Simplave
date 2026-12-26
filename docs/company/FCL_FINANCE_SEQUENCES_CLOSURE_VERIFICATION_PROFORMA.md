# FCL: Finance-Nummernkreise – Abschlussverifikation & Proforma-Tracking

Bezug: `cursor_finance_sequences_closure_verification_proforma.json` (FCL-01–FCL-05).  
Vorgänger: `FSEQ_FINANCE_DOCUMENT_TYPES_SEQUENCE_RUNTIME.md`, `SQP_SEQUENCES_UI_AND_RUNTIME.md`.

---

## FCL-01 – Ziel-DB-Ausrollung und Migrationsstatus

### Relevante Migrationen (Repo-Stand)

Diese Dateien müssen auf **jeder Ziel-DB** (lokal, Staging, Produktion) angewendet sein, damit Code und DB zum Finance-Sequenzmodell passen:

| Migration (Dateiname) | Zweck |
|----------------------|--------|
| `20260208000400_core_0004_number_sequences.sql` | Basis `core.number_sequences` |
| `20260318200000_number_sequences_expand_types_rls_runtime.sql` | Typen inkl. Finance, `next_number_or_null`, `try_next_core_sequence_number`, Invoice-RPC mit Core-Sequenz |
| `20260322200000_finance_dunning_delivery_rls_finance_role.sql` | RLS Mahnung/Lieferschein: `current_tenant_id()` + `has_finance_role()` |

### Ausrollstatus (bewusst nicht „automatisch erledigt“)

- **Im Repo:** Die Dateien liegen unter `supabase/migrations/`.  
- **Auf der Ziel-DB:** Status ist **umgebungsabhängig** und muss pro Umgebung geprüft werden.  
- **Ohne bestätigtes `db push` / CI-Deploy auf die Ziel-DB** darf die Finance-Sequenzphase **nicht** als fachlich abgeschlossen gelten.

### Konkrete Prüfschritte (manuell)

1. Lokal/Staging: `supabase migration list` (oder Dashboard „Migration history“) – obige Versionen **applied**.  
2. Bei Abweichung: `npm run db:push` bzw. CI-Pipeline deployen, die Migrationen anwendet.  
3. Ergebnis hier oder im Ticket festhalten: *welche Umgebung*, *welcher Zeitpunkt*, *applied ja/nein*.

### Repo-seitiger Mindestcheck (ohne DB-Verbindung)

```bash
npm run verify:finance-sequence-migrations
```

Prüft nur, dass die erwarteten Migrations**dateien** im Repo existieren (siehe `scripts/verify/finance-sequence-migration-files.mjs`).

---

## FCL-02 – End-to-End-Verifikation (verdrahtete Finance-Dokumenttypen)

**Hinweis:** Die folgenden Punkte sind **manuelle** Checks; Cursor/CI können sie nicht „grün“ melden ohne laufende App + DB.

### Checkliste pro Typ

Für jeden Typ: Datensatz anlegen (bzw. Statuswechsel wo vorgesehen) → Nummer notieren → Seite neu laden → Nummer mit **Einstellungen → Finanz → Nummernkreise** (passender `type`) abgleichen.

| Typ | Typischer Flow / Ort im Code |
|-----|------------------------------|
| Angebot | Senden: `setOfferStatusSent` – `offer_number` |
| Rechnung | `assignInvoiceNumber` / Issue: `finance_next_invoice_number` |
| Mahnung | Neu: `createDunningNotice` – `dunning_number` |
| Lieferschein | Neu: `createDeliveryNote` – `delivery_note_number` |
| Auftrag | Neu: `createOrder` – `order_number` |
| Gutschrift | Neu: `createCreditNote` – `credit_note_number` |
| Quittung | Neu: `createReceipt` – `receipt_number` (optional manuell) |
| Zahlungsbestätigung | Neu: `createPaymentConfirmation` – `confirmation_number` |
| Ausgabenbeleg | Neu: `createExpenseReceipt` – `expense_number` |

### Abweichungen dokumentieren

Wenn ein Flow nur teilweise geht (z. B. leere Liste weil keine `finance.invoices`), im Ticket/Notiz festhalten – **nicht** als „voll verifiziert“ werten.

---

## FCL-03 – Template-, Preview- und Ausgabekonsistenz

### Regel

`document.number` / `documentNumber` im Template-Kontext müssen **dieselbe persistierte Nummer** sein wie auf der Finance-Detailseite (nach Reload).

### Code-Stand (Verifikation zum Abschlusszeitpunkt)

- **Registry & Print-Check:** `src/lib/templates/document-template-integration.ts` – `document.number` ist als **document.context** dokumentiert; fehlende Nummer erzeugt nur eine **Warning** im Print-Check (`noDocumentNumber`), kein Blocker im Draft.
- **Pipeline:** `src/lib/company/document-render-pipeline.ts` – `documentNumber` wird **unverändert** aus `DocumentRenderPipelineInput` übernommen. Konsistenz hängt davon ab, dass **alle** Aufrufer (Preview, PDF, Mail) die Nummer aus der **gleichen DB-Quelle** wie die UI laden.
- **Hinweis:** `getDocumentRenderPipeline` ist die vorgesehene zentrale Stelle; einzelne PDF-/Preview-Routen müssen beim Rendering-Härtung weiterhin darauf geprüft werden (siehe `DOCUMENT_RENDERING_HARDENING_RULES.md`).

### Manuelle Teilprüfung

- Für mindestens einen verifizierten Typ: Template-Vorschau / PDF (falls verfügbar) öffnen und Nummer mit DB-Feld vergleichen.
- Widerspruch → Bug/Issue; **nicht** als FCL-03 erfüllt markieren.

---

## FCL-04 – Proforma: expliziter Restfall (kein stillschweigendes „fertig“)

### Warum noch nicht in derselben Sequence-Logik „abgeschlossen“

1. **Physische Tabelle:** Im Repo liegt **keine** Migration für `finance.proforma_invoices` (siehe auch `docs/finance/PROFORMA_INVOICE_ROLLOUT_P33.md`: UI ist vorbereitet, Tabelle separat anzulegen).  
2. **Create-Flow:** Ohne Tabelle und ohne Server Action analog zu `resolveFinanceDocumentNumber(..., 'proforma_invoice')` gibt es **keine** durchgängige Runtime-Vergabe wie bei Order/Dunning/…  
3. **Konstanten/DB:** Der Sequence-Typ `proforma_invoice` ist in `FINANCE_SEQUENCE_TYPES` / `core.number_sequences` CHECK **vorgesehen** – die **End-to-End-Kette Proforma-Dokument ↔ Sequenz** fehlt bis zur Tabellen- und Anlage-Implementierung.

### Scope „nächster Schritt“ (kurz)

1. Migration: `CREATE TABLE finance.proforma_invoices` (inkl. RLS, FKs, `proforma_number` NOT NULL oder Vergabe vor Insert).  
2. Server Action: Anlage mit `resolveFinanceDocumentNumber` / `proforma_invoice`, optional manuelle Override wie bei Quittung.  
3. UI `new` anbinden (statt Platzhalter/leerer Flow, falls noch so).  
4. Erneut FCL-02-Zeile „Proforma“ abhaken.

**Kommunikation:** Proforma **nicht** als vollständig an die zentrale Nummernkreislogik angebunden bezeichnen, bis die Punkte oben erledigt sind.

---

## FCL-05 – Abschlussstatus (Übergabe an nächsten Schritt)

### Verifiziert / implementiert (Code + Tests im Repo)

- Zentrale Hilfen: `try-next-sequence.ts`, `finance-document-sequence.ts`, `FINANCE_SEQUENCE_TYPES`.  
- Verdrahtete Create-/Send-Flows: siehe FSEQ-Tabelle (ohne Proforma-Runtime).  
- Build/Test: `npm run build`, Vitest für Sequenz-Helfer (siehe FSEQ).  
- Doku: FSEQ, SQP, **dieses FCL-Dokument**.

### Bewusst offen / umgebungsabhängig

| Punkt | Status |
|-------|--------|
| Migrationen auf **konkreter** Ziel-DB | Muss pro Umgebung bestätigt werden (FCL-01) |
| Manuelle E2E-Checks FCL-02 | Checkliste abarbeiten, nicht durch Repo ersetzbar |
| Preview/PDF je Route an persistierter Nummer | FCL-03; Pipeline-Disziplin fortsetzen |
| **Proforma** | Expliziter Restfall (FCL-04) |

### Nächster logischer Arbeitsschritt

1. Ziel-DB: Migrationen verifizieren oder ausrollen.  
2. FCL-02-Checkliste in Staging ausführen.  
3. Proforma: Migration + Create + Sequence wie FCL-04.

---

## Manuelle Gesamt-Checkliste (aus JSON)

- [ ] Migrationen lokal/Staging gegen Liste FCL-01 geprüft  
- [ ] Angebot, Rechnung, Mahnung, Lieferschein, Auftrag, Gutschrift, Quittung, Zahlungsbestätigung, Ausgabenbeleg testweise angelegt / Nummer geprüft  
- [ ] Nummern gegen Finance-Nummernkreis-Settings abgeglichen  
- [ ] Preview/Template vs. persistierte Nummer verglichen (Stichprobe)  
- [ ] Proforma explizit als offener Restfall zur Kenntnis genommen (FCL-04)
