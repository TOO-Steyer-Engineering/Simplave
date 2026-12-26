# KI-Belegscan (Finanzen)

Stand: 2026-08-24 — Sidebar **Finanzen → Belegscan** (Dialog). Drei Wege:
**KI** (Vision), **OCR** (Tesseract + Regeln), **Manuell**.

## Datensouveränität

Die Auswertung läuft ausschließlich über den bestehenden lokalen Atlas
(Ollama/vLLM, `src/lib/ai/local-llm-client.ts` mit Egress-Guard
`isInternalLlmHost`). Neu: multimodale Unterstützung
(`generateLocalVisionCompletion`) mit eigenem Vision-Modell:

| Variable | Default | Zweck |
|---|---|---|
| `ERP_AI_VISION_MODEL` (bzw. runtime-config `ai.visionModel`) | = `ERP_AI_MODEL` | Vision-Modell für den Belegscan, z. B. `qwen2.5vl` oder `minicpm-v` |

Empfehlung: `docker exec -it ai ollama pull qwen2.5vl` (OCR-stark, auch für
deutsche Belege) und `ai.visionModel` entsprechend setzen.

## Ablauf

```
Popup: KI | OCR | Manuell
  Manuell → Scan ohne Datei → needs_review
  KI/OCR → Foto/PDF → Upload (finance-documents-Bucket + core.files)
        → finance.receipt_scans (extraction_method: ai | ocr)
        → status extracting, Job per after()
        → KI: Bild Vision | PDF mit Text Text-LLM | Scan-PDF Poppler+Vision
        → OCR: Tesseract deu+eng + Regeln (ocr-parse.ts)
        → Matching / Rückfragen → needs_review | ready
        → Bestätigen → finance.expense_receipts
```

- **Rückfragen-Prinzip** (Kernanforderung): Es wird nie stillschweigend ein
  Beleg aus unsicheren Daten erzeugt. Fragen entstehen bei mehrdeutigem oder
  fehlendem Lieferanten-Match (Optionen: Kandidaten, „Unbekannt/neu", Freitext),
  immer für Projekt- und Personalzuordnung (überspringbar) sowie bei unsicherem
  Betrag/Datum/Kategorie (Konfidenz-Schwellen in `types.ts`).
- **Matching**: Namens-Scoring ohne externe Abhängigkeiten
  (Token-Überlappung, Rechtsform-Suffixe ignoriert); eindeutige Treffer
  (Score ≥ 0.9, kein zweiter Kandidat ≥ 0.9) werden automatisch zugeordnet.
- **Mitarbeiterliste** für die Personalzuordnung kommt über den Service-Client
  (nur id + Name), da Finance-Benutzer nicht zwingend HR-Leserechte haben.

## Dateien

- Migration: `database/migrations/20260706150000_finance_receipt_scan.sql`
  plus `20260824150000_receipt_scan_extraction_method.sql` (`extraction_method`).
- Logik: `src/lib/finance/receipt-scan/` — `types.ts`, `parse.ts` (pure, getestet),
  `questions.ts` (pure, getestet), `extract.server.ts`, `match.server.ts`.
- UI/Actions: `src/app/(main)/dashboard/finance/belegscan/`.
- Vision-Client: `src/lib/ai/local-llm-client.ts` (`generateLocalVisionCompletion`),
  Konfig in `src/lib/ai/ai-config.ts`.
- OCR: Tesseract + Poppler im App-Prozess (`ocr-extract.server.ts`, `pdf-render.server.ts`).

## Host-Pakete

| Umgebung | Pakete |
|---|---|
| Dev-Sim-Image | `tesseract-ocr tesseract-ocr-deu poppler-utils` (`scripts/dev-sim/Dockerfile`) |
| Produktion | dieselben via `scripts/prod/install-prod.sh` |
| Native (macOS) | `brew install tesseract tesseract-lang poppler` |

Fehlen die Binaries, bleibt die OCR-Karte klickbar und der Job endet mit `ocr_unavailable`.

## Grenzen / Ausbau

- OCR füllt Felder per Regeln (kein LLM); unsichere Werte bleiben leer.
- Es entsteht immer ein **Ausgabenbeleg-Entwurf**; erkannte Ausgangsrechnungen
  (documentKind) werden noch nicht gesondert behandelt.
- Personalzuordnung landet in `notes_internal` des Belegs (die
  expense_receipts-Tabelle hat keine Mitarbeiter-Spalte).
- KI- und OCR-Jobs laufen nach dem Upload per `after()`; das Popup pollt `extracting`.
