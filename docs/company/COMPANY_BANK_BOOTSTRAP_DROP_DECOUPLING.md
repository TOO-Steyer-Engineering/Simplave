# Company Bank – Bootstrap-Entkopplung und physischer DROP

**PLDG-05:** Analyse der Bootstrap-Abhängigkeit und Sicherstellung, dass der physische DROP technisch möglich ist.

## Bootstrap-Migrationen mit Legacy-Abhängigkeit

| Migration | Liest von | Zweck |
|-----------|-----------|-------|
| `20260324121500_company_bank_accounts.sql` | `tenant_settings.bank_*`, `hr_core_legal_entities.bank_*` | Einmaliger Bootstrap: Erstellung `company_bank_accounts`, Kopie Legacy → kanonisch |
| `20260325120000_company_bank_backfill_review.sql` | dieselben | Deterministischer Backfill, Review-Einträge für Placeholder/Konflikte |

## Warum der physische DROP trotzdem sicher ist

1. **Migrations-Reihenfolge:** Beide Migrationen laufen **vor** der DROP-Migration (späterer Timestamp). Beim Ausführen von `supabase db push` oder `db reset` werden Migrationen in Timestamp-Reihenfolge ausgeführt.

2. **Einmalige Ausführung:** Bootstrap und Backfill sind idempotent und laufen jeweils genau einmal pro Umgebung. Die Legacy-Spalten werden nur zum Zeitpunkt der Migration benötigt.

3. **Keine Laufzeit-Abhängigkeit:** Produktiver App-Code (Resolver, Defaults, Effective Context) liest **keine** `tenant_settings.bank_*` oder `hr_core_legal_entities.bank_*`. Nur Migrationen referenzieren diese Spalten.

4. **Historische Migrationen unverändert:** Bestehende Migrationsdateien werden nicht umgeschrieben. Die DROP-Migration ist eine eigenständige Nachfolge-Migration.

## Technische Bedingung für DROP

Die DROP-Migration muss einen **höheren Timestamp** haben als `20260325120000`. Dann gilt:

- Beim ersten Lauf: Bootstrap → Backfill → (andere Migrationen) → DROP
- Nach DROP: Spalten physisch entfernt; Bootstrap/Backfill laufen nicht erneut
- Bei neuem `db reset`: Alle Migrationen laufen erneut in Reihenfolge; DROP läuft zuletzt und entfernt die Spalten nach erfolgreichem Bootstrap/Backfill

## Keine Entkopplungs-Migration nötig

Es wird **keine** zusätzliche Entkopplungs-Migration eingeführt. Die Bootstrap-Migrationen bleiben unverändert. Die DROP-Migration ist der explizite Cutover.
