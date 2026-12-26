-- Finance-Core: interne Notizen fuer Angebote/Rechnungen (Modal + KI-Task-Confirm)
begin;

alter table finance.offers
  add column if not exists notes_internal text;

alter table finance.invoices
  add column if not exists notes_internal text;

comment on column finance.offers.notes_internal is 'Interne Notizen (nicht auf PDF)';
comment on column finance.invoices.notes_internal is 'Interne Notizen (nicht auf PDF)';

commit;
