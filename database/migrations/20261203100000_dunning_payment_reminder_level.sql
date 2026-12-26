-- Zahlungserinnerung als Mahnstufe 0 (Dezember 2026)
-- File: 20261203100000_dunning_payment_reminder_level.sql
--
-- Vor der ersten Mahnung geht meist eine freundliche Zahlungserinnerung raus. Sie ist ein
-- Mahnbeleg der Stufe 0 (eigener Titel „Zahlungserinnerung“, sonst wie eine Mahnung).
--
-- Idempotent.

alter table finance.dunning_notices drop constraint if exists dunning_notices_dunning_level_check;
alter table finance.dunning_notices
  add constraint dunning_notices_dunning_level_check check (dunning_level >= 0 and dunning_level <= 3);
