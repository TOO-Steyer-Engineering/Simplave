# SQP: Nummernkreis-UI, Design ohne Mandant, Runtime (Audit & Umsetzung)

Bezug: `cursor_sequences_ui_and_design_fix_plus_runtime_verification.json` (Work-Packages SQP-01–SQP-09).

## SQP-01 – Audit: Abweichungen HR / Projekte / Finanz

| Aspekt | Ursache (vorher) | Stand (nachher) |
|--------|------------------|-----------------|
| Button „Neuer Nummernkreis“ nur in einem Bereich sichtbar | `canConfigure` blendete den Primärbutton aus, wenn die rollen-/rechteabhängige Schreibrechte fehlten. | Der Button wird **immer** gerendert; fehlende Rechte führen auf der Zielseite zu `?error=forbidden` bzw. Redirect der Server-Actions. |
| Finanz: Dokumenttyp im Formular | Ein Auswahlfeld „Typ“ war nötig, obwohl mehrere Finanz-Typen existieren. | **Chooser** unter `/settings/modules/finance/sequences/new` → pro Typ `/new/[documentType]`; im Formular nur verstecktes `type`. |
| HR / Projekte | Typ implizit (`employee` / `project`). | `fixedSequenceType` aus Route/Modul, **Reset-Regel** bei HR ausgeblendet (`employee` immer `never`). |

## SQP-02 – Formular

- Sichtbares Feld **Typ** entfernt; `type` per Hidden-Input.
- UI-Label **Infix** → **Trennung** (`financeSequences.separator`), technisch weiter `format_infix`.
- **Reset-Regel** mit Hilfetext (`resetPolicyHelp`); bei Personalnummern ausgeblendet und serverseitig `never`.

## SQP-05 – Design / Primärfarbe ohne Mandant

- Spalten `profiles.ui_primary_color`, `ui_secondary_color`, `ui_accent_color`, `ui_gui_scale`.
- `loadBranding` / `saveCompanyThemeColors`: ohne effektiven `getSessionTenantId()` → Lesen/Schreiben dieser Spalten.
- RLS `profiles`: Policy **„select self or same tenant“**, damit die eigene Zeile auch bei `current_tenant_id() IS NULL` lesbar ist.

## SQP-06 / 07 – Runtime

- **Rechnungen:** weiter `finance_next_invoice_number` (nutzt `core.next_number_or_null` wo konfiguriert).
- **Angebote:** Beim Übergang „senden“ (`setOfferStatusSent`): fehlende `offer_number` → `try_next_core_sequence_number('offer')`, Fallback deterministisch.
- **Weitere Typen** (Auftrag, Mahnung, …): gleiches Muster bei künftigen Create-/Issue-Flows; zentrale Hilfsfunktion `nextSequenceNumberOrFallback` in `src/lib/sequences/try-next-sequence.ts`.

## SQP-08 – Templates

- `document.number` bezieht sich auf **persistierte** Kontextdaten; Kommentar in `document-template-integration.ts`.

## Tests

- `isFinanceSequenceType`, Vorschau-Logik (bestehende Vitest-Dateien), Build `npm run build`.
