-- S9-08: Permission granularity – read/write for projects, finance, hr
-- Add projects.read, projects.write; finance.read, finance.write; hr.read, hr.write
-- Wire role_permissions for Admin, HR, Finance, Employee

INSERT INTO public.permissions (key, description) VALUES
  ('projects.read', 'Read projects'),
  ('projects.write', 'Write projects'),
  ('finance.read', 'Read finance'),
  ('finance.write', 'Write finance'),
  ('hr.read', 'Read HR'),
  ('hr.write', 'Write HR')
ON CONFLICT (key) DO NOTHING;

-- Admin-type roles: all *.read, *.write, *.manage
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('projects.read','projects.write','finance.read','finance.write','hr.read','hr.write')
  AND r.name IN ('admin','IT/Admin','it_admin','gf','office')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- HR role: hr.read, hr.write, hr.manage (manage already assigned)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('hr.read','hr.write')
  AND r.name IN ('hr','HR')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Finance role: finance.read, finance.write, finance.manage (manage already assigned)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('finance.read','finance.write')
  AND r.name IN ('finance','Finance')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Projects: office and project-type roles get projects.read, projects.write
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('projects.read','projects.write')
  AND r.name IN ('office','project_lead','site_manager','gf')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- HR and Finance roles: projects.read for sidebar visibility (cross-module)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key = 'projects.read'
  AND r.name IN ('hr','HR','finance','Finance')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Employee: no manage; hr.read self-only handled by RLS, not permission
