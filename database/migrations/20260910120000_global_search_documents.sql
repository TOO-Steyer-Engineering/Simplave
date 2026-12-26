-- File: 20260910120000_global_search_documents.sql
-- Globale Suche V1: Schema search, Index-Tabelle, Sync-Trigger, RPC, Backfill.
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Schema + Tabelle
-- ─────────────────────────────────────────────────────

create schema if not exists search;

create table if not exists search.documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_kind text not null
    check (entity_kind in ('project', 'offer', 'order', 'invoice', 'customer', 'contact')),
  entity_id uuid not null,
  module_key text not null,
  title text not null,
  subtitle text,
  href text not null,
  search_tsv tsvector not null,
  updated_at timestamptz not null default now(),
  unique (tenant_id, entity_kind, entity_id)
);

create index if not exists search_documents_tsv_gin
  on search.documents using gin (search_tsv);

create index if not exists search_documents_tenant_kind
  on search.documents (tenant_id, entity_kind);

-- ─────────────────────────────────────────────────────
-- 2) RLS
-- ─────────────────────────────────────────────────────

alter table search.documents enable row level security;

revoke all on table search.documents from public, anon, authenticated;
revoke all on schema search from public, anon;
grant usage on schema search to authenticated;

drop policy if exists search_documents_select_tenant on search.documents;
create policy search_documents_select_tenant
  on search.documents
  for select
  to authenticated
  using (tenant_id = public.current_tenant_id());

grant select on table search.documents to authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Upsert / Delete Helpers
-- ─────────────────────────────────────────────────────

create or replace function search.upsert_document(
  p_tenant_id uuid,
  p_entity_kind text,
  p_entity_id uuid,
  p_module_key text,
  p_title text,
  p_subtitle text,
  p_href text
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
    tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
  ) values (
    p_tenant_id, p_entity_kind, p_entity_id, p_module_key, v_title, v_subtitle, p_href, v_tsv, now()
  )
  on conflict (tenant_id, entity_kind, entity_id) do update
  set
    module_key = excluded.module_key,
    title = excluded.title,
    subtitle = excluded.subtitle,
    href = excluded.href,
    search_tsv = excluded.search_tsv,
    updated_at = now();
end;
$$;

create or replace function search.delete_document(
  p_tenant_id uuid,
  p_entity_kind text,
  p_entity_id uuid
)
returns void
language plpgsql
security definer
set search_path = search, public, pg_temp
as $$
begin
  delete from search.documents d
  where d.tenant_id = p_tenant_id
    and d.entity_kind = p_entity_kind
    and d.entity_id = p_entity_id;
end;
$$;

revoke all on function search.upsert_document(uuid, text, uuid, text, text, text, text)
  from public, anon, authenticated;
revoke all on function search.delete_document(uuid, text, uuid)
  from public, anon, authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Title helper (Nummer + optional Subject)
-- ─────────────────────────────────────────────────────

create or replace function search.doc_number_subject_title(p_number text, p_subject text)
returns text
language sql
immutable
as $$
  select coalesce(p_number, '')
    || case when p_subject is not null then ' — ' || p_subject else '' end;
$$;

-- ─────────────────────────────────────────────────────
-- 5) Sync triggers — projects
-- ─────────────────────────────────────────────────────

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

  -- Wie Projektlisten: nur aktive, nicht-System-Projekte indexieren.
  if coalesce(new.is_system, false) or new.is_active is distinct from true then
    perform search.delete_document(new.tenant_id, 'project', new.id);
    return new;
  end if;

  perform search.upsert_document(
    new.tenant_id,
    'project',
    new.id,
    'projects',
    new.name,
    new.code,
    '/dashboard/projects/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_project_document on public.projects;
create trigger search_sync_project_document
  after insert or update or delete on public.projects
  for each row execute function search.sync_project_document();

-- ─────────────────────────────────────────────────────
-- 6) Sync triggers — finance.offers
-- ─────────────────────────────────────────────────────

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
  where c.id = new.customer_id
    and c.tenant_id = new.tenant_id;

  perform search.upsert_document(
    new.tenant_id,
    'offer',
    new.id,
    'finance',
    search.doc_number_subject_title(new.offer_number, new.subject),
    v_customer_name,
    '/dashboard/finance/finance-core-offers/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_offer_document on finance.offers;
create trigger search_sync_offer_document
  after insert or update or delete on finance.offers
  for each row execute function search.sync_offer_document();

-- ─────────────────────────────────────────────────────
-- 7) Sync triggers — finance.orders
-- ─────────────────────────────────────────────────────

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
  where c.id = new.customer_id
    and c.tenant_id = new.tenant_id;

  perform search.upsert_document(
    new.tenant_id,
    'order',
    new.id,
    'finance',
    search.doc_number_subject_title(new.order_number, new.subject),
    v_customer_name,
    '/dashboard/finance/finance-core-orders/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_order_document on finance.orders;
create trigger search_sync_order_document
  after insert or update or delete on finance.orders
  for each row execute function search.sync_order_document();

-- ─────────────────────────────────────────────────────
-- 8) Sync triggers — public.finance_invoices
-- ─────────────────────────────────────────────────────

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
  where fc.id = new.customer_id
    and fc.tenant_id = new.tenant_id;

  perform search.upsert_document(
    new.tenant_id,
    'invoice',
    new.id,
    'finance',
    search.doc_number_subject_title(new.invoice_number, new.subject),
    v_customer_name,
    '/dashboard/finance/invoices/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_invoice_document on public.finance_invoices;
create trigger search_sync_invoice_document
  after insert or update or delete on public.finance_invoices
  for each row execute function search.sync_invoice_document();

-- ─────────────────────────────────────────────────────
-- 9) Sync triggers — finance.customers
-- ─────────────────────────────────────────────────────

