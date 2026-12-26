-- Nummernkreise: Zähler je Kunde (November 2026)
-- File: 20261104160000_number_sequences_customer_counter.sql
--
-- counter_scope = 'customer': jeder Kunde hat seinen eigenen Zähler (z. B. Format
-- {customer_number}- mit 3 Stellen → 11-001, 11-002, 12-001). 'global' (Standard) wie bisher.
-- Die Zähler je Kunde liegen in core.number_sequence_scoped_counters, bei „jährlich
-- zurücksetzen“ getrennt je Jahr.
--
-- Nebenbei: Mit reset_policy = 'yearly' fand die Funktion den Kreis ab dem neuen Jahr nicht
-- mehr (Filter year = laufendes Jahr) und lieferte keine Nummer; der Rücksetz-Zweig war nie
-- erreichbar. Jetzt wird der Kreis gefunden und auf 1 zurückgesetzt.
--
-- Idempotent.

begin;

alter table core.number_sequences
  add column if not exists counter_scope text not null default 'global';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'number_sequences_counter_scope_check'
  ) then
    alter table core.number_sequences
      add constraint number_sequences_counter_scope_check check (counter_scope in ('global', 'customer'));
  end if;
end;
$$;

create table if not exists core.number_sequence_scoped_counters (
  sequence_id uuid not null references core.number_sequences(id) on delete cascade,
  scope_key text not null,
  year int not null default 0,
  next_value int not null default 1,
  primary key (sequence_id, scope_key, year)
);

alter table core.number_sequence_scoped_counters enable row level security;
revoke all on core.number_sequence_scoped_counters from public, anon, authenticated;

create or replace function core.next_number_or_null(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null::uuid,
  p_context jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path to 'core', 'public'
as $$
declare
  v_seq core.number_sequences%rowtype;
  v_year int := extract(year from current_date)::int;
  v_num int;
  v_infix text;
  v_scope_key text;
begin
  select * into v_seq
    from core.number_sequences
   where tenant_id = p_tenant_id
     and type = p_type
     and site_id is not distinct from p_site_id
     and is_active = true
   order by (reset_policy = 'yearly' and year = v_year) desc
   limit 1
   for update;

  if v_seq.id is null then
    return null;
  end if;

  if v_seq.reset_policy = 'yearly' and (v_seq.year is null or v_seq.year < v_year) then
    update core.number_sequences set next_value = 1, year = v_year where id = v_seq.id;
    v_seq.next_value := 1;
    v_seq.year := v_year;
  end if;

  v_scope_key := nullif(btrim(coalesce(p_context ->> 'customer_id', '')), '');

  if v_seq.counter_scope = 'customer' and v_scope_key is not null then
    insert into core.number_sequence_scoped_counters as c (sequence_id, scope_key, year, next_value)
    values (
      v_seq.id,
      v_scope_key,
      case when v_seq.reset_policy = 'yearly' then v_year else 0 end,
      2
    )
    on conflict (sequence_id, scope_key, year)
    do update set next_value = c.next_value + 1
    returning c.next_value - 1 into v_num;
  else
    v_num := v_seq.next_value;
    update core.number_sequences set next_value = next_value + 1 where id = v_seq.id;
  end if;

  v_infix := core.apply_sequence_infix_placeholders(coalesce(v_seq.format_infix, ''), current_date, p_context);
  -- Platzhalter auch im Präfix (z. B. Kundennummer statt festem Präfix).
  return core.apply_sequence_infix_placeholders(coalesce(v_seq.format_prefix, ''), current_date, p_context)
    || v_infix
    || lpad(v_num::text, v_seq.padding, '0');
end;
$$;

revoke execute on function core.next_number_or_null(uuid, text, uuid, jsonb) from public, anon, authenticated;

/** Zähler je Kunde von Hand setzen (Umstieg: nach 11-005 geht es mit 11-006 weiter). */
create or replace function public.set_customer_sequence_counter(
  p_type text,
  p_customer_id uuid,
  p_next_value int
)
returns void
language plpgsql
security definer
set search_path to 'core', 'public'
as $$
declare
  v_seq core.number_sequences%rowtype;
  v_year int := extract(year from current_date)::int;
begin
  if not public.has_finance_role() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_seq
    from core.number_sequences
   where tenant_id = public.current_tenant_id()
     and type = p_type
     and site_id is null
     and is_active = true
     and counter_scope = 'customer'
   limit 1;
  if v_seq.id is null or p_customer_id is null or p_next_value < 1 then
    return;
  end if;
  insert into core.number_sequence_scoped_counters as c (sequence_id, scope_key, year, next_value)
  values (v_seq.id, p_customer_id::text, case when v_seq.reset_policy = 'yearly' then v_year else 0 end, p_next_value)
  on conflict (sequence_id, scope_key, year)
  do update set next_value = greatest(c.next_value, excluded.next_value);
end;
$$;

revoke execute on function public.set_customer_sequence_counter(text, uuid, int) from public, anon;
grant execute on function public.set_customer_sequence_counter(text, uuid, int) to authenticated;

commit;

notify pgrst, 'reload schema';
