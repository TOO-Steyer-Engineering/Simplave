-- Add missing seed-compatible columns
ALTER TABLE IF EXISTS public.projects
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS end_date date;
