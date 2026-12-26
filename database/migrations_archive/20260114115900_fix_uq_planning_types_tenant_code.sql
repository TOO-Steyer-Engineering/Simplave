-- ============================================================
-- Hotfix: uq_planning_types_tenant_code robust/idempotent machen
-- Problem: Indexname existiert schon -> ADD CONSTRAINT schlägt fehl (42P07)
-- Lösung:
--   - Wenn Constraint existiert: noop
--   - Wenn Index existiert: Constraint "USING INDEX" anhängen
--   - Sonst: Constraint normal erstellen
-- ============================================================

do $$
declare
  con_exists boolean;
  idx regclass;
begin
  if to_regclass('public.planning_types') is null then
    return;
  end if;

  select exists (
    select 1
    from pg_constraint
    where conname = 'uq_planning_types_tenant_code'
      and conrelid = 'public.planning_types'::regclass
  ) into con_exists;

  if con_exists then
    return;
  end if;

  idx := to_regclass('public.uq_planning_types_tenant_code');

  if idx is not null then
    begin
      execute format(
        'alter table public.planning_types add constraint uq_planning_types_tenant_code unique using index %s',
        idx
      );
      return;
    exception when others then
      -- Falls der Index aus irgendeinem Grund nicht verwendbar ist:
      -- Index löschen und Constraint neu erstellen (Constraint erzeugt dann den Index korrekt neu)
      execute format('drop index if exists %s', idx);
    end;
  end if;

  begin
    execute 'alter table public.planning_types add constraint uq_planning_types_tenant_code unique (tenant_id, code)';
  exception when duplicate_table then
    raise notice 'Skipping: relation uq_planning_types_tenant_code already exists.';
  end;
end
$$;
