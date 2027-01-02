-- Tägliche Erinnerung an die Arbeitszeit
-- File: 20270102090000_time_entry_reminders.sql
--
-- Jede Person kann sich je Firma täglich erinnern lassen, wenn für heute noch keine Zeit
-- eingetragen ist (Push und Meldung in Simplave). Uhrzeit und Zeitzone sind persönlich
-- (die Zeitzone kommt aus dem Browser, nicht aus der Firma).
--
-- Hat Claude an diesem Tag schon nachgefragt (Werkzeuge missing_time_entries oder
-- create_time_entry über die Claude-Anbindung), steht das in last_claude_checkin_day und
-- Simplave schickt an dem Tag keine eigene Erinnerung.
--
-- Idempotent.

begin;

create table if not exists public.hr_time_entry_reminders (
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  enabled boolean not null default false,
  remind_at time not null default '17:00',
  time_zone text not null default 'Europe/Berlin',
  last_claude_checkin_day date,
  updated_at timestamptz not null default now(),
  primary key (user_id, tenant_id),
  constraint hr_time_entry_reminders_time_zone_len check (char_length(time_zone) between 1 and 64)
);

create index if not exists hr_time_entry_reminders_enabled_idx
  on public.hr_time_entry_reminders (tenant_id) where enabled;

alter table public.hr_time_entry_reminders enable row level security;

revoke all on public.hr_time_entry_reminders from anon, authenticated;
grant select, insert, update, delete on public.hr_time_entry_reminders to authenticated;
grant all on public.hr_time_entry_reminders to service_role;

-- Nur die eigene Zeile, und nur in einer Firma, der die Person angehört.
drop policy if exists hr_time_entry_reminders_own on public.hr_time_entry_reminders;
create policy hr_time_entry_reminders_own on public.hr_time_entry_reminders
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.hr_core_employees e
      where e.user_id = auth.uid() and e.tenant_id = hr_time_entry_reminders.tenant_id
    )
  );

commit;

notify pgrst, 'reload schema';
