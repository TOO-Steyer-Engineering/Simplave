-- Entfernt den Legacy-Default 'open' auf tenant_tasks.status.
-- Neuanlagen müssen den Status explizit setzen (App: erster aktiver Katalog-Eintrag).

begin;

alter table public.tenant_tasks alter column status drop default;

commit;
