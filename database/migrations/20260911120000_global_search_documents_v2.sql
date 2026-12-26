-- Globale Suche V2: weitere Listen-Entitäten, Trigger und Backfill.
-- Setzt die V1-Migration 20260910120000_global_search_documents.sql voraus.

begin;

alter table search.documents drop constraint if exists documents_entity_kind_check;
alter table search.documents add constraint documents_entity_kind_check
  check (entity_kind in (
    'project','task','lead','opportunity','offer','order','invoice','credit_note','delivery_note',
    'customer','vendor','contact','employee','article','asset','collection','site_log',
    'user','template','workflow','cost_center','location','legal_entity','bank_account','sequence'
  ));

-- Collections bleiben vollständig im tenantweiten Index. Auf dem Lesepfad wird
-- ihre benutzerspezifische ACL geprüft, damit private Metadaten weder über die
-- Suche noch über Vorschläge oder direkten Tabellenzugriff sichtbar werden.
drop policy if exists search_documents_select_tenant on search.documents;
create policy search_documents_select_tenant
  on search.documents
  for select
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      entity_kind <> 'collection'
      or public.can_access_work_collection(entity_id, false)
    )
    and (
      entity_kind <> 'employee'
      or public.hr_core_can_manage()
      or entity_id = public.current_employee_id()
    )
    and (
      entity_kind not in ('vendor', 'delivery_note')
      or public.has_finance_role()
    )
  );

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

revoke all on function public.global_search_suggestions(text[], int) from public, anon;
grant execute on function public.global_search_suggestions(text[], int) to authenticated;

-- Tasks
create or replace function search.sync_task_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'task', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'task', new.id, 'tasks', new.title,
    coalesce(new.linked_entity_label, new.description), '/dashboard/tasks?task=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_task_document on public.tenant_tasks;
create trigger search_sync_task_document after insert or update or delete on public.tenant_tasks
for each row execute function search.sync_task_document();

-- CRM
create or replace function search.sync_lead_document() returns trigger
language plpgsql security definer set search_path = search, public, crm, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'lead', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'lead', new.id, 'crm',
    coalesce(nullif(btrim(new.company), ''), new.contact_name, '(Lead)'),
    coalesce(new.email, new.contact_name), '/dashboard/crm/leads/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_lead_document on crm.leads;
create trigger search_sync_lead_document after insert or update or delete on crm.leads
for each row execute function search.sync_lead_document();

