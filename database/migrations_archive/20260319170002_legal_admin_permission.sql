-- P2.2: legal.admin permission for Tenant Legal Runtime and Legal Admin access
-- Spec: p2_2_tenant_role_guarding_runtime_notifications_adoption_monitoring

INSERT INTO public.permissions (key, description) VALUES
  ('legal.admin', 'Legal Admin: Tenant Runtime Overview, Adoption Monitoring, Legal Admin-Bereich')
ON CONFLICT (key) DO NOTHING;

-- Assign legal.admin to admin, gf, it_admin (Tenant-Admins)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key = 'legal.admin'
  AND r.name IN ('admin', 'gf', 'it_admin')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
