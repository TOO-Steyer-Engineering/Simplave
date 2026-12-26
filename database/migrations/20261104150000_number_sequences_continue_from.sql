-- Nummernkreise: nach einer von Hand vergebenen Nummer fortlaufend weiterzählen (November 2026)
-- File: 20261104150000_number_sequences_continue_from.sql
--
-- Beim Umstieg von einem anderen System vergibt man die erste Nummer selbst (z. B. Conf-261104-11
-- im alten Schema). Passt sie nicht zum Format des Nummernkreises, merkt sich continue_from die
-- Nummer; die nächste wird daraus abgeleitet (letzte Zifferngruppe + 1, gleiche Breite).
-- Passt sie zum Format, setzt die App stattdessen next_value.
--
-- Idempotent.

alter table core.number_sequences add column if not exists continue_from text;

comment on column core.number_sequences.continue_from is
  'Zuletzt von Hand vergebene Nummer in fremdem Schema; die nächste Nummer = letzte Zifferngruppe + 1.';
