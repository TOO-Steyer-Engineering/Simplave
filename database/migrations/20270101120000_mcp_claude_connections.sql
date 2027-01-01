-- Claude-Anbindung (MCP) mit OAuth
-- File: 20270101120000_mcp_claude_connections.sql
--
-- Simplave kann als MCP-Server an Claude angebunden werden (claude.ai, Apps, Claude Code).
-- Claude meldet sich per OAuth 2.1 (Authorization Code + PKCE) an und handelt danach mit den
-- Rechten der Person, die die Verbindung bestätigt hat.
--
-- - tenant_settings.mcp_enabled: pro Firma, Standard aus. Nur wenn eingeschaltet, darf Claude
--   in dieser Firma arbeiten.
-- - mcp_oauth_clients: per Dynamic Client Registration angemeldete Clients (öffentlich, ohne Secret).
-- - mcp_oauth_codes: einmalige Autorisierungscodes (nur der SHA-256 wird gespeichert).
-- - mcp_connections: bestätigte Verbindungen mit Access- und Refresh-Token (nur SHA-256).
--
-- Alle drei Tabellen werden ausschließlich serverseitig mit der Service-Rolle beschrieben.
-- Angemeldete Personen dürfen nur ihre eigenen Verbindungen lesen.
--
-- Idempotent.

begin;

alter table public.tenant_settings
  add column if not exists mcp_enabled boolean not null default false;

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text,
  redirect_uris text[] not null,
  created_at timestamptz not null default now()
);

create table if not exists public.mcp_oauth_codes (
  code_hash text primary key,
  client_id text not null references public.mcp_oauth_clients(client_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  scope text,
  aal text not null default 'aal1',
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_codes_expires_idx on public.mcp_oauth_codes (expires_at);

create table if not exists public.mcp_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null references public.mcp_oauth_clients(client_id) on delete cascade,
  client_name text,
  access_token_hash text not null unique,
  access_expires_at timestamptz not null,
  refresh_token_hash text not null unique,
  refresh_expires_at timestamptz not null,
  aal text not null default 'aal1',
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists mcp_connections_user_idx on public.mcp_connections (user_id);

alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_connections enable row level security;

revoke all on public.mcp_oauth_clients from anon, authenticated;
revoke all on public.mcp_oauth_codes from anon, authenticated;
revoke all on public.mcp_connections from anon, authenticated;
grant select (id, user_id, client_id, client_name, access_expires_at, refresh_expires_at, created_at, last_used_at, revoked_at)
  on public.mcp_connections to authenticated;
grant all on public.mcp_oauth_clients, public.mcp_oauth_codes, public.mcp_connections to service_role;

drop policy if exists mcp_connections_select_own on public.mcp_connections;
create policy mcp_connections_select_own on public.mcp_connections
  for select to authenticated
  using (user_id = auth.uid());

commit;

notify pgrst, 'reload schema';
