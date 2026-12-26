-- Inventory permissions for role-based access

INSERT INTO public.permissions (key, description) VALUES
  ('inventory.read', 'Read inventory & warehouse'),
  ('inventory.write', 'Write inventory & warehouse'),
  ('inventory.manage', 'Manage inventory & warehouse')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('inventory.read', 'inventory.write', 'inventory.manage')
  AND r.name IN ('admin', 'IT/Admin', 'it_admin', 'gf', 'office')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
