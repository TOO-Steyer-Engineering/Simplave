# i18n UI Smoke Checklist

Manuelle Checkliste pro Sprache, um Hardcoded Strings und Platzhalter im UI zu finden.

## Sprachen

DE, EN, ES, IT, NL, RU, PL, FR (8 Sprachen)

**Vorgehen:** Sprache über TopBar-Session-Switcher setzen, dann die Bereiche durchgehen.

## Kernbereiche

| Bereich | Route | Checks |
|---------|-------|--------|
| Dashboard | `/dashboard` | Übersicht, Widgets, leere Zustände |
| Projects | `/dashboard/projects` | Projektliste, Detail, Portfolio |
| Finance | `/dashboard/finance` | Kunden, Rechnungen, Angebote |
| HR | `/dashboard/hr` | Mitarbeiter, Verträge, Qualifikationen |
| Planning | `/dashboard/planning` | Kalender, Planungstypen |
| Self-Service | `/dashboard/self-service` | Portal, Formulare |
| Settings | `/settings` | Allgemein, Unternehmen, Module, Plus |
| Support | `/support` | Tickets, Docs, Changelog |

## Explizite Checks

- [ ] **Sidebar Labels** – Alle Navigationspunkte zeigen übersetzte Labels (kein `nav.*`)
- [ ] **Page Titles (H1)** – Seitenüberschriften übersetzt
- [ ] **Buttons/CTAs** – Speichern, Abbrechen, Erstellen etc. übersetzt
- [ ] **Empty States** – „Keine Daten“, „Noch keine Einträge“ etc.
- [ ] **Toasts** – Erfolgs-/Fehlermeldungen übersetzt
- [ ] **Form placeholders** – Suchfeld, E-Mail, Name etc.
- [ ] **Table headers** – Spaltenüberschriften übersetzt
- [ ] **Dialog titles** – Modal-Überschriften übersetzt
- [ ] **Error banners** – Fehlermeldungen übersetzt

## Pro Sprache

Für jede der 8 Sprachen:

1. TopBar → Sprache wählen
2. Alle Kernbereiche durchklicken
3. Checkliste abhaken
4. Auffälligkeiten notieren (Route + sichtbarer Text)

## How to report

Bei Fund eines Hardcoded-Strings oder Platzhalters:

- **Screenshot** (optional, hilfreich)
- **Route** – z.B. `/dashboard/settings/overview`
- **Sprache** – z.B. FR
- **Sichtbarer Text** – z.B. `nav.settingsGeneral` oder `Speichern` (wenn hardcoded)

Beispiel-Report:

```
Route: /dashboard/hr/employees
Sprache: FR
Problem: Button zeigt "Speichern" statt übersetzter Text
```