create or replace function search.sync_customer_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, finance, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'customer', old.id);
    return old;
  end if;

  -- is_active existiert auf finance.customers nicht; status-Filter bewusst nicht.
  perform search.upsert_document(
    new.tenant_id,
    'customer',
    new.id,
    'finance',
    new.name,
    new.customer_number,
    '/dashboard/finance/customers/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_customer_document on finance.customers;
create trigger search_sync_customer_document
  after insert or update or delete on finance.customers
  for each row execute function search.sync_customer_document();

-- ─────────────────────────────────────────────────────
-- 10) Sync triggers — finance.customer_contacts
-- ─────────────────────────────────────────────────────

create or replace function search.sync_customer_contact_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, finance, pg_temp
as $$
declare
  v_party_name text;
  v_subtitle text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'contact', old.id);
    return old;
  end if;

  select c.name into v_party_name
  from finance.customers c
  where c.id = new.customer_id
    and c.tenant_id = new.tenant_id;

  v_subtitle := coalesce(nullif(btrim(coalesce(new.email, '')), ''), v_party_name);

  perform search.upsert_document(
    new.tenant_id,
    'contact',
    new.id,
    'finance',
    new.name,
    v_subtitle,
    '/dashboard/finance/contacts/customer/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_customer_contact_document on finance.customer_contacts;
create trigger search_sync_customer_contact_document
  after insert or update or delete on finance.customer_contacts
  for each row execute function search.sync_customer_contact_document();

-- ─────────────────────────────────────────────────────
-- 11) Sync triggers — finance.vendor_contacts
-- ─────────────────────────────────────────────────────

create or replace function search.sync_vendor_contact_document()
returns trigger
language plpgsql
security definer
set search_path = search, public, finance, pg_temp
as $$
declare
  v_party_name text;
  v_subtitle text;
begin
  if tg_op = 'DELETE' then
    perform search.delete_document(old.tenant_id, 'contact', old.id);
    return old;
  end if;

  select v.name into v_party_name
  from finance.vendors v
  where v.id = new.vendor_id
    and v.tenant_id = new.tenant_id;

  v_subtitle := coalesce(nullif(btrim(coalesce(new.email, '')), ''), v_party_name);

  perform search.upsert_document(
    new.tenant_id,
    'contact',
    new.id,
    'finance',
    new.name,
    v_subtitle,
    '/dashboard/finance/contacts/vendor/' || new.id::text
  );
  return new;
end;
$$;

drop trigger if exists search_sync_vendor_contact_document on finance.vendor_contacts;
create trigger search_sync_vendor_contact_document
  after insert or update or delete on finance.vendor_contacts
  for each row execute function search.sync_vendor_contact_document();

-- ─────────────────────────────────────────────────────
-- 12) RPC search.search_documents
-- ─────────────────────────────────────────────────────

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
begin
  if v_q = '' or p_kinds is null or cardinality(p_kinds) = 0 then
    return;
  end if;

  begin
    v_tsquery := websearch_to_tsquery('german', v_q);
  exception when others then
    v_tsquery := null;
  end;

  if v_tsquery is null or v_tsquery::text = '' then
    v_tsquery := plainto_tsquery('german', v_q);
  end if;

  if v_tsquery is null or v_tsquery::text = '' then
    return;
  end if;

  return query
  with ranked as (
    select
      d.entity_kind,
      d.entity_id,
      d.title,
      d.subtitle,
      d.href,
      ts_rank(d.search_tsv, v_tsquery)::real as rank,
      row_number() over (
        partition by d.entity_kind
        order by ts_rank(d.search_tsv, v_tsquery) desc, d.updated_at desc
      ) as rn
    from search.documents d
    where d.tenant_id = public.current_tenant_id()
      and d.entity_kind = any (p_kinds)
      and d.search_tsv @@ v_tsquery
  )
  select r.entity_kind, r.entity_id, r.title, r.subtitle, r.href, r.rank
  from ranked r
  where r.rn <= v_limit
  order by r.entity_kind, r.rank desc;
