-- Automatische Sicherung: Einstellungen, Läufe und deren Bestandteile.
-- Bewusst OHNE tenant_id: ein pg_dump umfasst technisch immer alle Mandanten,
-- die Sicherung ist eine Sache der Installation.

CREATE TABLE IF NOT EXISTS public.backup_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly')),
  time_of_day time NOT NULL DEFAULT '03:00',
  weekday smallint CHECK (weekday IS NULL OR (weekday >= 0 AND weekday <= 6)),
  target_kind text NOT NULL DEFAULT 'local' CHECK (target_kind IN ('local')),
  target_path text,
  keep_count integer NOT NULL DEFAULT 7 CHECK (keep_count >= 0),
  keep_days integer NOT NULL DEFAULT 30 CHECK (keep_days >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.backup_settings (id) VALUES (true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.backup_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger text NOT NULL CHECK (trigger IN ('manual', 'scheduled')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  target_kind text NOT NULL DEFAULT 'local',
  file_ref text,
  bytes bigint,
  sha256 text,
  error_message text,
  requested_by_user_id uuid
);

CREATE INDEX IF NOT EXISTS backup_jobs_started_at_idx
  ON public.backup_jobs (started_at DESC);

CREATE TABLE IF NOT EXISTS public.backup_job_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_job_id uuid NOT NULL REFERENCES public.backup_jobs (id) ON DELETE CASCADE,
  component text NOT NULL CHECK (component IN ('database', 'files', 'config')),
  path text,
  sha256 text,
  bytes bigint,
  status text NOT NULL CHECK (status IN ('done', 'skipped', 'error')),
  error_message text,
  UNIQUE (backup_job_id, component)
);

ALTER TABLE public.backup_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_job_items ENABLE ROW LEVEL SECURITY;

-- Sicherung ist Administrationssache. has_plus_admin() prüft die Permission
-- plus.manage mit Rollen-Fallback; die Umbenennung gehört zum Plus-Rückbau.
DROP POLICY IF EXISTS backup_settings_admin ON public.backup_settings;
CREATE POLICY backup_settings_admin ON public.backup_settings
  FOR ALL USING (public.has_plus_admin()) WITH CHECK (public.has_plus_admin());

DROP POLICY IF EXISTS backup_jobs_admin ON public.backup_jobs;
CREATE POLICY backup_jobs_admin ON public.backup_jobs
  FOR ALL USING (public.has_plus_admin()) WITH CHECK (public.has_plus_admin());

DROP POLICY IF EXISTS backup_job_items_admin ON public.backup_job_items;
CREATE POLICY backup_job_items_admin ON public.backup_job_items
  FOR ALL USING (public.has_plus_admin()) WITH CHECK (public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.backup_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.backup_jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.backup_job_items TO authenticated;

-- Einzelinstanz-Sperre als Pacht mit Ablaufzeit.
-- Bewusst KEIN pg_advisory_lock: Die Anwendung spricht die Datenbank über
-- PostgREST an, jeder RPC-Aufruf landet auf einer anderen gepoolten Verbindung.
-- Ein sitzungsgebundener Lock ließe sich dort nie zuverlässig wieder freigeben.
CREATE TABLE IF NOT EXISTS public.backup_lock (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  locked_until timestamptz,
  owner text
);

INSERT INTO public.backup_lock (id) VALUES (true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.backup_lock ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS backup_lock_admin ON public.backup_lock;
CREATE POLICY backup_lock_admin ON public.backup_lock
  FOR ALL USING (public.has_plus_admin()) WITH CHECK (public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.backup_lock TO authenticated;

-- Alte parameterlose Funktionen entfernen, wenn sie existieren.
DROP FUNCTION IF EXISTS public.backup_try_lock();
DROP FUNCTION IF EXISTS public.backup_unlock();

-- Übernimmt die Sperre, wenn sie frei oder abgelaufen ist. Gibt true zurück,
-- wenn der Aufrufer sie jetzt hält.
CREATE OR REPLACE FUNCTION public.backup_try_lock(
  p_owner text,
  p_ttl_minutes integer DEFAULT 120
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acquired boolean;
BEGIN
  UPDATE public.backup_lock
     SET locked_until = now() + make_interval(mins => LEAST(GREATEST(p_ttl_minutes, 1), 240)),
         owner = p_owner
   WHERE id
     AND (locked_until IS NULL OR locked_until < now())
  RETURNING true INTO v_acquired;

  RETURN COALESCE(v_acquired, false);
END;
$$;

-- Gibt die Sperre frei, aber nur für den Halter selbst.
CREATE OR REPLACE FUNCTION public.backup_unlock(p_owner text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_released boolean;
BEGIN
  UPDATE public.backup_lock
     SET locked_until = NULL, owner = NULL
   WHERE id AND owner = p_owner
  RETURNING true INTO v_released;

  RETURN COALESCE(v_released, false);
END;
$$;

-- Nur der Zeitgeber (Service Role) und Server Actions über den Dienstschlüssel
-- dürfen die Sperre anfragen bzw. freigeben. Beide Funktionen sind SECURITY
-- DEFINER und prüfen intern keine Berechtigung — ohne dieses REVOKE könnte
-- jeder angemeldete Benutzer über `authenticated` die Automatik stilllegen,
-- indem er die Pacht mit einer sehr langen Vorhaltezeit übernimmt.
REVOKE EXECUTE ON FUNCTION public.backup_try_lock(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.backup_unlock(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.backup_try_lock(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.backup_unlock(text) TO service_role;