create or replace function search.sync_opportunity_document() returns trigger
language plpgsql security definer set search_path = search, public, crm, pg_temp as $$
declare v_lead_company text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'opportunity', old.id); return old;
  end if;
  select l.company into v_lead_company from crm.leads l
  where l.id = new.lead_id and l.tenant_id = new.tenant_id;
  perform search.upsert_document(new.tenant_id, 'opportunity', new.id, 'crm',
    new.name, v_lead_company, '/dashboard/crm/opportunities/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_opportunity_document on crm.opportunities;
create trigger search_sync_opportunity_document after insert or update or delete on crm.opportunities
for each row execute function search.sync_opportunity_document();

-- Finance documents and vendors
create or replace function search.sync_credit_note_document() returns trigger
language plpgsql security definer set search_path = search, public, finance, pg_temp as $$
declare v_customer_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'credit_note', old.id); return old;
  end if;
  if new.status = 'void' then
    perform search.delete_document(new.tenant_id, 'credit_note', new.id); return new;
  end if;
  select c.name into v_customer_name from finance.customers c
  where c.id = new.customer_id and c.tenant_id = new.tenant_id;
  perform search.upsert_document(new.tenant_id, 'credit_note', new.id, 'finance',
    search.doc_number_subject_title(new.credit_note_number, new.reason), v_customer_name,
    '/dashboard/finance/finance-core-credit-notes/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_credit_note_document on finance.credit_notes;
create trigger search_sync_credit_note_document after insert or update or delete on finance.credit_notes
for each row execute function search.sync_credit_note_document();

create or replace function search.sync_delivery_note_document() returns trigger
language plpgsql security definer set search_path = search, public, finance, pg_temp as $$
declare v_customer_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'delivery_note', old.id); return old;
  end if;
  if new.status = 'void' then
    perform search.delete_document(new.tenant_id, 'delivery_note', new.id); return new;
  end if;
  select c.name into v_customer_name from finance.customers c
  where c.id = new.customer_id and c.tenant_id = new.tenant_id;
  perform search.upsert_document(new.tenant_id, 'delivery_note', new.id, 'finance',
    new.delivery_note_number, v_customer_name,
    '/dashboard/finance/finance-core-delivery-notes/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_delivery_note_document on finance.delivery_notes;
create trigger search_sync_delivery_note_document after insert or update or delete on finance.delivery_notes
for each row execute function search.sync_delivery_note_document();

create or replace function search.sync_vendor_document() returns trigger
language plpgsql security definer set search_path = search, public, finance, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'vendor', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'vendor', new.id, 'finance',
    new.name, coalesce(new.vendor_number, new.legal_name),
    '/dashboard/finance/finance-core-vendors/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_vendor_document on finance.vendors;
create trigger search_sync_vendor_document after insert or update or delete on finance.vendors
for each row execute function search.sync_vendor_document();

-- HR and inventory
create or replace function search.sync_employee_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'employee', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'employee', new.id, 'hr',
    concat_ws(' ', new.first_name, new.last_name), coalesce(new.employee_number, new.work_email, new.email),
    '/dashboard/hr/hr-core-employees/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_employee_document on public.hr_core_employees;
create trigger search_sync_employee_document after insert or update or delete on public.hr_core_employees
for each row execute function search.sync_employee_document();

create or replace function search.sync_article_document() returns trigger
language plpgsql security definer set search_path = search, public, inventory, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'article', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'article', new.id, 'inventory',
    new.name, new.article_number, '/dashboard/inventory/articles?article=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_article_document on inventory.articles;
create trigger search_sync_article_document after insert or update or delete on inventory.articles
for each row execute function search.sync_article_document();

create or replace function search.sync_asset_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'asset', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'asset', new.id, 'inventory',
    new.name, coalesce(new.asset_number, new.serial_number),
    '/dashboard/inventory/assets?asset=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_asset_document on public.hr_core_assets;
create trigger search_sync_asset_document after insert or update or delete on public.hr_core_assets
for each row execute function search.sync_asset_document();

-- Collections and site logs
create or replace function search.sync_collection_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'collection', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'collection', new.id, 'collections',
    new.name, new.description, '/dashboard/collections/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_collection_document on public.work_collections;
create trigger search_sync_collection_document after insert or update or delete on public.work_collections
for each row execute function search.sync_collection_document();

create or replace function search.sync_site_log_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
declare v_project_name text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'site_log', old.id); return old;
  end if;
  select p.name into v_project_name from public.projects p
  where p.id = new.project_id and p.tenant_id = new.tenant_id;
  perform search.upsert_document(new.tenant_id, 'site_log', new.id, 'projects',
    coalesce(v_project_name, '(Baustellenbericht)') || ' — ' || new.log_date::text,
    coalesce(new.events, new.trade),
    '/dashboard/projects/' || new.project_id::text || '?siteLog=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_site_log_document on public.project_site_log_entries;
create trigger search_sync_site_log_document after insert or update or delete on public.project_site_log_entries
for each row execute function search.sync_site_log_document();

-- Settings
create or replace function search.refresh_user_documents(p_user_id uuid) returns void
language plpgsql security definer set search_path = search, public, pg_temp as $$
declare
  v_profile public.profiles%rowtype;
  v_tenant_id uuid;
begin
  -- Neu aufbauen, damit entfernte oder verschobene Mitgliedschaften keine
  -- veralteten tenantweiten Suchdokumente hinterlassen.
  delete from search.documents d
  where d.entity_kind = 'user' and d.entity_id = p_user_id;

  select * into v_profile from public.profiles p where p.id = p_user_id;
  if not found then return; end if;

  for v_tenant_id in
    select v_profile.tenant_id
    union
    select ur.tenant_id from public.user_roles ur where ur.user_id = p_user_id
  loop
    perform search.upsert_document(v_tenant_id, 'user', v_profile.id, 'settings',
      coalesce(v_profile.display_name, v_profile.email, '(Benutzer)'), v_profile.email,
      '/settings/access?userId=' || v_profile.id::text);
  end loop;
end $$;

revoke all on function search.refresh_user_documents(uuid) from public, anon, authenticated;

create or replace function search.sync_user_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.refresh_user_documents(old.id); return old;
  end if;
  if tg_op = 'UPDATE'
    and old.display_name is not distinct from new.display_name
    and old.email is not distinct from new.email
    and old.tenant_id is not distinct from new.tenant_id
  then
    return new;
  end if;
  perform search.refresh_user_documents(new.id);
  return new;
end $$;
drop trigger if exists search_sync_user_document on public.profiles;
create trigger search_sync_user_document after insert or update or delete on public.profiles
for each row execute function search.sync_user_document();

create or replace function search.sync_user_role_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.refresh_user_documents(old.user_id); return old;
  end if;
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    perform search.refresh_user_documents(old.user_id);
  end if;
  perform search.refresh_user_documents(new.user_id);
  return new;
end $$;
drop trigger if exists search_sync_user_role_document on public.user_roles;
create trigger search_sync_user_role_document after insert or update or delete on public.user_roles
for each row execute function search.sync_user_role_document();

create or replace function search.sync_template_document() returns trigger
language plpgsql security definer set search_path = search, public, templates_core, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'template', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'template', new.id, 'templates',
    new.name, new.status::text, '/settings/templates/library/' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_template_document on templates_core.template_definitions;
create trigger search_sync_template_document after insert or update or delete on templates_core.template_definitions
for each row execute function search.sync_template_document();

create or replace function search.sync_workflow_document() returns trigger
language plpgsql security definer set search_path = search, public, automation, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    if old.tenant_id is not null then
      perform search.delete_document(old.tenant_id, 'workflow', old.id);
    end if;
    return old;
  end if;
  if new.tenant_id is null then return new; end if;
  perform search.upsert_document(new.tenant_id, 'workflow', new.id, 'settings',
    new.name, new.description, '/settings/integrations/automations?workflow=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_workflow_document on automation.easy_workflows;
create trigger search_sync_workflow_document after insert or update or delete on automation.easy_workflows
for each row execute function search.sync_workflow_document();

-- Company
create or replace function search.sync_cost_center_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'cost_center', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'cost_center', new.id, 'company',
    new.name, new.code, '/company/cost-centers?costCenter=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_cost_center_document on public.cost_centers;
create trigger search_sync_cost_center_document after insert or update or delete on public.cost_centers
for each row execute function search.sync_cost_center_document();

create or replace function search.sync_location_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'location', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'location', new.id, 'company',
    new.name, coalesce(new.code, new.city), '/company/locations?location=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_location_document on public.locations;
create trigger search_sync_location_document after insert or update or delete on public.locations
for each row execute function search.sync_location_document();

create or replace function search.sync_legal_entity_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'legal_entity', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'legal_entity', new.id, 'company',
    new.name, coalesce(new.registration_no, new.vat_id),
    '/company/legal-entities?legalEntity=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_legal_entity_document on public.hr_core_legal_entities;
create trigger search_sync_legal_entity_document after insert or update or delete on public.hr_core_legal_entities
for each row execute function search.sync_legal_entity_document();

create or replace function search.sync_bank_account_document() returns trigger
language plpgsql security definer set search_path = search, public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'bank_account', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'bank_account', new.id, 'company',
    new.account_label, concat_ws(' · ', new.bank_name, new.iban),
    '/company/banking?bankAccount=' || new.id::text);
  return new;
end $$;
drop trigger if exists search_sync_bank_account_document on public.company_bank_accounts;
create trigger search_sync_bank_account_document after insert or update or delete on public.company_bank_accounts
for each row execute function search.sync_bank_account_document();

create or replace function search.sync_sequence_document() returns trigger
language plpgsql security definer set search_path = search, public, core, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'sequence', old.id); return old;
  end if;
  perform search.upsert_document(new.tenant_id, 'sequence', new.id, 'settings',
    new.name, new.type,
    case
      -- Es gibt derzeit keine Inventory-Sequence-Settings-Seite. Die
      -- Artikelliste nutzt den Nummernkreis und ist der gültige Modul-Einstieg.
      when new.type = 'article' then '/dashboard/inventory/articles'
      when new.type = 'employee' then '/settings/modules/hr/sequences/' || new.id::text || '/edit'
      when new.type = 'project' then '/settings/modules/projects/sequences/' || new.id::text || '/edit'
      else '/settings/modules/finance/sequences/' || new.id::text || '/edit'
    end);
  return new;
