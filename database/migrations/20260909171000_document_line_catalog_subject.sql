-- Betreff-Katalog: kind um 'subject' erweitern (falls die Tabelle schon ohne subject existiert).

alter table finance.document_line_catalogs
  drop constraint if exists document_line_catalogs_kind_check;

alter table finance.document_line_catalogs
  add constraint document_line_catalogs_kind_check
  check (kind in ('unit', 'description', 'subject'));
