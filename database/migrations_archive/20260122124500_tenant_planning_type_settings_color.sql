begin;

alter table public.tenant_planning_type_settings
  add column if not exists color_hex text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    where c.conname = 'tenant_planning_type_settings_color_hex_chk'
      and c.conrelid = 'public.tenant_planning_type_settings'::regclass
  ) then
    alter table public.tenant_planning_type_settings
      add constraint tenant_planning_type_settings_color_hex_chk
      check (color_hex is null or color_hex ~ '^#[0-9A-Fa-f]{6}$');
  end if;
end $$;

commit;
