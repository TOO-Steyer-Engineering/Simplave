-- File: 20260910140000_global_search_public_rpc.sql
-- public wrappers so PostgREST works without Content-Profile quirks,
-- plus ILIKE fallback when tsquery matches nothing useful.

create or replace function search.search_documents(
  p_query text,
  p_kinds text[],
  p_limit_per_kind int
)
returns table (
  entity_kind text,
  entity_id uuid,
  title text,
  subtitle text,
  href text,
  rank real
)
language plpgsql
stable
security invoker
set search_path = search, public, pg_temp
as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
  v_tsquery tsquery;
  v_limit int := greatest(coalesce(p_limit_per_kind, 8), 1);
  v_like text;
begin
  if v_q = '' or p_kinds is null or cardinality(p_kinds) = 0 then
    return;
  end if;

  v_like := '%' || v_q || '%';

  begin
    v_tsquery := websearch_to_tsquery('german', v_q);
  exception when others then
    v_tsquery := null;
  end;

  if v_tsquery is null or v_tsquery::text = '' then
    begin
      v_tsquery := plainto_tsquery('german', v_q);
    exception when others then
      v_tsquery := null;
    end;
  end if;

  return query
  with ranked as (
    select
      d.entity_kind,
      d.entity_id,
      d.title,
      d.subtitle,
      d.href,
      case
        when v_tsquery is not null and v_tsquery::text <> '' and d.search_tsv @@ v_tsquery
          then ts_rank(d.search_tsv, v_tsquery)::real
        else 0.05::real
      end as rank,
      row_number() over (
        partition by d.entity_kind
        order by
          case
            when v_tsquery is not null and v_tsquery::text <> '' and d.search_tsv @@ v_tsquery
              then ts_rank(d.search_tsv, v_tsquery)
            else 0
          end desc,
          case when d.title ilike v_like then 0 else 1 end,
          d.updated_at desc
      ) as rn
    from search.documents d
    where d.tenant_id = public.current_tenant_id()
      and d.entity_kind = any (p_kinds)
      and (
        (v_tsquery is not null and v_tsquery::text <> '' and d.search_tsv @@ v_tsquery)
        or d.title ilike v_like
        or coalesce(d.subtitle, '') ilike v_like
      )
  )
  select r.entity_kind, r.entity_id, r.title, r.subtitle, r.href, r.rank
  from ranked r
  where r.rn <= v_limit
  order by r.entity_kind, r.rank desc;
end;
$$;

revoke all on function search.search_documents(text, text[], int) from public, anon;
grant execute on function search.search_documents(text, text[], int) to authenticated;

create or replace function public.global_search_documents(
  p_query text,
  p_kinds text[],
  p_limit_per_kind int default 8
)
returns table (
  entity_kind text,
  entity_id uuid,
  title text,
  subtitle text,
  href text,
  rank real
)
language sql
stable
security invoker
set search_path = public, search, pg_temp
as $$
  select *
  from search.search_documents(p_query, p_kinds, p_limit_per_kind);
$$;

revoke all on function public.global_search_documents(text, text[], int) from public, anon;
grant execute on function public.global_search_documents(text, text[], int) to authenticated;

create or replace function public.global_search_suggestions(
  p_kinds text[],
  p_limit int default 8
)
returns table (
  entity_kind text,
  entity_id uuid,
  title text,
  subtitle text,
  href text
)
language sql
stable
security invoker
set search_path = public, search, pg_temp
as $$
  select
    d.entity_kind,
    d.entity_id,
    d.title,
    d.subtitle,
    d.href
  from search.documents d
  where d.tenant_id = public.current_tenant_id()
    and p_kinds is not null
    and cardinality(p_kinds) > 0
    and d.entity_kind = any (p_kinds)
  order by d.updated_at desc nulls last
  limit greatest(coalesce(p_limit, 8), 1);
$$;

revoke all on function public.global_search_suggestions(text[], int) from public, anon;
grant execute on function public.global_search_suggestions(text[], int) to authenticated;
