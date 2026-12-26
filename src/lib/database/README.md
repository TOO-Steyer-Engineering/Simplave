# Modul `src/lib/database/` — Datenbank-Client & Schema

> Implementiert den **lokalen ERP-Datenbank-Stack** (PostgreSQL + PostgREST + GoTrue).
> **Supabase Cloud wird nicht angesprochen.**

Vollständige Architektur: [docs/internal/DATENBANK_UND_ARCHITEKTUR.md](../../../docs/internal/DATENBANK_UND_ARCHITEKTUR.md)  
Schema-Quellen: [database/migrations/](../../../database/migrations/) (Baseline + Inkremente) · [database/README.md](../../../database/README.md)

## Dateien und Aufgaben

| Datei | Aufgabe |
|-------|---------|
| [`server.ts`](server.ts) | Server-Side Client (`createClient`, Service-Role) für RSC & Server Actions |
| [`browser.ts`](browser.ts) | Browser-Client (Session-Cookies, MFA) |
| [`runtime.server.ts`](runtime.server.ts) | Liest `data/runtime-config.json` — URL, Keys, Self-Hosted-Routing |
| [`migration-catalog.ts`](migration-catalog.ts) | Inventar aller SQL-Dateien unter `database/migrations/` |
| [`schema-installer.ts`](schema-installer.ts) | Spielt Migrationen gegen PostgreSQL ein („Schema installieren“) |
| [`config.ts`](config.ts) | Typen/Konstanten für Runtime-Konfiguration |
| [`paths.ts`](paths.ts) | Pfade zu Migrations- und Seed-Dateien |
| [`compat-bootstrap.sql`](compat-bootstrap.sql) | SQL-Helfer (JWT/RLS-Kompatibilität) für Self-Hosted |
| [`compat-bootstrap.server.ts`](compat-bootstrap.server.ts) | Server-Helfer für Schema-Bootstrap |

## Typischer Datenfluss

1. **Seiten/Actions** importieren `createClient` aus `server.ts` oder `browser.ts`.
2. Der Client spricht die Basis-URL der App an (z. B. `http://localhost:3000/api/database`) — **interner Proxy**, siehe [`src/app/api/database/[...path]/route.ts`](../../app/api/database/[...path]/route.ts). Legacy: `/api/supabase`.
3. Der Proxy leitet an **lokale** Container weiter (`easyerp-postgrest`, `easyerp-gotrue`, …).
4. PostgREST führt Queries gegen **`easyerp-postgres`** aus; RLS nutzt JWT-Claims.

## Docker & Installation

Container-Start und -Namen: [`src/lib/runtime/docker.server.ts`](../runtime/docker.server.ts)  
UI-Einrichtung: `/configure/database`, `src/app/configure/database/`

## Namensgebung bei neuem Code

- **Dokumentation / Kommentare:** „Datenbank“, „PostgreSQL“, „Datenbank-Stack“
- **Bestehende npm-Pakete** (`@supabase/ssr`): unverändert — sprechen die kompatible HTTP-API an
- **Runtime-Config:** Schlüssel `database` in `runtime-config.json` (Legacy-Leseunterstützung für `supabase`)

## npm-Pakete

- `@supabase/ssr` — Cookie-Session für Next.js
- `@supabase/supabase-js` — PostgREST/Auth-Client

Sie sprechen die **Supabase-kompatible HTTP-API** an, die bei uns **self-hosted** läuft — nicht supabase.com.
