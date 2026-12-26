# Ordner `database/` — ERP-Datenbankschema

> **PostgreSQL-Schema** von EasyERP — kein Cloud-Dienst, keine externe Plattform.

## Inhalt

| Pfad | Zweck |
|------|--------|
| [`migrations/`](migrations/) | **Aktuelle Schema-Quelle:** Baseline plus neue Inkremente |
| [`migrations/baseline.manifest.json`](migrations/baseline.manifest.json) | Squashe Versionsnummern (Installer überspringt die Baseline auf bestehenden DBs) |
| [`migrations_archive/`](migrations_archive/) | Historische SQL-Dateien — der Installer liest sie **nicht** |
| [`seed/`](seed/) | Zusätzliche Seed-Skripte (Referenz) |
| [`seed.sql`](seed.sql) | Dev-Seed nach `npm run db:reset` |

> **PostgREST-Schemas** stehen ausschließlich in
> [`src/lib/runtime/postgrest-db-schemas.ts`](../src/lib/runtime/postgrest-db-schemas.ts).
> Ein neues Schema muss dort eingetragen werden, sonst antwortet PostgREST mit
> PGRST106. Der Test `src/lib/runtime/__tests__/postgrest-db-schemas.test.ts`
> vergleicht die Liste gegen alle `CREATE SCHEMA` in `migrations/` und schlägt
> fehl, wenn ein Schema fehlt.

## Migrationen anwenden

```
database/migrations/*.sql
        │
        ▼
src/lib/database/migration-catalog.ts
        │
        ▼
src/lib/database/schema-installer.ts  →  PostgreSQL (Docker)
```

| Befehl | Wirkung |
|--------|---------|
| App: **Schema installieren** | Standard (nur ausstehende Migrationen) |
| `npm run db:push` / `db:install-pending` | Ausstehende Migrationen per CLI |
| `npm run db:reset` | DB leeren, alle Migrationen + `seed.sql` (nur localhost) |
| `npm run dev:reset` | `db:reset` + `dev:bootstrap` |

Neue Migration: `database/migrations/YYYYMMDDHHMMSS_beschreibung.sql` — Timestamp **nach** `20260826000000`.

Baseline neu erzeugen (Throwaway-DB, nicht die Live-DB): `npm run db:squash-baseline` (`scripts/squash-schema-baseline.ts`).

## Docker (Standard)

| Container | Image (Anzeige) | Rolle |
|-----------|-----------------|--------|
| `easyerp-postgres` | `easyerp/datenbank:…` | PostgreSQL mit Auth-/Storage-Schemas |
| `easyerp-postgrest` | `postgrest/postgrest:…` | REST-API |
| `easyerp-gotrue` | … | Login, JWT, MFA |

## Weitere Dokumentation

- [docs/internal/DATENBANK_UND_ARCHITEKTUR.md](../docs/internal/DATENBANK_UND_ARCHITEKTUR.md)
- [src/lib/database/README.md](../src/lib/database/README.md)
- [00_Entwicklung/DEV-EINRICHTEN.md](../00_Entwicklung/DEV-EINRICHTEN.md)
