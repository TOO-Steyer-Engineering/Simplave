-- -------------------------------------------------------------------
-- Patch: add missing columns to locations (in case locations was created earlier)
-- -------------------------------------------------------------------

alter table public.locations
  add column if not exists code text null,
  add column if not exists address_line1 text null,
  add column if not exists address_line2 text null,
  add column if not exists zip text null,
  add column if not exists city text null,
  add column if not exists country text null;

-- Ensure tenant_id exists (just in case)
alter table public.locations
  add column if not exists tenant_id uuid;

-- Backfill tenant_id is not possible generically here; if it was missing,
-- you’ll see constraint errors later. Usually tenant_id already exists.

-- Ensure not null constraint + FK only if tenant_id exists and is populated.
-- (We keep it safe and do not force NOT NULL here, because it could break existing rows.)
