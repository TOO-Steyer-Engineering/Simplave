-- Angebote (Inhaber, Oktober 2026): Positionen bekommen eine Detailbeschreibung (Langtext)
-- unter der Kurzbezeichnung. Gleiche Spalte in Bestellung und Rechnung, damit sie beim
-- Umwandeln erhalten bleibt.
alter table finance.offer_items add column if not exists details text;
alter table finance.order_items add column if not exists details text;
alter table finance.invoice_items add column if not exists details text;
