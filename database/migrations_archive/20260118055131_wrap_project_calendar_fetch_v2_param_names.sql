do $do$
declare
  v_v2_sig regprocedure;
  v_impl_args text[];
  v_nargs int;

  idx_ctx int;
  idx_from int;
  idx_to int;
  idx_mode int;
  idx_type int;
  idx_people int;
  idx_proj int;
  idx_null int;

  arg_expr text[];
  v_dbg text;
begin
  -- Debug: welche Varianten existieren?
  select string_agg(p.oid::regprocedure::text, E'\n')
  into v_dbg
  from pg_proc p
  join pg_namespace nsp on nsp.oid = p.pronamespace
  where nsp.nspname='public'
    and p.proname in ('project_calendar_fetch_v2','project_calendar_fetch_v2_impl');

  raise notice E'Existing functions:\n%', coalesce(v_dbg,'(none)');

  -- 1) Wenn _impl fehlt: irgendeine bestehende project_calendar_fetch_v2 -> _impl umbenennen
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace nsp on nsp.oid = p.pronamespace
    where nsp.nspname='public'
      and p.proname='project_calendar_fetch_v2_impl'
  ) then
    select p.oid::regprocedure
    into v_v2_sig
    from pg_proc p
    join pg_namespace nsp on nsp.oid = p.pronamespace
    where nsp.nspname='public'
      and p.proname='project_calendar_fetch_v2'
    order by p.oid
    limit 1;

    if v_v2_sig is null then
      raise exception 'No public.project_calendar_fetch_v2 found to rename to _impl.';
    end if;

    execute 'alter function ' || v_v2_sig::text || ' rename to project_calendar_fetch_v2_impl';
  end if;

  -- 2) Impl-Metadaten lesen
  select p.proargnames, p.pronargs
  into v_impl_args, v_nargs
  from pg_proc p
  join pg_namespace nsp on nsp.oid = p.pronamespace
  where nsp.nspname='public'
    and p.proname='project_calendar_fetch_v2_impl'
  order by p.oid
  limit 1;

  if v_nargs is null then
    raise exception 'public.project_calendar_fetch_v2_impl not found after rename.';
  end if;

  if v_nargs <> 8 then
    raise exception 'Expected project_calendar_fetch_v2_impl to have 8 args, got % (args=%).', v_nargs, v_impl_args;
  end if;

  -- 3) Indizes über Arg-Namen (falls vorhanden), sonst Fallback auf Legacy-Reihenfolge
  idx_ctx := coalesce(array_position(v_impl_args,'p_context_project_id'), array_position(v_impl_args,'p_project_id'), 1);
  idx_from := coalesce(array_position(v_impl_args,'p_date_from'), 2);
  idx_to := coalesce(array_position(v_impl_args,'p_date_to'), 3);
  idx_mode := coalesce(array_position(v_impl_args,'p_filter_mode'), 4);
  idx_type := coalesce(array_position(v_impl_args,'p_type_code'), 5);
  idx_people := coalesce(array_position(v_impl_args,'p_people_filter'), 6);
  idx_proj := coalesce(array_position(v_impl_args,'p_filter_project_id'), array_position(v_impl_args,'p_project_filter_id'), 7);
  idx_null := coalesce(array_position(v_impl_args,'p_project_null_only'), 8);

  arg_expr := array_fill('null'::text, array[v_nargs]);

  -- Wrapper-Params in Impl-Positionen mappen
  arg_expr[idx_ctx] := 'p_project_id';
  arg_expr[idx_from] := 'p_date_from';
  arg_expr[idx_to] := 'p_date_to';
  arg_expr[idx_mode] := 'p_filter_mode';
  arg_expr[idx_proj] := 'p_project_filter_id';
  arg_expr[idx_people] := 'p_people_filter';
  arg_expr[idx_null] := 'p_project_null_only';
  arg_expr[idx_type] := 'p_type_code';

  if array_position(arg_expr, 'null') is not null then
    raise exception 'Wrapper mapping incomplete. impl_args=% mapped=%', v_impl_args, arg_expr;
  end if;

  -- 4) Wrapper (Frontend-Paramnamen) neu erstellen
  execute 'drop function if exists public.project_calendar_fetch_v2(uuid,date,date,text,uuid,text,boolean,text)';

  execute format($fn$
    create function public.project_calendar_fetch_v2(
      p_project_id uuid,
      p_date_from date,
      p_date_to date,
      p_filter_mode text,
      p_project_filter_id uuid,
      p_people_filter text,
      p_project_null_only boolean,
      p_type_code text
    )
    returns jsonb
    language sql
    stable
    security definer
    set search_path = public
    as $body$
      select public.project_calendar_fetch_v2_impl(%s);
    $body$;
  $fn$, array_to_string(arg_expr, ', '));

  execute 'grant execute on function public.project_calendar_fetch_v2(uuid,date,date,text,uuid,text,boolean,text) to authenticated';

  -- PostgREST schema cache reload (Supabase)
  perform pg_notify('pgrst','reload schema');
end
$do$;
