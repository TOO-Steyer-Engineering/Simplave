-- =====================================================
-- Migration: Auto Status Update for Qualifications + Offboarding Template Seed
-- =====================================================

-- 1) Function to automatically update qualification status based on expiry dates
CREATE OR REPLACE FUNCTION public.update_qualification_statuses()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  updated_count integer := 0;
  tmp_count integer := 0;
  rec RECORD;
BEGIN
  -- Update VALID -> EXPIRING (within 90 days)
  UPDATE public.hr_plus_employee_qualifications
  SET status = 'EXPIRING',
      updated_at = now()
  WHERE status = 'VALID'
    AND expires_at IS NOT NULL
    AND expires_at <= CURRENT_DATE + INTERVAL '90 days'
    AND expires_at > CURRENT_DATE;
  GET DIAGNOSTICS updated_count = ROW_COUNT;

  -- Update VALID/EXPIRING -> EXPIRED (past expiry)
  UPDATE public.hr_plus_employee_qualifications
  SET status = 'EXPIRED',
      updated_at = now()
  WHERE status IN ('VALID', 'EXPIRING')
    AND expires_at IS NOT NULL
    AND expires_at < CURRENT_DATE;
  GET DIAGNOSTICS tmp_count = ROW_COUNT;
  updated_count := updated_count + tmp_count;

  RETURN updated_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_qualification_statuses() TO authenticated;

-- 2) Trigger: auto-update status on INSERT and UPDATE of expires_at
CREATE OR REPLACE FUNCTION public.trg_qualification_auto_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.expires_at IS NOT NULL THEN
    IF NEW.expires_at < CURRENT_DATE THEN
      NEW.status := 'EXPIRED';
    ELSIF NEW.expires_at <= CURRENT_DATE + INTERVAL '90 days' THEN
      NEW.status := 'EXPIRING';
    ELSE
      NEW.status := 'VALID';
    END IF;
  ELSIF NEW.expires_at IS NULL AND NEW.status IS NULL THEN
    NEW.status := 'VALID';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_qualification_status_auto ON public.hr_plus_employee_qualifications;
CREATE TRIGGER trg_qualification_status_auto
  BEFORE INSERT OR UPDATE OF expires_at
  ON public.hr_plus_employee_qualifications
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_qualification_auto_status();

-- 3) Add updated_at column if not exists
ALTER TABLE public.hr_plus_employee_qualifications
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- 4) Run initial status update for all existing qualifications
SELECT public.update_qualification_statuses();

-- =====================================================
-- 5) Seed default Offboarding template with equipment return items
-- =====================================================
CREATE OR REPLACE FUNCTION public.seed_default_offboarding_template()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_template_id uuid;
  existing_count integer;
