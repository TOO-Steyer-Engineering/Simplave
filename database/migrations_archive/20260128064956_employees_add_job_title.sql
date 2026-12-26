-- Employees: add job_title (Berufsbezeichnung)

alter table if exists public.employees
  add column if not exists job_title text;
