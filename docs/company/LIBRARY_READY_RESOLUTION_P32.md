# Library-ready Type Resolution (P32)

**Version:** 2026-03-10

## Betroffener Typ (aus P30)

| Typ | P30-Reifegrad | P32-Entscheidung |
|-----|--------------|-----------------|
| Proforma Invoice | ⏳ Library-ready | ✅ Produktivierung in P33 |

## Bestehende Registrierungen

| Baustein | Status | Quelle |
|----------|--------|--------|
| `DocumentChainType` | ✅ Registriert | `document-lifecycle.ts` |
| Consumer `proforma_invoice_pdf` | ✅ Registriert | `effective-context.ts` |
| Chain-Mapping | ✅ Registriert | `document-chain.ts` |
| `DocumentMetaSummary` | ✅ Erweitert | `DocumentMetaSummary.tsx` |
| `DocumentStatusConsequences` | ✅ Erweitert | `DocumentStatusConsequences.tsx` |
| DB-Tabelle | ❌ Fehlt | — |
| UI-Routen (List, Detail, Create) | ❌ Fehlen | — |
| Navigation | ❌ Fehlt | — |
| i18n | ❌ Fehlt | — |

## Produktentscheidung

**Proforma Invoice wird jetzt produktiviert (P33).**

### Begründung

1. **Fachlicher Nutzen:** Proforma-Rechnungen sind im internationalen Handel und bei Vorabzahlung Standard.
2. **Plattformbereitschaft:** ChainType, Consumer und Mappings sind vollständig registriert.
3. **Datenbasis:** Invoice-Datenmodell kann als Referenz dienen.
4. **Abgrenzung:** Keine steuerrechtliche Wirkung → kein Nummernkreis, kein Mahnsystem, kein Credit Note.

## Keine Migration oder Code-Änderung in P32

P32 ist eine Entscheidungsphase. Die Umsetzung erfolgt in P33.
