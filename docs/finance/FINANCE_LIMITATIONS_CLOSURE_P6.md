# Finance Documented Limitations Closure (P6)

**Version:** 2026-03-10

## Klassifikation aller P5-Einschränkungen

| Einschränkung | Dokumenttyp | Entscheidung | Begründung |
|-------------|------------|-------------|-----------|
| Credit Notes nicht in Navigation | Credit Note | ✅ Sofort behoben | Route + Nav-Eintrag ergänzt |
| Credit Notes keine Create-Seite | Credit Note | ✅ Sofort behoben | `/new` Seite erstellt |
| Order PDF-Export | Order | ⏳ Bewusst später | Template-Pipeline bereit, PDF bei Template-Erstellung |
| Order Mail-Versand | Order | ❌ Dauerhaft nicht anwendbar | Orders sind interne Dokumente |
| Credit Note Mail-Versand | Credit Note | ⏳ Bewusst später | Provider bereit, fachlich selten |
| Credit Note PDF-Export | Credit Note | ⏳ Bewusst später | Template-Pipeline bereit |
| Stateful Smoke-Tests | Alle | ⏳ Bewusst später | Benötigt DB-Setup |
| Resend Live-Test | Mail | ⏳ Bewusst später | Benötigt API-Key |

## Umgesetzte Maßnahmen

1. **Credit Notes in Navigation**: `Routes.finance.creditNotes` + Layout-Eintrag in allen 8 Sprachen
2. **Credit Notes Create-Seite**: `/finance-core-credit-notes/new` mit `requireFinanceWrite`
3. **i18n**: `nav.creditNotes` und `financeCreditNotes.newCreditNote` in 8 Sprachen

## Keine Migration erforderlich

P6 erfordert keine Datenbankänderungen.
