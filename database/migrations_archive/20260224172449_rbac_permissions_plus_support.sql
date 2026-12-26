-- P4-02: Add permissions plus.manage and support.internal and assign to roles
-- Spec: p4_rbac_role_normalization_plus_admin_support_roles_ops_hardening

INSERT INTO public.permissions (key, description) VALUES
  ('plus.manage', 'Plus/Add-ons verwalten (Kauf, Lizenzen, Seats, Invoices, Exports, Downgrade)'),
  ('support.internal', 'Interne Support-Aktionen (License Unbind)')
ON CONFLICT (key) DO NOTHING;

-- Assign plus.manage to admin, gf, it_admin
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key = 'plus.manage'
  AND r.name IN ('admin', 'gf', 'it_admin')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Assign support.internal to support_agent_internal
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key = 'support.internal'
  AND r.name = 'support_agent_internal'
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
