-- Globale Suche: project_id, file/wiki_note, RPC-Filter, Wiki-Trigger, File-RPCs.
-- Setzt 20260910120000 + 20260911120000 voraus.

begin;

alter table search.documents
  add column if not exists project_id uuid references public.projects(id) on delete cascade;

create index if not exists search_documents_tenant_project
  on search.documents (tenant_id, project_id)
  where project_id is not null;

alter table search.documents drop constraint if exists documents_entity_kind_check;
alter table search.documents add constraint documents_entity_kind_check
  check (entity_kind in (
    'project','task','wiki_note','file','lead','opportunity','offer','order','invoice','credit_note','delivery_note',
    'customer','vendor','contact','employee','article','asset','collection','site_log',
    'user','template','workflow','cost_center','location','legal_entity','bank_account','sequence'
  ));

drop function if exists search.upsert_document(uuid, text, uuid, text, text, text, text);

create or replace function search.upsert_document(
  p_tenant_id uuid,
  p_entity_kind text,
  p_entity_id uuid,
  p_module_key text,
  p_title text,
  p_subtitle text,
  p_href text,
  p_project_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = search, public, pg_temp
as $$
declare
  v_title text := coalesce(nullif(btrim(p_title), ''), '(ohne Titel)');
  v_subtitle text := nullif(btrim(coalesce(p_subtitle, '')), '');
  v_tsv tsvector;
begin
  v_tsv :=
    setweight(to_tsvector('german', coalesce(v_title, '')), 'A')
    || setweight(to_tsvector('german', coalesce(v_subtitle, '')), 'B');

  insert into search.documents (
    tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at, project_id
  ) values (
    p_tenant_id, p_entity_kind, p_entity_id, p_module_key, v_title, v_subtitle, p_href, v_tsv, now(), p_project_id
  )
  on conflict (tenant_id, entity_kind, entity_id) do update
  set
    module_key = excluded.module_key,
    title = excluded.title,
    subtitle = excluded.subtitle,
    href = excluded.href,
    search_tsv = excluded.search_tsv,
    updated_at = now(),
    project_id = excluded.project_id;
end;
$$;

revoke all on function search.upsert_document(uuid, text, uuid, text, text, text, text, uuid)
  from public, anon, authenticated;

drop function if exists search.search_documents(text, text[], int);

create or replace function search.search_documents(
  p_query text,
  p_kinds text[],
  p_limit_per_kind int,
  p_project_id uuid default null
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
  if v_q = '' or p_kinds is null or cardinality(p_kinds) = 0 then return; end if;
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
      and (p_project_id is null or d.project_id = p_project_id)
      and (p_project_id is not null or d.entity_kind not in ('file', 'wiki_note'))
      and (
        d.entity_kind <> 'collection'
        or public.can_access_work_collection(d.entity_id, false)
      )
      and (
        d.entity_kind <> 'employee'
        or public.hr_core_can_manage()
        or d.entity_id = public.current_employee_id()
      )
      and (
        d.entity_kind not in ('vendor', 'delivery_note')
        or public.has_finance_role()
      )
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

revoke all on function search.search_documents(text, text[], int, uuid) from public, anon;
grant execute on function search.search_documents(text, text[], int, uuid) to authenticated;

drop function if exists public.global_search_documents(text, text[], int);

create or replace function public.global_search_documents(
  p_query text,
  p_kinds text[],
  p_limit_per_kind int default 8,
  p_project_id uuid default null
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
  from search.search_documents(p_query, p_kinds, p_limit_per_kind, p_project_id);
$$;

revoke all on function public.global_search_documents(text, text[], int, uuid) from public, anon;
grant execute on function public.global_search_documents(text, text[], int, uuid) to authenticated;

drop function if exists public.global_search_suggestions(text[], int);

create or replace function public.global_search_suggestions(
  p_kinds text[],
  p_limit int default 8,
  p_project_id uuid default null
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
    and (p_project_id is null or d.project_id = p_project_id)
    and (p_project_id is not null or d.entity_kind not in ('file', 'wiki_note'))
    and (
      d.entity_kind <> 'collection'
      or public.can_access_work_collection(d.entity_id, false)
    )
    and (
      d.entity_kind <> 'employee'
      or public.hr_core_can_manage()
      or d.entity_id = public.current_employee_id()
    )
    and (
      d.entity_kind not in ('vendor', 'delivery_note')
      or public.has_finance_role()
    )
  order by d.updated_at desc nulls last
  limit greatest(coalesce(p_limit, 8), 1);
$$;

revoke all on function public.global_search_suggestions(text[], int, uuid) from public, anon;
grant execute on function public.global_search_suggestions(text[], int, uuid) to authenticated;

create or replace function search.upsert_file_document(
  p_project_id uuid,
  p_entity_id uuid,
  p_title text,
  p_subtitle text,
  p_href text
) returns void
language plpgsql security definer set search_path = search, public, pg_temp as $$
declare
  v_tenant uuid := public.current_tenant_id();
begin
  if v_tenant is null then return; end if;
  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.tenant_id = v_tenant
  ) then return; end if;
  perform search.upsert_document(
    v_tenant, 'file', p_entity_id, 'files', p_title, p_subtitle, p_href, p_project_id
  );
end $$;

create or replace function search.delete_file_document(p_entity_id uuid) returns void
language plpgsql security definer set search_path = search, public, pg_temp as $$
declare
  v_tenant uuid := public.current_tenant_id();
begin
  if v_tenant is null then return; end if;
  perform search.delete_document(v_tenant, 'file', p_entity_id);
end $$;

revoke all on function search.upsert_file_document(uuid, uuid, text, text, text) from public, anon;
revoke all on function search.delete_file_document(uuid) from public, anon;
grant execute on function search.upsert_file_document(uuid, uuid, text, text, text) to authenticated;
grant execute on function search.delete_file_document(uuid) to authenticated;

create or replace function search.sync_project_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'project', old.id);
    return old;
  end if;
  if coalesce(new.is_system, false) or new.is_active is distinct from true then
    perform search.delete_document(new.tenant_id, 'project', new.id);
    return new;
  end if;
  perform search.upsert_document(
    new.tenant_id, 'project', new.id, 'projects', new.name, new.code,
    '/dashboard/projects/' || new.id::text, new.id
  );
  return new;
end;
$$;

create or replace function search.sync_task_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'task', old.id); return old;
  end if;
  perform search.upsert_document(
    new.tenant_id, 'task', new.id, 'tasks', new.title,
    coalesce(new.linked_entity_label, new.description),
    '/dashboard/tasks?task=' || new.id::text,
    case when new.linked_entity_type = 'project' then new.linked_entity_id else null end
  );
  return new;
end $$;

create or replace function search.sync_site_log_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
declare v_project_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'site_log', old.id); return old;
  end if;
  select p.name into v_project_name from public.projects p
  where p.id = new.project_id and p.tenant_id = new.tenant_id;
  perform search.upsert_document(
    new.tenant_id, 'site_log', new.id, 'projects',
    coalesce(v_project_name, '(Baustellenbericht)') || ' — ' || new.log_date::text,
    coalesce(new.events, new.trade),
    '/dashboard/projects/' || new.project_id::text || '?siteLog=' || new.id::text,
    new.project_id
  );
  return new;
