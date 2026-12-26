-- =====================================================
-- MAIL: Permissions
-- Keys nach finance.*-Konvention; Rollen-Zuordnung wie
-- 20260628120100_inventory_permissions.sql.
-- (Rolle mail_service + Schema-Grants: siehe 20260707100000.)
-- =====================================================

INSERT INTO public.permissions (key, description) VALUES
  ('mail.read', 'Read mail module (messages, threads, folders)'),
  ('mail.write', 'Write mail (compose, send, link, flag, move)'),
  ('mail.manage', 'Manage mail accounts, rules & settings'),
  ('calendar.read', 'Read synced calendars & events'),
  ('calendar.write', 'Create/update calendar events & invitations'),
  ('contacts.read', 'Read synced contacts'),
  ('contacts.write', 'Write synced contacts & CRM matching')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('mail.read', 'mail.write', 'mail.manage',
                'calendar.read', 'calendar.write',
                'contacts.read', 'contacts.write')
  AND r.name IN ('admin', 'IT/Admin', 'it_admin', 'gf', 'office')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
