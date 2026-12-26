-- CRM permissions for role-based access

INSERT INTO public.permissions (key, description) VALUES
  ('crm.read', 'Read CRM & Sales'),
  ('crm.write', 'Write CRM & Sales'),
  ('crm.manage', 'Manage CRM & Sales')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('crm.read', 'crm.write', 'crm.manage')
  AND r.name IN ('admin', 'IT/Admin', 'it_admin', 'gf', 'office', 'finance', 'project_lead', 'site_manager')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('crm.read', 'crm.write')
  AND r.name IN ('sales', 'Sales', 'vertrieb', 'Vertrieb')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
