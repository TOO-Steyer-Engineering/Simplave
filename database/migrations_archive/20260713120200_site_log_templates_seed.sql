-- Vordefinierte Branchen-Templates für Bautagebuch (global, tenant_id NULL)

INSERT INTO public.site_log_templates (id, tenant_id, industry, name, description, is_system)
VALUES
  ('a1000001-0001-4001-8001-000000000001', NULL, 'electrical', 'Elektro – Standard', 'Typische Elektro-Phasen für Neubau und Sanierung', true),
  ('a1000001-0001-4001-8001-000000000002', NULL, 'plumbing', 'Sanitär/Heizung – Standard', 'Rohinstallation bis Abnahme', true),
  ('a1000001-0001-4001-8001-000000000003', NULL, 'structural', 'Rohbau – Standard', 'Fundament bis Rohbauabnahme', true),
  ('a1000001-0001-4001-8001-000000000004', NULL, 'drywall', 'Trockenbau – Standard', 'Ständerwerk bis Spachteln', true),
  ('a1000001-0001-4001-8001-000000000005', NULL, 'painting', 'Maler – Standard', 'Grundierung bis Endanstrich', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_log_template_phases (template_id, trade, phase_name, sort_order) VALUES
  ('a1000001-0001-4001-8001-000000000001', 'Elektro', 'Leerrohre verlegt', 10),
  ('a1000001-0001-4001-8001-000000000001', 'Elektro', 'Kabel gezogen', 20),
  ('a1000001-0001-4001-8001-000000000001', 'Elektro', 'Dosen gesetzt', 30),
  ('a1000001-0001-4001-8001-000000000001', 'Elektro', 'Steckdosen/Schalter montiert', 40),
  ('a1000001-0001-4001-8001-000000000001', 'Elektro', 'Verteiler verdrahtet', 50),
  ('a1000001-0001-4001-8001-000000000001', 'Elektro', 'Messung/Abnahme', 60),
  ('a1000001-0001-4001-8001-000000000002', 'Sanitär', 'Rohrleitungen verlegt', 10),
  ('a1000001-0001-4001-8001-000000000002', 'Sanitär', 'Abwasser angeschlossen', 20),
  ('a1000001-0001-4001-8001-000000000002', 'Sanitär', 'Heizungsrohre verlegt', 30),
  ('a1000001-0001-4001-8001-000000000002', 'Sanitär', 'Armaturen montiert', 40),
  ('a1000001-0001-4001-8001-000000000002', 'Sanitär', 'Dichtheitsprüfung', 50),
  ('a1000001-0001-4001-8001-000000000003', 'Rohbau', 'Baugrube / Fundament', 10),
  ('a1000001-0001-4001-8001-000000000003', 'Rohbau', 'Mauerwerk / Betonarbeiten', 20),
  ('a1000001-0001-4001-8001-000000000003', 'Rohbau', 'Decke / Geschossdecke', 30),
  ('a1000001-0001-4001-8001-000000000003', 'Rohbau', 'Dachstuhl / Abdichtung', 40),
  ('a1000001-0001-4001-8001-000000000003', 'Rohbau', 'Rohbauabnahme', 50),
  ('a1000001-0001-4001-8001-000000000004', 'Trockenbau', 'Ständerwerk', 10),
  ('a1000001-0001-4001-8001-000000000004', 'Trockenbau', 'Dämmung', 20),
  ('a1000001-0001-4001-8001-000000000004', 'Trockenbau', 'Beplankung', 30),
  ('a1000001-0001-4001-8001-000000000004', 'Trockenbau', 'Spachteln', 40),
  ('a1000001-0001-4001-8001-000000000005', 'Maler', 'Grundierung', 10),
  ('a1000001-0001-4001-8001-000000000005', 'Maler', 'Spachtelarbeiten', 20),
  ('a1000001-0001-4001-8001-000000000005', 'Maler', 'Anstrich 1. Schicht', 30),
  ('a1000001-0001-4001-8001-000000000005', 'Maler', 'Anstrich 2. Schicht', 40),
  ('a1000001-0001-4001-8001-000000000005', 'Maler', 'Endkontrolle', 50)
ON CONFLICT DO NOTHING;
