-- Fix: HQ auto-attach should not depend on session current_tenant_id()
-- Use NEW.tenant_id so it also works for psql/seed/integration runs.

create or replace function public.locations_auto_attach_hq_to_primary_entity()
returns trigger
language plpgsql
as $func$
declare
  v_primary_id uuid;
begin
  if coalesce(new.type, '') = 'hq' and new.legal_entity_id is null then
    select id
      into v_primary_id
      from public.hr_core_legal_entities
     where tenant_id = new.tenant_id
       and is_primary is true
     limit 1;

    if v_primary_id is not null then
      new.legal_entity_id := v_primary_id;
    end if;
  end if;

  return new;
end;
$func$;

drop trigger if exists trg_locations_auto_attach_hq_to_primary_entity on public.locations;
create trigger trg_locations_auto_attach_hq_to_primary_entity
  before insert or update on public.locations
  for each row
  when (coalesce(new.type, '') = 'hq')
  execute function public.locations_auto_attach_hq_to_primary_entity();
