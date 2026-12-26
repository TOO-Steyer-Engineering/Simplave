-- Schützt System-Status (done, cancelled) vor Löschen und Key/Kind-Änderungen.
-- Label-Updates bleiben erlaubt. Aktive Status werden über delete_tenant_task_status-RPC gelöscht.

begin;

create or replace function public.tenant_task_statuses_protect_system()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    if old.kind in ('done', 'cancelled') then
      raise exception 'system_task_status_immutable'
        using errcode = 'P0001';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.kind in ('done', 'cancelled')
      and (new.kind is distinct from old.kind or new.status_key is distinct from old.status_key) then
      raise exception 'system_task_status_immutable'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists tenant_task_statuses_protect_system on public.tenant_task_statuses;
create trigger tenant_task_statuses_protect_system
before update or delete on public.tenant_task_statuses
for each row execute function public.tenant_task_statuses_protect_system();

commit;
