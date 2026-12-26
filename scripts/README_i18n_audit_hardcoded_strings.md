# i18n Hardcoded Strings Audit

Scannt `src/app`, `src/components`, `src/lib` nach potenziell sichtbaren Hardcoded-Strings in TS/TSX/JS/JSX und gibt einen Report aus.

## Zweck

Ergänzende i18n-Qualitätssicherung: Findet UI-Strings, die nicht über `t(...)` oder `formatMessage` übersetzt werden.

## Installation

Keine – nur Python-Standardbibliothek erforderlich.

## Usage

```bash
cd /Users/erika.musterfrau/Documents/Github/Easy_ERP
python3 scripts/i18n_audit_hardcoded_strings.py
```

### Optionen

| Option | Beschreibung |
|--------|--------------|
| `--format text` | Text-Report (Standard) |
| `--format json` | JSON-Report |
| `--out <path>` | JSON in Datei schreiben (nur bei `--format json`) |
| `--ignore <glob>` | Zusätzliche Glob-Patterns ignorieren (mehrfach) |

### Beispiele

```bash
# Text-Report (Standard)
python3 scripts/i18n_audit_hardcoded_strings.py

# JSON-Report in Datei
python3 scripts/i18n_audit_hardcoded_strings.py --format json --out hardcode-report.json

# Bestimmte Pfade ignorieren
python3 scripts/i18n_audit_hardcoded_strings.py --ignore "**/supabase-test/**" --ignore "**/*.test.*"
```

## Exit-Codes

- **0**: Keine Findings
- **1**: Findings vorhanden (Datei, Zeile, Typ, Auszug werden ausgegeben)

## Fundtypen

| ID | Beschreibung |
|----|--------------|
| HC-JSX-TEXT | Plain JSX-Text zwischen `>` und `<` |
| HC-ATTR-STRING | String in `placeholder`, `title`, `aria-label`, `alt`, `label`, `helperText` |
| HC-TOAST-ALERT-CONFIRM | Hardcoded Strings in `toast`, `alert`, `confirm`, `prompt` |
| HC-BUTTON-LINK-TEXT | Hardcoded Kindertexte von `<button>`, `<a>`, `<Link>` |

## Fix-Workflow

1. **Key in de.ts definieren** – z.B. `common.save: "Speichern"`
2. **In alle 7 Sprachen übersetzen** – en, es, it, nl, ru, pl, fr
3. **UI ersetzen** – z.B. `<button>Speichern</button>` → `<button>{t("common.save")}</button>`
4. **Script erneut laufen lassen** – `python3 scripts/i18n_audit_hardcoded_strings.py` bis Exit 0

## Tipps zum Fixen

- Nutze bestehende Keys aus `de.ts` wo möglich
- Gruppiere neue Keys logisch (z.B. `nav.*`, `common.*`, `settings.*`)
- Placeholder: `placeholder={t("common.searchPlaceholder")}`
- Buttons: `{t("common.save")}` statt `"Speichern"`
- Toasts: `toast(t("common.saved"))` statt `toast("Gespeichert")`

## Ignore Rules (Phase 4 Policy)

**Policy:** Ein Finding darf nur ignoriert werden, wenn es einen der erlaubten Ignore-Fälle trifft. Alle Ignores müssen explizit sein (via `--ignore`-Globs oder In-Script-ignore-Patterns) und hier dokumentiert.

### Erlaubte Ignore-Fälle

| ID | Fall | Beispiele | Aktion |
|----|------|-----------|--------|
| IGN-01 | Non-user-facing Developer/Debug-Output | `console.log`, Debug-Labels hinter Dev-Flags | Ignorieren nur wenn UI nicht von Nicht-Admins erreichbar ODER klar als Dev-only markiert |
| IGN-02 | Rein technische Strings | Route-Segmente, CSS-Klassen, `data-testid`, Machine-Keys, Enum-Codes | Ignorieren; sicherstellen, dass nicht für Endnutzer sichtbar |
| IGN-03 | Eigennamen / Marken | Easy_ERP, Supabase, PostgreSQL | Unverändert lassen; nicht übersetzen |
| IGN-04 | User-generated Content | Notizen, Kommentare, Namen, hochgeladene Dateinamen | Niemals übersetzen; Audit-Tool darf Variablen nicht als Hardcoded-Strings behandeln |

### Nicht erlaubt zu ignorieren

- Buttons, Links, Nav-Labels, Überschriften, Form-Labels, Placeholders, Toast/Alert/Confirm-Strings
- Empty States und Helper-Text auf user-facing Seiten

### Beispiel für `--ignore`-Globs

```bash
# Dev-only / Test-Seiten
python3 scripts/i18n_audit_hardcoded_strings.py --ignore "**/supabase-test/**" --ignore "**/*.test.*"
```
