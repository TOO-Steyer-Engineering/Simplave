# i18n Audit (all keys)

Audits i18n key usage in:

- `src/app`
- `src/lib`
- `src/components`

Against message files:

- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts`

## How it works

Message files may be in either of these shapes and are supported:

- `export default { ... }`
- `const <name> = { ... }; export default <name>;`
- `export const <name> = { ... }; export default <name>;`

The script strips the TS preamble and parses the remaining object literal. No changes to message files are needed.

## Run

```bash
cd /Users/erika.musterfrau/Documents/Github/Easy_ERP
python3 scripts/i18n_audit_all_keys.py
```

- Exit code **0**: all used keys exist in all languages
- Exit code **1**: missing keys found (printed per language)

## Notes

- Only `t("...")` and `t('...')` are extracted from code.
- Template-string keys `t(`...`)` are intentionally ignored to avoid false positives.
