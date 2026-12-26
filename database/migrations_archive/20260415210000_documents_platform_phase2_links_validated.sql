-- Documents Platform — Foundations Phase 2 (spec: documents_foundations_phase2_v1)
-- Sekundärverknüpfungen + reporting-sichere validierte Fakten (kein OCR, kein externer Storage)

-- ─────────────────────────────────────────────────────
-- 1) Erweiterte primary_entity_type-Werte (repo: hr_core_legal_entities, core.sites)
-- ─────────────────────────────────────────────────────
ALTER TABLE core.documents DROP CONSTRAINT IF EXISTS documents_primary_entity_type_check;
ALTER TABLE core.documents
  ADD CONSTRAINT documents_primary_entity_type_check
  CHECK (primary_entity_type IN (
    'none', 'invoice', 'offer', 'order', 'project', 'employee', 'vendor', 'customer',
    'legal_entity', 'site'
  ));

-- ─────────────────────────────────────────────────────
-- 2) Sekundärverknüpfungen (kein Ersatz für Primärkontext)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.document_secondary_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES core.documents(id) ON DELETE CASCADE,
  referenced_entity_type text NOT NULL
    CHECK (referenced_entity_type IN (
      'invoice', 'offer', 'order', 'project', 'employee', 'vendor', 'customer',
      'legal_entity', 'site'
    )),
  referenced_entity_id uuid NOT NULL,
  link_role text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_document_secondary_link_target
  ON core.document_secondary_links(document_id, referenced_entity_type, referenced_entity_id);

CREATE INDEX IF NOT EXISTS idx_document_secondary_links_tenant_doc
  ON core.document_secondary_links(tenant_id, document_id);

ALTER TABLE core.document_secondary_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS document_secondary_links_select ON core.document_secondary_links;
CREATE POLICY document_secondary_links_select ON core.document_secondary_links
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.read')
  );

DROP POLICY IF EXISTS document_secondary_links_insert ON core.document_secondary_links;
CREATE POLICY document_secondary_links_insert ON core.document_secondary_links
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

DROP POLICY IF EXISTS document_secondary_links_delete ON core.document_secondary_links;
CREATE POLICY document_secondary_links_delete ON core.document_secondary_links
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

GRANT SELECT, INSERT, DELETE ON core.document_secondary_links TO authenticated;

COMMENT ON TABLE core.document_secondary_links IS 'Phase2: zusätzliche fachliche Verknüpfungen; keine Reporting-Fakten; keine KPI-Schreibung.';

-- ─────────────────────────────────────────────────────
-- 3) Validierte Fakten (manuell freigegeben, reporting-vorbereitet)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.document_validated_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES core.documents(id) ON DELETE CASCADE,
  field_key text NOT NULL CHECK (char_length(field_key) BETWEEN 1 AND 128),
  value_json jsonb NOT NULL,
  validated_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  validated_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_document_validated_fact_field UNIQUE (document_id, field_key)
);

CREATE INDEX IF NOT EXISTS idx_document_validated_facts_tenant_doc
  ON core.document_validated_facts(tenant_id, document_id);

ALTER TABLE core.document_validated_facts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS document_validated_facts_select ON core.document_validated_facts;
CREATE POLICY document_validated_facts_select ON core.document_validated_facts
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.read')
  );

DROP POLICY IF EXISTS document_validated_facts_insert ON core.document_validated_facts;
CREATE POLICY document_validated_facts_insert ON core.document_validated_facts
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

DROP POLICY IF EXISTS document_validated_facts_update ON core.document_validated_facts;
CREATE POLICY document_validated_facts_update ON core.document_validated_facts
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.document_validated_facts TO authenticated;

COMMENT ON TABLE core.document_validated_facts IS 'Phase2: manuell freigegebene Fakten; keine Auto-Befüllung aus Uploads; keine KPI-Anbindung in dieser Phase.';