end $$;

create or replace function search.sync_offer_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, finance, pg_temp
as $$
declare
  v_customer_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'offer', old.id);
    return old;
  end if;
  select c.name into v_customer_name
  from finance.customers c
  where c.id = new.customer_id and c.tenant_id = new.tenant_id;
  perform search.upsert_document(
    new.tenant_id, 'offer', new.id, 'finance',
    search.doc_number_subject_title(new.offer_number, new.subject),
    v_customer_name,
    '/dashboard/finance/finance-core-offers/' || new.id::text,
    new.project_id
  );
  return new;
end;
$$;

create or replace function search.sync_order_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, finance, pg_temp
as $$
declare
  v_customer_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'order', old.id);
    return old;
  end if;
  select c.name into v_customer_name
  from finance.customers c
  where c.id = new.customer_id and c.tenant_id = new.tenant_id;
  perform search.upsert_document(
    new.tenant_id, 'order', new.id, 'finance',
    search.doc_number_subject_title(new.order_number, new.subject),
    v_customer_name,
    '/dashboard/finance/finance-core-orders/' || new.id::text,
    new.project_id
  );
  return new;
end;
$$;

create or replace function search.sync_invoice_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, pg_temp
as $$
declare
  v_customer_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'invoice', old.id);
    return old;
  end if;
  if new.status = 'void' then
    perform search.delete_document(new.tenant_id, 'invoice', new.id);
    return new;
  end if;
  select fc.name into v_customer_name
  from public.finance_customers fc
  where fc.id = new.customer_id and fc.tenant_id = new.tenant_id;
  perform search.upsert_document(
    new.tenant_id, 'invoice', new.id, 'finance',
    search.doc_number_subject_title(new.invoice_number, new.subject),
    v_customer_name,
    '/dashboard/finance/invoices/' || new.id::text,
    new.project_id
  );
  return new;
