-- Passkeys (WebAuthn) als Anmeldeweg neben dem Passwort
-- File: 20261019120000_user_passkeys.sql
--
-- user_passkeys: öffentliche Schlüssel der registrierten Passkeys (z. B. iCloud-Schlüsselbund).
-- passkey_challenges: einmal verwendbare Challenges, damit eine abgefangene Antwort
-- nicht erneut eingespielt werden kann (Apple-Passkeys liefern keinen Zähler).
--
-- Zugriff ausschließlich serverseitig über service_role; Browser-Rollen sehen nichts.
--
-- Idempotent.

begin;

create table if not exists public.user_passkeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credential_id text not null unique,
  public_key bytea not null,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  device_type text,
  backed_up boolean not null default false,
  name text not null default 'Passkey' check (char_length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists user_passkeys_user_idx on public.user_passkeys (user_id);

create table if not exists public.passkey_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null,
  purpose text not null check (purpose in ('registration', 'authentication')),
  user_id uuid references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  created_at timestamptz not null default now()
);

create index if not exists passkey_challenges_expires_idx on public.passkey_challenges (expires_at);

alter table public.user_passkeys enable row level security;
alter table public.passkey_challenges enable row level security;

revoke all on public.user_passkeys from anon, authenticated;
revoke all on public.passkey_challenges from anon, authenticated;
grant all on public.user_passkeys to service_role;
grant all on public.passkey_challenges to service_role;

commit;