end;
$$;

revoke all on function search.search_documents(text, text[], int) from public, anon;
grant execute on function search.search_documents(text, text[], int) to authenticated;

-- ─────────────────────────────────────────────────────
-- 13) Backfill
-- ─────────────────────────────────────────────────────

-- projects (ohne System-/inaktive Projekte; wie Default-Listen is_active = true)
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  p.tenant_id,
  'project',
  p.id,
  'projects',
  p.name,
  p.code,
  '/dashboard/projects/' || p.id::text,
  setweight(to_tsvector('german', coalesce(p.name, '')), 'A')
    || setweight(to_tsvector('german', coalesce(p.code, '')), 'B'),
  now()
from public.projects p
where not coalesce(p.is_system, false)
  and p.is_active = true
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

-- offers
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  o.tenant_id,
  'offer',
  o.id,
  'finance',
  search.doc_number_subject_title(o.offer_number, o.subject),
  c.name,
  '/dashboard/finance/finance-core-offers/' || o.id::text,
  setweight(to_tsvector('german', coalesce(search.doc_number_subject_title(o.offer_number, o.subject), '')), 'A')
    || setweight(to_tsvector('german', coalesce(c.name, '')), 'B'),
  now()
from finance.offers o
left join finance.customers c
  on c.id = o.customer_id and c.tenant_id = o.tenant_id
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

-- orders
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  o.tenant_id,
  'order',
  o.id,
  'finance',
  search.doc_number_subject_title(o.order_number, o.subject),
  c.name,
  '/dashboard/finance/finance-core-orders/' || o.id::text,
  setweight(to_tsvector('german', coalesce(search.doc_number_subject_title(o.order_number, o.subject), '')), 'A')
    || setweight(to_tsvector('german', coalesce(c.name, '')), 'B'),
  now()
from finance.orders o
left join finance.customers c
  on c.id = o.customer_id and c.tenant_id = o.tenant_id
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

-- invoices (ohne void); Kundenname via public.finance_customers (FK)
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  i.tenant_id,
  'invoice',
  i.id,
  'finance',
  search.doc_number_subject_title(i.invoice_number, i.subject),
  fc.name,
  '/dashboard/finance/invoices/' || i.id::text,
  setweight(to_tsvector('german', coalesce(search.doc_number_subject_title(i.invoice_number, i.subject), '')), 'A')
    || setweight(to_tsvector('german', coalesce(fc.name, '')), 'B'),
  now()
from public.finance_invoices i
left join public.finance_customers fc
  on fc.id = i.customer_id and fc.tenant_id = i.tenant_id
where i.status is distinct from 'void'
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

-- customers (finance.customers — Listenquelle)
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  c.tenant_id,
  'customer',
  c.id,
  'finance',
  c.name,
  c.customer_number,
  '/dashboard/finance/customers/' || c.id::text,
  setweight(to_tsvector('german', coalesce(c.name, '')), 'A')
    || setweight(to_tsvector('german', coalesce(c.customer_number, '')), 'B'),
  now()
from finance.customers c
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

-- customer contacts
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  cc.tenant_id,
  'contact',
  cc.id,
  'finance',
  cc.name,
  coalesce(nullif(btrim(coalesce(cc.email, '')), ''), c.name),
  '/dashboard/finance/contacts/customer/' || cc.id::text,
  setweight(to_tsvector('german', coalesce(cc.name, '')), 'A')
    || setweight(
      to_tsvector(
        'german',
        coalesce(nullif(btrim(coalesce(cc.email, '')), ''), c.name, '')
      ),
      'B'
    ),
  now()
from finance.customer_contacts cc
left join finance.customers c
  on c.id = cc.customer_id and c.tenant_id = cc.tenant_id
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

-- vendor contacts
insert into search.documents (
  tenant_id, entity_kind, entity_id, module_key, title, subtitle, href, search_tsv, updated_at
)
select
  vc.tenant_id,
  'contact',
  vc.id,
  'finance',
  vc.name,
  coalesce(nullif(btrim(coalesce(vc.email, '')), ''), v.name),
  '/dashboard/finance/contacts/vendor/' || vc.id::text,
  setweight(to_tsvector('german', coalesce(vc.name, '')), 'A')
    || setweight(
      to_tsvector(
        'german',
        coalesce(nullif(btrim(coalesce(vc.email, '')), ''), v.name, '')
      ),
      'B'
    ),
  now()
from finance.vendor_contacts vc
left join finance.vendors v
  on v.id = vc.vendor_id and v.tenant_id = vc.tenant_id
on conflict (tenant_id, entity_kind, entity_id) do update
set
  module_key = excluded.module_key,
  title = excluded.title,
  subtitle = excluded.subtitle,
  href = excluded.href,
  search_tsv = excluded.search_tsv,
  updated_at = now();

commit;
