-- KI-Copilot — Grundlagen (lokales Modell, Human-in-the-Loop)
-- File: 20260522120000_ai_copilot_foundation.sql
--
-- Enthaelt:
--   1) Permission ai.assist (+ Rollenzuordnung)
--   2) tenant_settings.ai_assist_mode (forbidden|draft|auto), Default forbidden (Opt-in)
--   3) public.ai_drafts: persistierte KI-Entwuerfe mit RLS (tenant + Permission)
--
-- Idempotent. Keine Daten verlassen die Infrastruktur — diese Migration legt nur
-- Speicher/Policy an; der LLM-Aufruf erfolgt serverseitig gegen ein internes Modell.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Permission (RBAC)
-- ─────────────────────────────────────────────────────
insert into public.permissions (key, description) values
  ('ai.assist', 'KI-Copilot nutzen: Entwuerfe fuer Mahnungen/Projektverzuege erzeugen (tenant-scoped)')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where p.key = 'ai.assist'
  and r.name in ('admin', 'IT/Admin', 'it_admin', 'gf', 'office', 'finance', 'Finance', 'project_lead')
  and not exists (
    select 1 from public.role_permissions rp
    where rp.role_id = r.id and rp.permission_id = p.id
  );

-- ─────────────────────────────────────────────────────
-- 2) tenant_settings — KI-Policy (Opt-in pro Mandant)
-- ─────────────────────────────────────────────────────
alter table public.tenant_settings
  add column if not exists ai_assist_mode text not null default 'forbidden'
    check (ai_assist_mode in ('forbidden', 'draft', 'auto'));

comment on column public.tenant_settings.ai_assist_mode is
  'KI-Copilot: forbidden (aus, Default) | draft (Entwuerfe, Mensch gibt frei) | auto (reserviert, derzeit ungenutzt)';

-- ─────────────────────────────────────────────────────
-- 3) public.ai_drafts — persistierte Entwuerfe
-- ─────────────────────────────────────────────────────
create table if not exists public.ai_drafts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id) on delete cascade,
  scope text not null check (scope in ('dunning', 'project_risk')),
  -- Optionaler fachlicher Bezug (z. B. Kunde bei Mahnung); kein FK, da scope-abhaengig.
  entity_id uuid,
  -- Minimierter, redigierter Input-Snapshot (Nachvollziehbarkeit/Audit).
  input_snapshot jsonb not null default '{}'::jsonb,
  output text not null,
  model text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_drafts_tenant_scope_status_idx
  on public.ai_drafts (tenant_id, scope, status);
create index if not exists ai_drafts_tenant_created_at_idx
  on public.ai_drafts (tenant_id, created_at desc);

-- updated_at-Trigger (Funktion existiert bereits aus projects_minimal_model).
drop trigger if exists set_updated_at_ai_drafts on public.ai_drafts;
create trigger set_updated_at_ai_drafts
before update on public.ai_drafts
for each row execute function public.set_updated_at();

alter table public.ai_drafts enable row level security;

-- Lesen: Tenant + Permission.
drop policy if exists ai_drafts_select on public.ai_drafts;
create policy ai_drafts_select on public.ai_drafts
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  );

-- Anlegen: Tenant + Permission (created_by muss der aktuelle Nutzer sein).
drop policy if exists ai_drafts_insert on public.ai_drafts;
create policy ai_drafts_insert on public.ai_drafts
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
    and created_by = auth.uid()
  );

-- Aktualisieren (Freigabe/Verwerfen): Tenant + Permission.
drop policy if exists ai_drafts_update on public.ai_drafts;
create policy ai_drafts_update on public.ai_drafts
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  );

-- Loeschen: Tenant + Permission.
drop policy if exists ai_drafts_delete on public.ai_drafts;
create policy ai_drafts_delete on public.ai_drafts
  for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  );

commit;
