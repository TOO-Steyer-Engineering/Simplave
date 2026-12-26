-- Baustelle Schritt 4 (Inhaber, Oktober 2026): Tagesbericht als PDF.
-- Der Bericht entsteht aus Tagebuch, Fotos, Stempeluhr, Phasen und Aufgaben des Tages,
-- geht als PDF per Mail an die Bauleitung des Auftraggebers und kommt unterschrieben
-- (eingescannt) zurück. Mit dem Versand ist er festgeschrieben.

alter table public.project_site_reports
  add column if not exists report_no integer,
  add column if not exists weather text,
  add column if not exists work_hours text,
  add column if not exists crew jsonb not null default '[]'::jsonb,
  add column if not exists hidden_parts jsonb not null default '[]'::jsonb,
  add column if not exists excluded_photo_ids jsonb not null default '[]'::jsonb,
  add column if not exists sent_at timestamptz,
  add column if not exists sent_by uuid references public.profiles(id) on delete set null,
  add column if not exists sent_to jsonb not null default '[]'::jsonb,
  add column if not exists pdf_path text,
  add column if not exists signed_path text,
  add column if not exists signed_at timestamptz,
  add column if not exists signed_by uuid references public.profiles(id) on delete set null,
  add column if not exists created_at timestamptz not null default now();

-- Status: Entwurf, versendet, unterschrieben zurück (alt „final“ bleibt lesbar).
alter table public.project_site_reports drop constraint if exists project_site_reports_status_check;
alter table public.project_site_reports
  add constraint project_site_reports_status_check
  check (status = any (array['draft', 'final', 'sent', 'signed']));

-- Fortlaufende Nummer je Projekt, vergeben beim Versand.
create unique index if not exists project_site_reports_project_no_key
  on public.project_site_reports (project_id, report_no) where report_no is not null;

-- Festschreiben: Nach dem Versand ändert sich der Inhalt nicht mehr, nur die
-- unterschriebene Rückläufer-Fassung und der Status „signed“ kommen dazu.
create or replace function public.project_site_reports_lock()
returns trigger
language plpgsql
as $$
begin
  if old.sent_at is null then
    return new;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'site_report_locked';
  end if;
  if new.body is distinct from old.body
     or new.log_date is distinct from old.log_date
     or new.report_no is distinct from old.report_no
     or new.weather is distinct from old.weather
     or new.work_hours is distinct from old.work_hours
     or new.crew is distinct from old.crew
     or new.hidden_parts is distinct from old.hidden_parts
     or new.excluded_photo_ids is distinct from old.excluded_photo_ids
     or new.sent_at is distinct from old.sent_at
     or new.pdf_path is distinct from old.pdf_path
     or new.project_id is distinct from old.project_id
     or new.tenant_id is distinct from old.tenant_id then
    raise exception 'site_report_locked';
  end if;
  if new.status not in ('sent', 'signed') then
    raise exception 'site_report_locked';
  end if;
  return new;
end;
$$;

drop trigger if exists project_site_reports_lock on public.project_site_reports;
create trigger project_site_reports_lock
  before update or delete on public.project_site_reports
  for each row execute function public.project_site_reports_lock();

-- Standardtext für die Mail an die Bauleitung, je Firma.
alter table public.tenant_settings
  add column if not exists site_report_mail_subject text,
  add column if not exists site_report_mail_body text;
