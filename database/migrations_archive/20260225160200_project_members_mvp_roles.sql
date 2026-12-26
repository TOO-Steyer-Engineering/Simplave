-- MVP Projects: member_role um Admin|Office erweitern (JSON: member_role enum Admin|Office für MVP)
-- Bestehende Werte (worker, project_lead, site_manager, tpl, pl, bl) bleiben für Rückwärtskompatibilität

ALTER TABLE public.project_members
  DROP CONSTRAINT IF EXISTS project_members_member_role_check;

ALTER TABLE public.project_members
  ADD CONSTRAINT project_members_member_role_check
  CHECK (member_role IN ('worker','project_lead','site_manager','tpl','pl','bl','Admin','Office'));
