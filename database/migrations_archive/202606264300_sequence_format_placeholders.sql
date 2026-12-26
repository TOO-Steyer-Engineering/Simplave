-- Expand number sequence infix placeholders: date parts + optional runtime context (customer, site, …)

begin;

create or replace function core.apply_sequence_infix_placeholders(
  p_infix text,
  p_ref_date date default current_date,
  p_context jsonb default '{}'::jsonb
)
returns text
language plpgsql
immutable
as $$
declare
  v_year int := extract(year from p_ref_date)::int;
  v_month int := extract(month from p_ref_date)::int;
  v_day int := extract(day from p_ref_date)::int;
  v_out text := coalesce(p_infix, '');
begin
  v_out := replace(v_out, '{YYYY}', v_year::text);
  v_out := replace(v_out, '{YY}', lpad(mod(v_year, 100)::text, 2, '0'));
  v_out := replace(v_out, '{MM}', lpad(v_month::text, 2, '0'));
  v_out := replace(v_out, '{M}', v_month::text);
  v_out := replace(v_out, '{DD}', lpad(v_day::text, 2, '0'));
  v_out := replace(v_out, '{D}', v_day::text);

  v_out := replace(v_out, '{customer_number}', coalesce(p_context->>'customer_number', ''));
  v_out := replace(v_out, '{customer_id}', coalesce(p_context->>'customer_id', ''));
  v_out := replace(v_out, '{vendor_number}', coalesce(p_context->>'vendor_number', ''));
  v_out := replace(v_out, '{vendor_id}', coalesce(p_context->>'vendor_id', ''));
  v_out := replace(v_out, '{contact_number}', coalesce(p_context->>'contact_number', ''));
  v_out := replace(v_out, '{contact_id}', coalesce(p_context->>'contact_id', ''));
  v_out := replace(v_out, '{site_code}', coalesce(p_context->>'site_code', ''));
  v_out := replace(v_out, '{project_code}', coalesce(p_context->>'project_code', ''));
  v_out := replace(v_out, '{employee_number}', coalesce(p_context->>'employee_number', ''));

  return v_out;
end;
$$;

create or replace function core.next_number_or_null(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null,
  p_context jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = core, public
as $$
declare
  v_seq core.number_sequences%rowtype;
  v_year int := extract(year from current_date)::int;
  v_num int;
  v_result text;
  v_infix text;
begin
  if p_site_id is not null then
    select * into v_seq
    from core.number_sequences
    where tenant_id = p_tenant_id
      and type = p_type
      and site_id = p_site_id
      and is_active = true
      and (reset_policy = 'never' or (reset_policy = 'yearly' and year = v_year))
    limit 1
    for update;
  else
    select * into v_seq
    from core.number_sequences
    where tenant_id = p_tenant_id
      and type = p_type
      and site_id is null
      and is_active = true
      and (reset_policy = 'never' or (reset_policy = 'yearly' and year = v_year))
    limit 1
    for update;
  end if;

  if v_seq.id is null then
    return null;
  end if;

  if v_seq.reset_policy = 'yearly' and (v_seq.year is null or v_seq.year < v_year) then
    update core.number_sequences
    set next_value = 1, year = v_year
    where id = v_seq.id;
    v_seq.next_value := 1;
    v_seq.year := v_year;
  end if;

  v_num := v_seq.next_value;

  update core.number_sequences
  set next_value = next_value + 1
  where id = v_seq.id;

  v_infix := core.apply_sequence_infix_placeholders(
    coalesce(v_seq.format_infix, ''),
    current_date,
    p_context
  );

  v_result := coalesce(v_seq.format_prefix, '')
    || v_infix
    || lpad(v_num::text, v_seq.padding, '0');

  return v_result;
end;
$$;

create or replace function core.next_number(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null,
  p_context jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = core, public
as $$
declare
  v_seq core.number_sequences%rowtype;
  v_year int := extract(year from current_date)::int;
  v_num int;
  v_result text;
  v_infix text;
begin
  if p_site_id is not null then
    select * into v_seq
    from core.number_sequences
    where tenant_id = p_tenant_id
      and type = p_type
      and site_id = p_site_id
      and is_active = true
      and (reset_policy = 'never' or (reset_policy = 'yearly' and year = v_year))
    limit 1
    for update;
  else
    select * into v_seq
    from core.number_sequences
    where tenant_id = p_tenant_id
      and type = p_type
      and site_id is null
      and is_active = true
      and (reset_policy = 'never' or (reset_policy = 'yearly' and year = v_year))
    limit 1
    for update;
  end if;

  if v_seq.id is null then
    raise exception 'No active number sequence found for tenant=%, type=%, site=%',
      p_tenant_id, p_type, p_site_id;
  end if;

  if v_seq.reset_policy = 'yearly' and (v_seq.year is null or v_seq.year < v_year) then
    update core.number_sequences
    set next_value = 1, year = v_year
    where id = v_seq.id;
    v_seq.next_value := 1;
    v_seq.year := v_year;
  end if;

  v_num := v_seq.next_value;

  update core.number_sequences
  set next_value = next_value + 1
  where id = v_seq.id;

  v_infix := core.apply_sequence_infix_placeholders(
    coalesce(v_seq.format_infix, ''),
    current_date,
    p_context
  );

  v_result := coalesce(v_seq.format_prefix, '')
    || v_infix
    || lpad(v_num::text, v_seq.padding, '0');

  return v_result;
end;
$$;

create or replace function public.try_next_core_sequence_number(
  p_type text,
  p_site_id uuid default null,
  p_context jsonb default '{}'::jsonb
)
returns text
language sql
security definer
set search_path = core, public
as $$
  select core.next_number_or_null(public.current_tenant_id(), p_type, p_site_id, p_context);
$$;

create or replace function public.try_next_core_sequence_number_for_tenant(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null,
  p_context jsonb default '{}'::jsonb
)
returns text
language sql
security definer
set search_path = core, public
as $$
  select core.next_number_or_null(p_tenant_id, p_type, p_site_id, p_context);
$$;

grant execute on function core.apply_sequence_infix_placeholders(text, date, jsonb) to authenticated;
grant execute on function core.next_number_or_null(uuid, text, uuid, jsonb) to authenticated;
grant execute on function core.next_number(uuid, text, uuid, jsonb) to authenticated;
grant execute on function public.try_next_core_sequence_number(text, uuid, jsonb) to authenticated;
grant execute on function public.try_next_core_sequence_number_for_tenant(uuid, text, uuid, jsonb) to authenticated;

commit;
