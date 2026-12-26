# Next Document Wave (P42)

**Version:** 2026-03-13

## Ziel

Die nächsten 1–2 Dokumenttypen fachlich priorisieren und für die anschließende saubere Produktivierung vorbereiten.

## Ausgangslage nach P41

| Kategorie | Anzahl |
|-----------|--------|
| Produktive Dokumenttypen | 11 |
| Eingeschränkte Typen | 0 |
| Library-ready Typen | 0 |
| Vorbereitete Typen | 0 |

## Kandidateninventar

| # | Kandidat | Modul | Nutzen | Wiederverwendung | Risiko | Entscheidung |
|---|---------|-------|:---:|:---:|:---:|---|
| 1 | **Expense Receipt** | Finance | ⭐⭐⭐ | ⭐⭐⭐ | Gering | **Top-1 → P42a** |
| 2 | **Payment Confirmation** | Finance | ⭐⭐⭐ | ⭐⭐⭐ | Gering | **Top-2 → P42b** |
| 3 | Timesheet PDF | HR | ⭐⭐ | ⭐⭐ | Mittel | Backlog |
| 4 | Project Report PDF | Projects | ⭐⭐ | ⭐⭐ | Mittel | Backlog |
| 5 | Payslip | HR | ⭐ | ⭐ | Hoch | Backlog |
| 6 | HR Template-Typen | HR | – | – | Hoch | → P43 |
| 7 | Extern signierte Varianten | – | – | – | Hoch | → P44 |

## Priorisierungsergebnis

### Top-1: Expense Receipt (Ausgabenbeleg)

- **Typ:** `expense_receipt`
- **Zweck:** Interner Ausgabenbeleg für Spesen, Material, Betriebsausgaben
- **Statusmodell:** draft → submitted → approved → void
- **Pattern-Basis:** Receipt (P41)
- **Umsetzungs-JSON:** `docs/company/P42a_EXPENSE_RECEIPT_CURSOR_SPEC.json`
- **Nächste Phase:** P42a (direkt umsetzbar)

### Top-2: Payment Confirmation (Zahlungsbestätigung)

- **Typ:** `payment_confirmation`
- **Zweck:** Bestätigung eines Zahlungsvorgangs, verknüpft mit Invoice
- **Statusmodell:** draft → confirmed → void
- **Pattern-Basis:** Receipt (P41)
- **Vorbereitung:** `docs/company/P42b_PAYMENT_CONFIRMATION_PREPARATION.md`
- **Nächste Phase:** P42b (nach Abschluss von P42a)

## Nicht gewählte Typen → Backlog

| Typ | Grund für Zurückstellung | Empfohlene Phase |
|-----|-------------------------|-----------------|
| Timesheet PDF | HR-Zeitdaten benötigen zusätzliche Datenquellen | Spätere Welle |
| Project Report PDF | Projektdaten-Aggregation komplex | Spätere Welle |
| Payslip | Lohndaten → Confidential, hohe Governance | Spätere Welle |
| HR Template-Typen | Strukturelle HR-Template-Authoring-Entscheidung nötig | P43 |
| Extern signierte Varianten | E-Signatur-Anbieter-Entscheidung nötig | P44 |

## Auswirkungen auf Registry, KPI, i18n und Governance

| Bereich | Auswirkung durch P42a/P42b |
|---------|---------------------------|
| Registry | +2 neue Dokumenttypen (expense_receipt, payment_confirmation) |
| KPI | Automatisch via computePlatformKPI – keine Sonderlogik |
| i18n | +2 × ~30 Keys × 8 Sprachen |
| Compliance | Beide standard – kein neuer Sonderfall |
| Signatur | Beide not_applicable – keine neue Config |
| Attachments | Expense Receipt: Beleganhang als Kernbestandteil. Payment Confirmation: optional |

## Nächste Arbeitsphasen

| Phase | Inhalt | Voraussetzung |
|-------|--------|---------------|
| **P42a** | Expense Receipt Productization | Direkt startbar |
| **P42b** | Payment Confirmation Productization | Nach P42a abgeschlossen |
| P43 | HR Template Authoring Gap | Nach P42b |
| P44 | External E-Signature Decision | Nach P43 |
| P45 | Next Closure / Review | Nach P44 |

## Neue Dateien in P42

- `docs/company/P42a_EXPENSE_RECEIPT_CURSOR_SPEC.json` – Umsetzungsreife Cursor-JSON für Expense Receipt
- `docs/company/P42b_PAYMENT_CONFIRMATION_PREPARATION.md` – Vorbereitungsdokumentation für Payment Confirmation
- `docs/company/NEXT_DOCUMENT_WAVE_P42.md` – Dieses Dokument

## Abschlussvalidierung

- ✅ Verbindliche Priorisierung: Expense Receipt (Top-1), Payment Confirmation (Top-2)
- ✅ Direkt umsetzbarer Folgeauftrag für Top-1 liegt vor (P42a_EXPENSE_RECEIPT_CURSOR_SPEC.json)
- ✅ Top-2 ist dokumentiert, nicht unkontrolliert parallel gestartet
- ✅ Auswahl basiert auf nachvollziehbaren Kriterien (Nutzen, Wiederverwendung, Risiko)
- ✅ HR- und E-Signatur-nahe Themen werden nicht mit P42 vermischt
- ✅ Jeder priorisierte Typ hat eine fachliche Definition
- ✅ Governance-Aspekte sind vorab betrachtet
- ✅ Kein neuer halbproduktiver Zwischenzustand erzeugt
