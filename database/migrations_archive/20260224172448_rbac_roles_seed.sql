-- P4-01: RBAC roles seed - it_admin and support_agent_internal as system roles
-- Spec: p4_rbac_role_normalization_plus_admin_support_roles_ops_hardening
-- DO NOT insert owner role (deprecated per spec)

INSERT INTO public.roles (tenant_id, name, is_system)
SELECT t.id, 'it_admin', true
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.roles r
  WHERE r.tenant_id = t.id AND r.name = 'it_admin'
);

INSERT INTO public.roles (tenant_id, name, is_system)
SELECT t.id, 'support_agent_internal', true
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.roles r
  WHERE r.tenant_id = t.id AND r.name = 'support_agent_internal'
);
