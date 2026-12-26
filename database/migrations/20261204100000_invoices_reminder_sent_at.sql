-- Zahlungserinnerung per Mail: Vermerk an der Rechnung (Dezember 2026)
-- File: 20261204100000_invoices_reminder_sent_at.sql
--
-- Die Zahlungserinnerung kann als reine Mail rausgehen (ohne eigenen Mahnbeleg). Die Rechnung
-- merkt sich den Zeitpunkt; „Mahnung erstellen“ schlägt danach Stufe 1 vor. Die Spalte gehört
-- nicht zu den gedruckten Kopfdaten, der Trigger trg_invoice_header_frozen lässt sie zu.
--
-- Idempotent.

alter table finance.invoices add column if not exists reminder_sent_at timestamptz;

notify pgrst, 'reload schema';
