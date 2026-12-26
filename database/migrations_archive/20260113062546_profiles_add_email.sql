-- Phase 3: profiles email support (for role assignment by email)

alter table public.profiles
  add column if not exists email text;

-- Useful unique index per tenant (only when value present)
create unique index if not exists profiles_tenant_email_unique
on public.profiles (tenant_id, email)
where email is not null;

-- Backfill email for existing profiles if possible (best effort):
-- In local/dev you often only have one profile and you know the email,
-- but DB cannot read auth.users directly under RLS. We'll leave it empty if unknown.
