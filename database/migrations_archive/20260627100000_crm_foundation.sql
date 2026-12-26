-- =====================================================
-- CRM & Sales: Lead-Management, Pipeline, Opportunities
-- Schema: crm
-- =====================================================

CREATE SCHEMA IF NOT EXISTS crm;
GRANT USAGE ON SCHEMA crm TO authenticated;

-- ─────────────────────────────────────────────────────
-- CRM access helper (permissions + admin fallback)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_crm_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_permission('crm.read')
    OR public.has_permission('crm.write')
    OR public.has_permission('crm.manage')
    OR public.has_plus_admin();
$$;

GRANT EXECUTE ON FUNCTION public.has_crm_role() TO authenticated;

-- ─────────────────────────────────────────────────────
-- Pipeline stages (per tenant)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm.pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  stage_key text NOT NULL,
  label text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_won boolean NOT NULL DEFAULT false,
  is_lost boolean NOT NULL DEFAULT false,
  default_probability int NOT NULL DEFAULT 0
    CHECK (default_probability >= 0 AND default_probability <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, stage_key)
);

CREATE INDEX IF NOT EXISTS idx_crm_pipeline_stages_tenant_sort
  ON crm.pipeline_stages (tenant_id, sort_order);

-- ─────────────────────────────────────────────────────
-- Leads
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  company text NOT NULL CHECK (char_length(trim(company)) > 0),
  contact_name text,
  email text,
  phone text,
  industry text,
  location text,
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  source text NOT NULL DEFAULT 'website'
    CHECK (source IN (
      'phone', 'email', 'website', 'fair', 'referral', 'linkedin', 'existing_customer'
    )),
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high')),
  stage_id uuid NOT NULL REFERENCES crm.pipeline_stages(id) ON DELETE RESTRICT,
  score int NOT NULL DEFAULT 0,
  score_band text NOT NULL DEFAULT 'cold'
    CHECK (score_band IN ('cold', 'interesting', 'hot', 'high_close')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'won', 'lost')),
  customer_id uuid REFERENCES finance.customers(id) ON DELETE SET NULL,
  notes text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_leads_tenant_stage
  ON crm.leads (tenant_id, stage_id);
