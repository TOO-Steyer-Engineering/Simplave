-- Notfallkontakt (emergency contact) für Mitarbeiter.
--
-- Fachlich ein 1:1-Datensatz pro Mitarbeiter und thematisch Teil des
-- bestehenden Profils (Kontakt & Privatadresse). Daher als zusätzliche
-- Spalten in public.hr_core_employee_profiles statt einer eigenen Tabelle.
-- Die bestehenden RLS-Policies der Profiltabelle gelten zeilenweise und
-- decken die neuen Spalten automatisch ab.

alter table public.hr_core_employee_profiles
  add column if not exists emergency_contact_name text null,
  add column if not exists emergency_contact_relationship text null,
  add column if not exists emergency_contact_phone text null;
