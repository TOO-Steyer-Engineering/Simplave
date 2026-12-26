# i18n Hardcode Remediation Strategy

Remediation-Strategie für Hardcoded-Strings (i18n hardcode audit findings).

## Ziel

- Alle vom Script `scripts/i18n_audit_hardcoded_strings.py` gefundenen Hardcoded-Strings eliminieren oder explizit begründen.
- UI vollständig übersetzbar für 8 Sprachen (de, en, es, it, nl, ru, pl, fr).
- Tenant-Default-Locale persistent (Settings → Language & Region); Session-Locale-Override bleibt session-only (TopBar-Switcher).

## Definition of Done

| Check | Erwartung |
|-------|-----------|
| `python3 scripts/i18n_audit_all_keys.py` | Exit 0; alle Keys in allen Sprachen |
| `python3 scripts/i18n_audit_hardcoded_strings.py --format text` | Exit 0; keine Findings nach Ignore-Regeln |
| `npm run lint` | Exit 0 |
| `npm run build` | Exit 0 |

Optional: UI-Smoke-Checklist für alle 8 Sprachen manuell ausführen.

## Work Plan

### Phase 0: Baseline-Report

```bash
python3 scripts/i18n_audit_hardcoded_strings.py --format json --out tmp/i18n_hardcode_report.json || true
python3 scripts/i18n_audit_all_keys.py
```

- `tmp/i18n_hardcode_report.json` nicht committen (lokal für Triage).
- PR-Beschreibung: Baseline-Counts pro Typ (HC-JSX-TEXT, HC-ATTR-STRING, etc.).

### Phase 1: Triage & Priorisierung

**Priorität 1 (zuerst):**
- TopBar / Hauptnavigation / Sidebar-Labels
- Settings-Übersichtskarten und Überschriften
- Auth/Logout-Labels & gemeinsame Action-Buttons
- Globale Banners/Toasts (Erfolg/Fehler), Bestätigungen

**Priorität 2:**
- Dashboard-Listen (Tabellen, Filter, Empty-States)
- Create/Edit-Formulare (Labels, Placeholders, Validierungsmeldungen)
- Dialoge/Modals (Titel, Buttons, Hilfetext)

**Priorität 3:**
- Low-Traffic-Support-Seiten, tief verschachtelte Plus-Seiten
- Developer-only / Diagnostik-Seiten (trotzdem i18n wenn user-facing)

**Vorgehen:** Findings nach Datei und Typ buckeln. Kleine PRs (50–150 Findings pro PR).

### Phase 2: Systematische Fix-Kategorien

| Kategorie | Finding-Typen | Regeln |
|-----------|---------------|--------|
| HC-01 Inline JSX | HC-JSX-TEXT, HC-BUTTON-LINK-TEXT | Ersetze mit `t('...')`; volle Phrase-Keys statt Konkatenation |
| HC-02 Placeholder/Labels | HC-ATTR-STRING | Ersetze placeholder=, title=, aria-label=, alt=, label mit `t('...')` |
| HC-03 Alerts/Toasts | HC-TOAST-ALERT-CONFIRM | Ersetze mit `t('...')`; gemeinsame Meldungen unter common.* oder notifications.* |

**Key-Naming:**
- Gruppierung nach Domain: `finance.orders.*`, `hr.employees.*`, `settings.appLocale.*`
- Shared UI: `common.*`, `nav.*`, `errors.*`, `validation.*`, `actions.*`
- Beispiele: `common.save`, `common.cancel`, `actions.create`, `errors.network`, `validation.required`

### Phase 3: Keys & Übersetzungen hinzufügen

- Jeder neue Key in allen 8 Sprachdateien in derselben PR.
- Kurze, korrekte Übersetzungen bevorzugen.
- Bestehende Übersetzungen nur bei Konsistenz-Bedarf ändern.

**Übersetzungs-Richtlinien:**
- Title Case nur wo im Modul bereits verwendet.
- Interpunktion konsistent.
- Produktnamen (Easy_ERP) und technische IDs (UUID, API) nicht übersetzen.

### Phase 4: Ignore-Regeln

Siehe `scripts/README_i18n_audit_hardcoded_strings.md` – Abschnitt „Ignore Rules“.

### Phase 5: UI-Smoke nach Batches

- Nach jedem Batch-PR: Smoke-Checklist mindestens für de/en/fr.
- Nach finalem PR (Audit-Count = 0): volle 8-Sprachen-Smoke-Checklist.

## Implementierungs-Constraints

- Keine neuen Locale-Quellen; getEffectiveLocale-Priorität unverändert.
- Session-Override bleibt session-only (Cookie ohne expires/maxAge).
- Keine Auto-Übersetzung zur Laufzeit; alle Übersetzungen aus Message-Dateien.
- Keine Änderung an Routes oder Navigation.

**Coding Rules:**
- Keine any/unsafe casts; strikte Typisierung.
- Keine neuen Dependencies.
- Kleine, reviewbare PRs; keine gemischten Refactors.

## Ausführung pro Batch

```bash
python3 scripts/i18n_audit_hardcoded_strings.py --format json --out tmp/i18n_hardcode_report.json || true
python3 scripts/i18n_audit_all_keys.py
npm run lint
npm run build
```

**Commit-Message:** `i18n: replace hardcoded strings (batch N)`
