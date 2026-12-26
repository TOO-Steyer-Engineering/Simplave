-- Teil-Auftragsbestätigungen: Ein Angebot wird in mehreren Kundenbestellungen beauftragt
-- (z. B. je Bestellung unter einer Freigabegrenze). Jede Bestellung wird eine eigene
-- Auftragsbestätigung mit der Bestellnummer des Kunden; jede Position merkt sich, aus welcher
-- Angebotsposition sie stammt, damit das Angebot zeigt, was schon bestätigt ist.

alter table finance.orders
  add column if not exists customer_order_number text,
  add column if not exists customer_order_date date;

alter table finance.order_items
  add column if not exists offer_item_id uuid references finance.offer_items(id) on delete set null;

create index if not exists order_items_offer_item_id_idx on finance.order_items (offer_item_id);
create index if not exists orders_offer_id_idx on finance.orders (offer_id);

-- Bestehende Auftragsbestätigungen, die aus einem Angebot kopiert wurden (gleiche Position und
-- Bezeichnung), nachträglich verknüpfen, damit sie als bestätigt zählen.
update finance.order_items oi
   set offer_item_id = ofi.id
  from finance.orders o
  join finance.offer_items ofi on ofi.offer_id = o.offer_id
 where oi.order_id = o.id
   and oi.offer_item_id is null
   and o.offer_id is not null
   and oi.position = ofi.position
   and oi.title is not distinct from ofi.title;
