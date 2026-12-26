-- =====================================================
-- LEGAL P2.0: Runtime Acceptance Enforcement, Health-Readmodels, Activation-Audit
-- Module: legal_p20_runtime_activation_tenant_rollout_operations
-- Spec: easy_erp_p2_0_legal_runtime_activation_tenant_rollout_operations_cursor_spec.json
-- =====================================================

-- tenant_legal_runtime_status_v – Aktiver Legal Runtime Status je Tenant
-- Aggregiert aktive/scheduled Assignments pro Tenant und Jurisdiction
CREATE OR REPLACE VIEW legal.tenant_legal_runtime_status_v AS
SELECT
  a.id,
  a.tenant_id,
  a.jurisdiction_code,
  a.release_status,
  a.activation_mode,
  a.effective_from,
  a.effective_to,
  a.release_snapshot_id,
  a.previous_assignment_id,
  a.rollback_allowed
FROM legal.tenant_legal_runtime_assignments a
WHERE a.release_status IN ('active', 'scheduled')
  AND (
    (a.release_status = 'active' AND (a.effective_from IS NULL OR a.effective_from <= now()) AND (a.effective_to IS NULL OR a.effective_to > now()))
    OR (a.release_status = 'scheduled' AND a.effective_from IS NOT NULL AND a.effective_from > now())
  );

GRANT SELECT ON legal.tenant_legal_runtime_status_v TO authenticated, service_role;

-- tenant_legal_acceptance_backlog_v – Backlog offener Runtime-Acceptances
-- Vereinfachte Readmodel-Basis; detaillierte Berechnung erfolgt in Resolvern
CREATE OR REPLACE VIEW legal.tenant_legal_acceptance_backlog_v AS
SELECT
  r.tenant_id,
  r.jurisdiction_code,
  r.document_kind,
  r.enforcement_mode,
  r.active_version_id,
  r.active_from,
  r.grace_period_until
FROM legal.tenant_legal_acceptance_runtime r
WHERE r.active_version_id IS NOT NULL;

GRANT SELECT ON legal.tenant_legal_acceptance_backlog_v TO authenticated, service_role;

-- legal_runtime_health_dashboard_v – Monitoring: Health-Checks aggregiert
-- Basis-View; Health-Checks werden serverseitig in Resolvern aggregiert
CREATE OR REPLACE VIEW legal.legal_runtime_health_dashboard_v AS
SELECT
  a.tenant_id,
  a.jurisdiction_code,
  a.release_status,
  a.effective_from,
  a.effective_to,
  CASE
    WHEN a.release_status = 'active' AND a.effective_to IS NOT NULL AND a.effective_to < now() THEN true
    ELSE false
  END AS is_stale
FROM legal.tenant_legal_runtime_assignments a
WHERE a.release_status IN ('active', 'scheduled');

GRANT SELECT ON legal.legal_runtime_health_dashboard_v TO authenticated, service_role;
