-- Auftragsbestätigung: Versanddatum (November 2026)
-- File: 20261104170000_orders_sent_at.sql
--
-- Die AB bleibt im Status „open“ (sie wird abgeschlossen, nicht versendet), zeigt aber nach dem
-- Versand „Versendet“ an. Dafür merkt sich sent_at den ersten Versand.
--
-- Idempotent.

alter table finance.orders add column if not exists sent_at timestamptz;

notify pgrst, 'reload schema';