CREATE INDEX IF NOT EXISTS idx_crm_leads_tenant_status
  ON crm.leads (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_leads_tenant_owner
  ON crm.leads (tenant_id, owner_user_id);
CREATE INDEX IF NOT EXISTS idx_crm_leads_tenant_score
  ON crm.leads (tenant_id, score DESC);

-- ─────────────────────────────────────────────────────
-- Lead activities (timeline)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm.lead_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES crm.leads(id) ON DELETE CASCADE,
  activity_type text NOT NULL
    CHECK (activity_type IN (
      'call', 'email', 'meeting', 'video', 'note', 'file', 'reminder', 'followup'
    )),
  title text,
  body text,
  due_at timestamptz,
  done_at timestamptz,
  file_path text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_lead_activities_lead
  ON crm.lead_activities (tenant_id, lead_id, created_at DESC);

-- ─────────────────────────────────────────────────────
-- Lead score events (audit + aggregation)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm.lead_score_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES crm.leads(id) ON DELETE CASCADE,
  action_key text NOT NULL,
  points int NOT NULL,
  note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_lead_score_events_lead
  ON crm.lead_score_events (tenant_id, lead_id, created_at DESC);

-- ─────────────────────────────────────────────────────
-- Opportunities
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES crm.leads(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES finance.customers(id) ON DELETE SET NULL,
  stage_id uuid NOT NULL REFERENCES crm.pipeline_stages(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  value_minor bigint NOT NULL DEFAULT 0,
  probability int NOT NULL DEFAULT 0
    CHECK (probability >= 0 AND probability <= 100),
  expected_close date,
  project_lead_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  risk_notes text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'won', 'lost')),
  offer_id uuid REFERENCES finance.offers(id) ON DELETE SET NULL,
  order_id uuid REFERENCES finance.orders(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_opportunities_tenant_stage
  ON crm.opportunities (tenant_id, stage_id);
CREATE INDEX IF NOT EXISTS idx_crm_opportunities_tenant_status
  ON crm.opportunities (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_opportunities_lead
  ON crm.opportunities (tenant_id, lead_id);

-- ─────────────────────────────────────────────────────
-- Opportunity competitors
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS crm.opportunity_competitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES crm.opportunities(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_opportunity_competitors_opp
  ON crm.opportunity_competitors (tenant_id, opportunity_id);

-- ─────────────────────────────────────────────────────
-- updated_at triggers
-- ─────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS set_updated_at_crm_pipeline_stages ON crm.pipeline_stages;
CREATE TRIGGER set_updated_at_crm_pipeline_stages
  BEFORE UPDATE ON crm.pipeline_stages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_crm_leads ON crm.leads;
CREATE TRIGGER set_updated_at_crm_leads
  BEFORE UPDATE ON crm.leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_crm_lead_activities ON crm.lead_activities;
CREATE TRIGGER set_updated_at_crm_lead_activities
  BEFORE UPDATE ON crm.lead_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_crm_opportunities ON crm.opportunities;
CREATE TRIGGER set_updated_at_crm_opportunities
  BEFORE UPDATE ON crm.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- Lead score recalculation
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION crm.recalculate_lead_score(p_lead_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = crm, public
AS $$
DECLARE
  v_total int;
  v_band text;
BEGIN
  SELECT COALESCE(SUM(points), 0)
    INTO v_total
  FROM crm.lead_score_events
  WHERE lead_id = p_lead_id;

  IF v_total <= 30 THEN
    v_band := 'cold';
  ELSIF v_total <= 60 THEN
    v_band := 'interesting';
  ELSIF v_total <= 80 THEN
    v_band := 'hot';
  ELSE
    v_band := 'high_close';
  END IF;

  UPDATE crm.leads
  SET score = v_total,
      score_band = v_band,
      updated_at = now()
  WHERE id = p_lead_id;
END;
$$;

CREATE OR REPLACE FUNCTION crm.trg_lead_score_events_recalc()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = crm, public
AS $$
BEGIN
  PERFORM crm.recalculate_lead_score(COALESCE(NEW.lead_id, OLD.lead_id));
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS lead_score_events_recalc ON crm.lead_score_events;
CREATE TRIGGER lead_score_events_recalc
  AFTER INSERT OR UPDATE OR DELETE ON crm.lead_score_events
  FOR EACH ROW EXECUTE FUNCTION crm.trg_lead_score_events_recalc();

-- ─────────────────────────────────────────────────────
-- Seed default pipeline stages per tenant
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION crm.seed_pipeline_stages_for_tenant(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = crm, public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM crm.pipeline_stages WHERE tenant_id = p_tenant_id LIMIT 1) THEN
    RETURN;
  END IF;

  INSERT INTO crm.pipeline_stages
    (tenant_id, stage_key, label, sort_order, is_won, is_lost, default_probability)
  VALUES
    (p_tenant_id, 'lead', 'Lead', 10, false, false, 5),
    (p_tenant_id, 'qualification', 'Qualifizierung', 20, false, false, 10),
    (p_tenant_id, 'first_meeting', 'Erstgespräch', 30, false, false, 20),
    (p_tenant_id, 'technical_alignment', 'Technische Abstimmung', 40, false, false, 30),
    (p_tenant_id, 'calculation', 'Kalkulation', 50, false, false, 40),
    (p_tenant_id, 'offer', 'Angebot', 60, false, false, 50),
    (p_tenant_id, 'follow_up', 'Nachfassen', 70, false, false, 55),
    (p_tenant_id, 'negotiation', 'Verhandlung', 80, false, false, 70),
    (p_tenant_id, 'won', 'Auftrag gewonnen', 90, true, false, 100),
    (p_tenant_id, 'lost', 'Verloren', 100, false, true, 0);
END;
$$;

INSERT INTO crm.pipeline_stages
  (tenant_id, stage_key, label, sort_order, is_won, is_lost, default_probability)
SELECT
  t.id,
  s.stage_key,
  s.label,
  s.sort_order,
  s.is_won,
  s.is_lost,
  s.default_probability
FROM public.tenants t
CROSS JOIN (
  VALUES
    ('lead', 'Lead', 10, false, false, 5),
    ('qualification', 'Qualifizierung', 20, false, false, 10),
    ('first_meeting', 'Erstgespräch', 30, false, false, 20),
    ('technical_alignment', 'Technische Abstimmung', 40, false, false, 30),
    ('calculation', 'Kalkulation', 50, false, false, 40),
    ('offer', 'Angebot', 60, false, false, 50),
    ('follow_up', 'Nachfassen', 70, false, false, 55),
    ('negotiation', 'Verhandlung', 80, false, false, 70),
    ('won', 'Auftrag gewonnen', 90, true, false, 100),
    ('lost', 'Verloren', 100, false, true, 0)
) AS s(stage_key, label, sort_order, is_won, is_lost, default_probability)
WHERE NOT EXISTS (
  SELECT 1 FROM crm.pipeline_stages ps WHERE ps.tenant_id = t.id
);

-- ─────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────
ALTER TABLE crm.pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.lead_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.lead_score_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.opportunity_competitors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS crm_pipeline_stages_select ON crm.pipeline_stages;
CREATE POLICY crm_pipeline_stages_select ON crm.pipeline_stages
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_pipeline_stages_write ON crm.pipeline_stages;
CREATE POLICY crm_pipeline_stages_write ON crm.pipeline_stages
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_leads_select ON crm.leads;
CREATE POLICY crm_leads_select ON crm.leads
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_leads_write ON crm.leads;
CREATE POLICY crm_leads_write ON crm.leads
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_lead_activities_select ON crm.lead_activities;
CREATE POLICY crm_lead_activities_select ON crm.lead_activities
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_lead_activities_write ON crm.lead_activities;
CREATE POLICY crm_lead_activities_write ON crm.lead_activities
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_lead_score_events_select ON crm.lead_score_events;
CREATE POLICY crm_lead_score_events_select ON crm.lead_score_events
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_lead_score_events_write ON crm.lead_score_events;
CREATE POLICY crm_lead_score_events_write ON crm.lead_score_events
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_opportunities_select ON crm.opportunities;
CREATE POLICY crm_opportunities_select ON crm.opportunities
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_opportunities_write ON crm.opportunities;
CREATE POLICY crm_opportunities_write ON crm.opportunities
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_opportunity_competitors_select ON crm.opportunity_competitors;
CREATE POLICY crm_opportunity_competitors_select ON crm.opportunity_competitors
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role());

DROP POLICY IF EXISTS crm_opportunity_competitors_write ON crm.opportunity_competitors;
CREATE POLICY crm_opportunity_competitors_write ON crm.opportunity_competitors
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_crm_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_crm_role());

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA crm TO authenticated;
GRANT EXECUTE ON FUNCTION crm.seed_pipeline_stages_for_tenant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION crm.recalculate_lead_score(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.crm_seed_pipeline_stages_for_tenant(p_tenant_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = crm, public
AS $$
  SELECT crm.seed_pipeline_stages_for_tenant(p_tenant_id);
$$;

GRANT EXECUTE ON FUNCTION public.crm_seed_pipeline_stages_for_tenant(uuid) TO authenticated;
