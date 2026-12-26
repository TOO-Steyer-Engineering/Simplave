-- Mail-Verknüpfung: Treffer mit Details, Filter nach Kunde, Vorschläge (November 2026)
-- File: 20261104190000_mail_link_targets_rich.sql
--
-- 1. mail.search_link_targets_rich: wie search_link_targets, aber je Treffer Unterzeile, Kunde,
--    Status, Datum und Betrag; Belege (Angebot, Auftrag, Rechnung, Projekt) optional nur eines
--    Kunden; mit p_ids statt Suche liefert sie die Eckdaten verknüpfter Einträge (Info-Karte).
-- 2. mail.suggest_link_targets: Vorschläge zu einer Mail. Kunden, deren Kontakt-Adresse oder
--    Domain zu Absender/Empfängern passt (keine Freemail-Domains, nicht die eigene); Belege,
--    deren Nummer oder Bestellnummer des Kunden im Betreff oder Text steht.
--
-- Mandant aus mail.current_tenant_id(), wie search_link_targets. Idempotent.

begin;

create or replace function mail.search_link_targets_rich(
  p_entity_type text,
  p_query text,
  p_limit int default 30,
  p_customer_id uuid default null,
  p_ids uuid[] default null
)
returns table (
  entity_id uuid,
  label text,
  number_value text,
  title text,
  sublabel text,
  customer_id uuid,
  customer_name text,
  status text,
  doc_date date,
  amount_minor bigint,
  currency_code text,
  open_orders int
)
language plpgsql
stable
security definer
set search_path = mail, public
as $$
declare
  v_tenant uuid := mail.current_tenant_id();
  v_q text := '%' || coalesce(btrim(p_query), '') || '%';
  v_limit int := least(greatest(coalesce(p_limit, 30), 1), 100);
begin
  if v_tenant is null then
    raise exception 'No tenant context';
  end if;

  if p_entity_type = 'customer' then
    return query
      select c.id, c.name::text, c.customer_number::text, c.name::text,
             nullif(concat_ws(' · ', c.customer_number, a.city), '')::text,
             c.id, c.name::text, c.status::text, null::date, null::bigint, null::text,
             (select count(*)::int from finance.orders o
               where o.tenant_id = v_tenant and o.customer_id = c.id and o.status = 'open')
        from finance.customers c
        left join lateral (
          select ad.city from core.addresses ad
           where ad.tenant_id = v_tenant and ad.entity_type = 'customer' and ad.entity_id = c.id
           order by (ad.type = 'billing') desc, (ad.type = 'main') desc, ad.created_at
           limit 1
        ) a on true
       where c.tenant_id = v_tenant
         and (p_ids is null or c.id = any(p_ids))
         and (p_ids is not null
              or c.name ilike v_q or c.customer_number::text ilike v_q
              or coalesce(c.legal_name, '') ilike v_q or coalesce(c.email, '') ilike v_q
              or coalesce(a.city, '') ilike v_q)
       order by c.name
       limit v_limit;
    return;
  end if;

  if p_entity_type = 'order' then
    return query
      select o.id, o.order_number::text, o.order_number::text,
             coalesce(nullif(o.subject, ''), cu.name)::text,
             nullif(concat_ws(' · ',
               case when o.customer_order_number is not null then 'Best. ' || o.customer_order_number end,
               cu.name), '')::text,
             o.customer_id, cu.name::text,
             (case when o.status = 'open' and o.sent_at is not null then 'sent' else o.status end)::text,
             o.order_date, o.total_gross_minor, o.currency_code::text, null::int
        from finance.orders o
        left join finance.customers cu on cu.id = o.customer_id
       where o.tenant_id = v_tenant
         and (p_ids is null or o.id = any(p_ids))
         and (p_customer_id is null or o.customer_id = p_customer_id)
         and (p_ids is not null
              or o.order_number ilike v_q or coalesce(o.subject, '') ilike v_q
              or coalesce(o.customer_order_number, '') ilike v_q or coalesce(cu.name, '') ilike v_q)
       order by o.order_date desc, o.created_at desc
       limit v_limit;
    return;
  end if;

  if p_entity_type = 'offer' then
    return query
      select f.id, f.offer_number::text, f.offer_number::text,
             coalesce(nullif(f.subject, ''), cu.name)::text,
             cu.name::text,
             f.customer_id, cu.name::text, f.status::text,
             f.created_at::date, f.total_gross_minor, f.currency_code::text, null::int
        from finance.offers f
        left join finance.customers cu on cu.id = f.customer_id
       where f.tenant_id = v_tenant
         and coalesce(f.is_current_revision, true)
         and (p_ids is null or f.id = any(p_ids))
         and (p_customer_id is null or f.customer_id = p_customer_id)
         and (p_ids is not null
              or f.offer_number ilike v_q or coalesce(f.subject, '') ilike v_q or coalesce(cu.name, '') ilike v_q)
       order by f.created_at desc
       limit v_limit;
    return;
  end if;

  if p_entity_type = 'invoice' then
    return query
      select i.id, i.invoice_number::text, i.invoice_number::text,
             coalesce(nullif(i.subject, ''), cu.name)::text,
             cu.name::text,
             i.customer_id, cu.name::text, i.status::text,
             i.invoice_date, i.total_gross_minor, i.currency_code::text, null::int
        from finance.invoices i
        left join finance.customers cu on cu.id = i.customer_id
       where i.tenant_id = v_tenant
         and (p_ids is null or i.id = any(p_ids))
         and (p_customer_id is null or i.customer_id = p_customer_id)
         and (p_ids is not null
              or i.invoice_number ilike v_q or coalesce(i.subject, '') ilike v_q or coalesce(cu.name, '') ilike v_q)
       order by i.invoice_date desc nulls last, i.created_at desc
       limit v_limit;
    return;
  end if;

  if p_entity_type = 'project' then
    return query
      select p.id, p.name::text, p.code::text, p.name::text,
             nullif(concat_ws(' · ', p.code, coalesce(cu.name, p.customer_name)), '')::text,
             p.finance_customer_id, coalesce(cu.name, p.customer_name)::text, p.status::text,
             p.start_date, null::bigint, null::text, null::int
        from public.projects p
        left join finance.customers cu on cu.id = p.finance_customer_id
       where p.tenant_id = v_tenant
         and not coalesce(p.is_system, false)
         and (p_ids is null or p.id = any(p_ids))
         and (p_customer_id is null or p.finance_customer_id = p_customer_id)
         and (p_ids is not null
              or p.name ilike v_q or coalesce(p.code, '') ilike v_q or coalesce(cu.name, p.customer_name, '') ilike v_q)
       order by p.is_active desc, p.name
       limit v_limit;
    return;
  end if;

  -- Übrige Arten: einfache Suche ohne Details.
  if p_ids is not null then
    return;
  end if;
  return query
    select s.entity_id, s.label, s.number_value, s.label, s.number_value,
           null::uuid, null::text, null::text, null::date, null::bigint, null::text, null::int
      from mail.search_link_targets(p_entity_type, p_query, v_limit) s;
