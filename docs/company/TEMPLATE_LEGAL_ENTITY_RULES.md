# Template Legal Entity Rules (D15)

**Version:** 2026-03-08

## Scope-Ebenen

| Scope | Beschreibung |
|-------|-------------|
| `tenant_default` | Template gilt tenantweit (Standard) |
| `legal_entity_specific` | Template ist an einen bestimmten Rechtsträger gebunden |

## Auflösungsreihenfolge (Resolution Order)

1. **Explizite Template-Auswahl** → gewinnt immer
2. **Matching `legal_entity_specific` Template** → wenn `legal_entity_id` gesetzt und passendes Template existiert
3. **`tenant_default` Template** → Fallback

## Regeln

- Tenant-weite Templates bleiben zulässig und sind der Standard.
- Rechtsträgerspezifische Templates sind opt-in.
- Keine Vervielfachung identischer Templates ohne Zuordnungslogik.
- Render-Kontext berücksichtigt `legal_entity_id` über den bestehenden Effective Context.
- `resolveCompanyVariable` bleibt zentral.

## Schema

- `templates_core.template_definitions.legal_entity_id` (optional) – Bindung an Rechtsträger
- `templates_core.template_definitions.scope` – `tenant_default` | `legal_entity_specific`
- Bestehende Templates ohne `legal_entity_id` sind automatisch `tenant_default`.

## Preview vs. Finaler Render

| Kontext | Verhalten |
|---------|-----------|
| Preview | Live, flexibel, zeigt rechtsträgerbezogenen Kontext |
| Finaler Render | Snapshot-Pflicht, Template-Scope + Snapshot konsistent |