end;
$$;

create or replace function search.refresh_wiki_note(p_note_id uuid)
returns void
language plpgsql security definer set search_path = search, public, notes, pg_temp as $$
declare
  v_note notes.notes%rowtype;
  v_folder_name text;
  v_project_id uuid;
  v_subtitle text;
begin
  select * into v_note from notes.notes n where n.id = p_note_id;
  if not found then
    delete from search.documents d where d.entity_kind = 'wiki_note' and d.entity_id = p_note_id;
    return;
  end if;
  if v_note.deleted_at is not null then
    perform search.delete_document(v_note.tenant_id, 'wiki_note', p_note_id);
    return;
  end if;

  select x.pid into v_project_id from (
    select nl.entity_id as pid from notes.note_links nl
      where nl.note_id = p_note_id and nl.entity_type = 'project'
    union
    select fl.entity_id from notes.folder_links fl
      where fl.folder_id = v_note.folder_id and fl.entity_type = 'project'
  ) x
  order by x.pid
  limit 1;

  if v_project_id is null then
    perform search.delete_document(v_note.tenant_id, 'wiki_note', p_note_id);
    return;
  end if;

  select f.name into v_folder_name from notes.folders f where f.id = v_note.folder_id;
  v_subtitle := btrim(coalesce(v_folder_name, '') || ' ' || coalesce(left(v_note.content_text, 800), ''));

  perform search.upsert_document(
    v_note.tenant_id, 'wiki_note', v_note.id, 'notes',
    coalesce(nullif(btrim(v_note.title), ''), '(Notiz)'),
    nullif(v_subtitle, ''),
    '/dashboard/projects/' || v_project_id::text || '?tab=wiki&note=' || v_note.id::text,
    v_project_id
  );
end $$;

create or replace function search.sync_wiki_note_document()
returns trigger
language plpgsql security definer set search_path = search, public, notes, pg_temp as $$
begin
  if tg_table_name = 'notes' then
    if tg_op = 'DELETE' then
      perform search.refresh_wiki_note(old.id);
      return old;
    end if;
    perform search.refresh_wiki_note(new.id);
    return new;
  end if;
  if tg_table_name = 'note_links' then
    if tg_op = 'DELETE' then
      perform search.refresh_wiki_note(old.note_id);
      return old;
    end if;
    perform search.refresh_wiki_note(new.note_id);
    return new;
  end if;
  if tg_op = 'DELETE' then
    perform search.refresh_wiki_note(n.id)
    from notes.notes n where n.folder_id = old.folder_id;
    return old;
  end if;
  perform search.refresh_wiki_note(n.id)
  from notes.notes n where n.folder_id = new.folder_id;
  return new;
end $$;

drop trigger if exists search_sync_wiki_note_document on notes.notes;
create trigger search_sync_wiki_note_document
  after insert or update or delete on notes.notes
  for each row execute function search.sync_wiki_note_document();

drop trigger if exists search_sync_wiki_note_link_document on notes.note_links;
create trigger search_sync_wiki_note_link_document
  after insert or update or delete on notes.note_links
  for each row execute function search.sync_wiki_note_document();

drop trigger if exists search_sync_wiki_folder_link_document on notes.folder_links;
create trigger search_sync_wiki_folder_link_document
  after insert or update or delete on notes.folder_links
  for each row execute function search.sync_wiki_note_document();

update search.documents d
set project_id = d.entity_id
where d.entity_kind = 'project' and d.project_id is distinct from d.entity_id;

update search.documents d
set project_id = t.linked_entity_id
from public.tenant_tasks t
where d.entity_kind = 'task' and d.entity_id = t.id and d.tenant_id = t.tenant_id
  and t.linked_entity_type = 'project';

update search.documents d
set project_id = s.project_id
from public.project_site_log_entries s
where d.entity_kind = 'site_log' and d.entity_id = s.id and d.tenant_id = s.tenant_id;

update search.documents d
set project_id = o.project_id
from finance.offers o
where d.entity_kind = 'offer' and d.entity_id = o.id and d.tenant_id = o.tenant_id;

update search.documents d
set project_id = o.project_id
from finance.orders o
where d.entity_kind = 'order' and d.entity_id = o.id and d.tenant_id = o.tenant_id;

update search.documents d
set project_id = i.project_id
from public.finance_invoices i
where d.entity_kind = 'invoice' and d.entity_id = i.id and d.tenant_id = i.tenant_id;

select search.refresh_wiki_note(n.id) from notes.notes n where n.deleted_at is null;

commit;