end;
$$;

revoke all on function mail.search_link_targets_rich(text, text, int, uuid, uuid[]) from public, anon;
grant execute on function mail.search_link_targets_rich(text, text, int, uuid, uuid[]) to authenticated, service_role;

create or replace function mail.suggest_link_targets(p_message_id uuid)
returns table (
  entity_type text,
  entity_id uuid,
  reason text
)
language plpgsql
stable
security definer
set search_path = mail, public
as $$
declare
  v_tenant uuid := mail.current_tenant_id();
  v_msg record;
  v_text text;
  v_own_domain text;
begin
  if v_tenant is null then
    raise exception 'No tenant context';
  end if;
  select m.id, m.account_id, m.subject, m.from_address, left(coalesce(m.body_text, ''), 20000) as body
    into v_msg
    from mail.email_messages m
   where m.id = p_message_id and m.tenant_id = v_tenant;
  if v_msg.id is null then
    return;
  end if;
  v_text := lower(coalesce(v_msg.subject, '') || ' ' || v_msg.body);
  select lower(split_part(a.email_address, '@', 2)) into v_own_domain
    from mail.email_accounts a where a.id = v_msg.account_id;

  return query
  with addrs as (
    select distinct lower(btrim(x.addr)) as addr
      from (
        select v_msg.from_address as addr
        union all
        select r.address from mail.email_recipients r
         where r.message_id = p_message_id and r.kind in ('to', 'cc')
      ) x
     where x.addr like '%@%'
  ),
  doms as (
    select distinct split_part(addr, '@', 2) as dom from addrs
     where split_part(addr, '@', 2) <> coalesce(v_own_domain, '')
       and split_part(addr, '@', 2) not in (
         'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com',
         'icloud.com', 'me.com', 'gmx.de', 'gmx.net', 'web.de', 't-online.de', 'mail.ru',
         'yandex.ru', 'aol.com', 'proton.me', 'protonmail.com')
  ),
  cust as (
    select c.id, 'contact'::text as why
      from finance.customer_contacts cc
      join finance.customers c on c.id = cc.customer_id
     where cc.tenant_id = v_tenant and lower(btrim(cc.email)) in (select addr from addrs)
    union
    select c.id, 'domain'
      from finance.customers c
     where c.tenant_id = v_tenant
       and exists (
         select 1 from doms d
          where lower(split_part(coalesce(c.email, ''), '@', 2)) = d.dom
             or lower(split_part(coalesce(c.invoice_email, ''), '@', 2)) = d.dom
             or lower(regexp_replace(coalesce(c.website, ''), '^(https?://)?(www\.)?([^/]+).*$', '\3')) = d.dom
             or exists (
               select 1 from finance.customer_contacts cc2
                where cc2.customer_id = c.id and lower(split_part(coalesce(cc2.email, ''), '@', 2)) = d.dom
             )
       )
  )
  select 'customer'::text, cust.id, min(cust.why) from cust group by cust.id
  union all
  select 'order', o.id,
         case when length(o.order_number) >= 4 and position(lower(o.order_number) in v_text) > 0
              then 'number' else 'customer_order_number' end
    from finance.orders o
   where o.tenant_id = v_tenant
     and ((length(o.order_number) >= 4 and position(lower(o.order_number) in v_text) > 0)
       or (length(coalesce(o.customer_order_number, '')) >= 5
           and position(lower(o.customer_order_number) in v_text) > 0))
  union all
  select 'offer', f.id, 'number'
    from finance.offers f
   where f.tenant_id = v_tenant and coalesce(f.is_current_revision, true)
     and length(f.offer_number) >= 4 and position(lower(f.offer_number) in v_text) > 0
  union all
  select 'invoice', i.id, 'number'
    from finance.invoices i
   where i.tenant_id = v_tenant
     and length(i.invoice_number) >= 4 and position(lower(i.invoice_number) in v_text) > 0;
end;
$$;

revoke all on function mail.suggest_link_targets(uuid) from public, anon;
grant execute on function mail.suggest_link_targets(uuid) to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