BEGIN
  SELECT public.current_tenant_id() INTO v_tenant_id;
  IF v_tenant_id IS NULL THEN RETURN; END IF;

  -- Check if an offboarding template already exists
  SELECT count(*) INTO existing_count
  FROM public.hr_plus_checklist_templates
  WHERE tenant_id = v_tenant_id
    AND checklist_type = 'OFFBOARDING';

  IF existing_count > 0 THEN RETURN; END IF;

  -- Create the template
  INSERT INTO public.hr_plus_checklist_templates (tenant_id, name, description, checklist_type, is_default, is_active)
  VALUES (v_tenant_id, 'Standard Offboarding', 'Standardvorlage für Mitarbeiteraustritt inkl. Equipment-Rückgabe', 'OFFBOARDING', true, true)
  RETURNING id INTO v_template_id;

  -- Insert checklist items
  INSERT INTO public.hr_plus_checklist_template_items (tenant_id, template_id, title, description, category, default_assignee_role, due_days_offset, sort_order, is_required) VALUES
    -- HR Aufgaben
    (v_tenant_id, v_template_id, 'Kündigungsbestätigung / Aufhebungsvertrag', 'Schriftliche Bestätigung der Beendigung archivieren', 'HR', 'hr', -30, 1, true),
    (v_tenant_id, v_template_id, 'Zeugnis erstellen', 'Arbeitszeugnis vorbereiten und vom Vorgesetzten freigeben lassen', 'HR', 'hr', -14, 2, true),
    (v_tenant_id, v_template_id, 'Resturlaub berechnen / abgelten', 'Verbleibende Urlaubstage berechnen und Auszahlung/Freistellung klären', 'HR', 'hr', -21, 3, true),
    (v_tenant_id, v_template_id, 'Letzte Gehaltsabrechnung prüfen', 'Sonderzahlungen, Urlaubsabgeltung, anteiliges Gehalt prüfen', 'HR', 'hr', -7, 4, true),
    (v_tenant_id, v_template_id, 'Abmeldung Sozialversicherung', 'Abmeldung bei KV/SV veranlassen (ggf. über Steuerbüro)', 'HR', 'hr', 0, 5, true),
    (v_tenant_id, v_template_id, 'Mitarbeiter in HR-System deaktivieren', 'Beschäftigungsverhältnis beenden, Austrittsdatum setzen', 'HR', 'hr', 0, 6, true),

    -- Equipment-Rückgabe
    (v_tenant_id, v_template_id, 'Firmenlaptop zurückgegeben', 'Laptop mit Ladegerät und Zubehör in einwandfreiem Zustand zurück', 'Equipment', 'hr', -1, 10, true),
    (v_tenant_id, v_template_id, 'Firmenhandy zurückgegeben', 'Diensthandy inkl. SIM-Karte und Ladegerät zurückgeben', 'Equipment', 'hr', -1, 11, false),
    (v_tenant_id, v_template_id, 'Firmenwagen zurückgegeben', 'Fahrzeug mit allen Schlüsseln, Papieren und Tankkarte zurück', 'Equipment', 'hr', -1, 12, false),
    (v_tenant_id, v_template_id, 'Schlüssel / Zutrittskarten zurückgegeben', 'Alle Gebäudeschlüssel, Zutrittskarten und Parkausweise', 'Equipment', 'hr', -1, 13, true),
    (v_tenant_id, v_template_id, 'Werkzeug / Spezialausrüstung zurückgegeben', 'Sämtliches ausgegebenes Werkzeug und Schutzausrüstung', 'Equipment', 'hr', -1, 14, false),
    (v_tenant_id, v_template_id, 'Kreditkarte / Tankkarte zurückgegeben', 'Firmenkreditkarten und Tankkarten einziehen und sperren', 'Equipment', 'hr', -1, 15, false),
    (v_tenant_id, v_template_id, 'Dienstkleidung zurückgegeben', 'Firmenbekleidung, Namensschilder, Ausweise', 'Equipment', 'hr', -1, 16, false),

    -- IT Aufgaben
    (v_tenant_id, v_template_id, 'E-Mail-Konto deaktivieren', 'Postfach nach Übergangsfrist sperren, Weiterleitung einrichten', 'IT', 'admin', 0, 20, true),
    (v_tenant_id, v_template_id, 'Zugänge zu Systemen sperren', 'Alle Software-, VPN- und Systemzugänge deaktivieren', 'IT', 'admin', 0, 21, true),
    (v_tenant_id, v_template_id, 'Daten sichern / übertragen', 'Relevante Dateien an Nachfolger oder Vorgesetzten übergeben', 'IT', 'admin', -3, 22, true),

    -- Abteilung / Vorgesetzter
    (v_tenant_id, v_template_id, 'Wissenstransfer / Übergabe', 'Aufgaben, Projekte und Kontakte an Nachfolger übergeben', 'Abteilung', 'manager', -14, 30, true),
    (v_tenant_id, v_template_id, 'Austrittsgespräch führen', 'Exit-Interview mit HR oder Vorgesetztem durchführen', 'Abteilung', 'manager', -7, 31, false),
    (v_tenant_id, v_template_id, 'Team informieren', 'Kolleginnen und Kollegen über Austritt informieren', 'Abteilung', 'manager', -7, 32, false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_default_offboarding_template() TO authenticated;