end $$;
drop trigger if exists search_sync_sequence_document on core.number_sequences;
create trigger search_sync_sequence_document after insert or update or delete on core.number_sequences
for each row execute function search.sync_sequence_document();

-- Backfill aller V2-Kinds. V1-Kinds werden bewusst nicht erneut geschrieben.
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  x.tenant_id, x.entity_kind, x.entity_id, x.module_key,
  coalesce(nullif(btrim(x.title), ''), '(ohne Titel)'),
  nullif(btrim(coalesce(x.subtitle, '')), ''),
  x.href,
  setweight(to_tsvector('german', coalesce(x.title, '')), 'A')
    || setweight(to_tsvector('german', coalesce(x.subtitle, '')), 'B'),
  now()
from (
  select t.tenant_id, 'task'::text entity_kind, t.id entity_id, 'tasks'::text module_key,
    t.title, coalesce(t.linked_entity_label, t.description) subtitle,
    '/dashboard/tasks?task=' || t.id::text href
  from public.tenant_tasks t
  union all
  select l.tenant_id, 'lead', l.id, 'crm', coalesce(nullif(btrim(l.company), ''), l.contact_name, '(Lead)'),
    coalesce(l.email, l.contact_name), '/dashboard/crm/leads/' || l.id::text from crm.leads l
  union all
  select o.tenant_id, 'opportunity', o.id, 'crm', o.name, l.company,
    '/dashboard/crm/opportunities/' || o.id::text
  from crm.opportunities o left join crm.leads l on l.id = o.lead_id and l.tenant_id = o.tenant_id
  union all
  select n.tenant_id, 'credit_note', n.id, 'finance',
    search.doc_number_subject_title(n.credit_note_number, n.reason), c.name,
    '/dashboard/finance/finance-core-credit-notes/' || n.id::text
  from finance.credit_notes n left join finance.customers c on c.id = n.customer_id and c.tenant_id = n.tenant_id
  where n.status <> 'void'
  union all
  select n.tenant_id, 'delivery_note', n.id, 'finance', n.delivery_note_number, c.name,
    '/dashboard/finance/finance-core-delivery-notes/' || n.id::text
  from finance.delivery_notes n left join finance.customers c on c.id = n.customer_id and c.tenant_id = n.tenant_id
  where n.status <> 'void'
  union all
  select v.tenant_id, 'vendor', v.id, 'finance', v.name, coalesce(v.vendor_number, v.legal_name),
    '/dashboard/finance/finance-core-vendors/' || v.id::text from finance.vendors v
  union all
  select e.tenant_id, 'employee', e.id, 'hr', concat_ws(' ', e.first_name, e.last_name),
    coalesce(e.employee_number, e.work_email, e.email),
    '/dashboard/hr/hr-core-employees/' || e.id::text from public.hr_core_employees e
  union all
  select a.tenant_id, 'article', a.id, 'inventory', a.name, a.article_number,
    '/dashboard/inventory/articles?article=' || a.id::text from inventory.articles a
  union all
  select a.tenant_id, 'asset', a.id, 'inventory', a.name, coalesce(a.asset_number, a.serial_number),
    '/dashboard/inventory/assets?asset=' || a.id::text from public.hr_core_assets a
  union all
  select c.tenant_id, 'collection', c.id, 'collections', c.name, c.description,
    '/dashboard/collections/' || c.id::text from public.work_collections c
  union all
  select s.tenant_id, 'site_log', s.id, 'projects',
    coalesce(p.name, '(Baustellenbericht)') || ' — ' || s.log_date::text, coalesce(s.events, s.trade),
    '/dashboard/projects/' || s.project_id::text || '?siteLog=' || s.id::text
  from public.project_site_log_entries s left join public.projects p on p.id = s.project_id and p.tenant_id = s.tenant_id
  union all
  select membership.tenant_id, 'user', p.id, 'settings',
    coalesce(p.display_name, p.email, '(Benutzer)'), p.email,
    '/settings/access?userId=' || p.id::text
  from public.profiles p
  cross join lateral (
    select p.tenant_id
    union
    select ur.tenant_id from public.user_roles ur where ur.user_id = p.id
  ) membership
  union all
  select t.tenant_id, 'template', t.id, 'templates', t.name, t.status::text,
    '/settings/templates/library/' || t.id::text from templates_core.template_definitions t
  union all
  select w.tenant_id, 'workflow', w.id, 'settings', w.name, w.description,
    '/settings/integrations/automations?workflow=' || w.id::text
  from automation.easy_workflows w where w.tenant_id is not null
  union all
  select c.tenant_id, 'cost_center', c.id, 'company', c.name, c.code,
    '/company/cost-centers?costCenter=' || c.id::text from public.cost_centers c
  union all
  select l.tenant_id, 'location', l.id, 'company', l.name, coalesce(l.code, l.city),
    '/company/locations?location=' || l.id::text from public.locations l
  union all
  select l.tenant_id, 'legal_entity', l.id, 'company', l.name, coalesce(l.registration_no, l.vat_id),
    '/company/legal-entities?legalEntity=' || l.id::text
  from public.hr_core_legal_entities l
  union all
  select b.tenant_id, 'bank_account', b.id, 'company', b.account_label,
    concat_ws(' · ', b.bank_name, b.iban), '/company/banking?bankAccount=' || b.id::text
  from public.company_bank_accounts b
  union all
  select n.tenant_id, 'sequence', n.id, 'settings', n.name, n.type,
    case
      when n.type = 'article' then '/dashboard/inventory/articles'
      when n.type = 'employee' then '/settings/modules/hr/sequences/' || n.id::text || '/edit'
      when n.type = 'project' then '/settings/modules/projects/sequences/' || n.id::text || '/edit'
      else '/settings/modules/finance/sequences/' || n.id::text || '/edit'
    end
  from core.number_sequences n
) x
on conflict (tenant_id, entity_kind, entity_id) do update set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

commit;
