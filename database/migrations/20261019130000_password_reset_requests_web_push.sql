-- Passwort vergessen und Push-Benachrichtigungen
-- File: 20261019130000_password_reset_requests_web_push.sql
--
-- password_reset_requests: Anfragen über „Passwort vergessen“. Mit eingerichtetem
-- System-SMTP geht der Link direkt per Mail (status mailed); sonst landet die Anfrage
-- beim Admin (status open), der den Link erzeugt (link_created) oder ablehnt (dismissed).
-- Die Zeilen dienen zugleich als Sperre gegen zu viele Anfragen je Adresse und IP.
--
-- web_push_subscriptions: Geräte, die Push-Benachrichtigungen empfangen (installierte
-- Web-App auf iPhone/Android oder Desktop-Browser), je Benutzer.
--
-- Zugriff ausschließlich serverseitig über service_role.
--
-- Idempotent.

begin;

create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  email text not null,
  ip text,
  user_agent text,
  status text not null default 'open' check (status in ('open', 'mailed', 'link_created', 'dismissed', 'ignored')),
  requested_at timestamptz not null default now(),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz
);

create index if not exists password_reset_requests_email_idx on public.password_reset_requests (lower(email), requested_at desc);
create index if not exists password_reset_requests_ip_idx on public.password_reset_requests (ip, requested_at desc);
create index if not exists password_reset_requests_open_idx on public.password_reset_requests (status) where status = 'open';

create table if not exists public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);

create index if not exists web_push_subscriptions_user_idx on public.web_push_subscriptions (user_id);

alter table public.password_reset_requests enable row level security;
alter table public.web_push_subscriptions enable row level security;

revoke all on public.password_reset_requests from anon, authenticated;
revoke all on public.web_push_subscriptions from anon, authenticated;
grant all on public.password_reset_requests to service_role;
grant all on public.web_push_subscriptions to service_role;

commit;
