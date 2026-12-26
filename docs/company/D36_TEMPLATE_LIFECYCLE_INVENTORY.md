# D36 Template Lifecycle Inventory

**Version:** 2026-03-08

## Reused Assets

| Asset | Status |
|-------|--------|
| `template_definitions.status` (draft/active/archived) | ✅ Bestehend – erweitern um `review_ready`, `deprecated` |
| `template_versions.is_active` | ✅ Bestehend – genau eine aktive Version pro Template |
| `resolve-template.ts` | ✅ Bestehend – Resolution mit Legal Entity Support |
| Template Library CRUD Actions | ✅ Bestehend – `createTemplate`, `updateTemplateMeta`, `archiveTemplate` etc. |
| Template Detail Page | ✅ Bestehend – Status, Scope, Versions, Preview |
| `templates_plus.permission_definitions` | ✅ Bestehend – `templates.manage`, `templates.use` |

## Missing Lifecycle Pieces

| Gap | Beschreibung |
|-----|--------------|
| Kein `review_ready`-Status | Kein Readiness-Gate vor Aktivierung |
| Kein `deprecated`-Status | Kein sanfter Auslauf-Status |
| Keine Validierung vor Aktivierung | Leere Templates können aktiviert werden |
| Keine Lifecycle-Governance-Regeln | Wer darf aktivieren/archivieren? Nur RLS, nicht App-Layer |

## Overlap Risks

- Template Library-Seiten haben keine expliziten Permission-Guards (nur RLS auf DB-Ebene)
- `archiveTemplate` prüft keine Version-Abhängigkeiten
