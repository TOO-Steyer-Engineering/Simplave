-- -------------------------------------------------------------------
-- Patch: add timestamps to locations (required by set_updated_at trigger)
-- -------------------------------------------------------------------

alter table public.locations
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- If trigger doesn't exist (or was dropped), ensure it exists
drop trigger if exists set_locations_updated_at on public.locations;
create trigger set_locations_updated_at
before update on public.locations
for each row execute function public.set_updated_at();
