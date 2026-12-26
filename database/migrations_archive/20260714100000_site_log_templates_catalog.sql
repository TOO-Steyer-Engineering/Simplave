-- Erweiterte Branchen-Vorlagen für Bautagebuch (global, tenant_id NULL)

INSERT INTO public.site_log_templates (id, tenant_id, industry, name, description, is_system)
VALUES
  ('a1000001-0001-4001-8001-000000000010', NULL, 'general', 'Allgemein – Standard', 'Universelle Phasen für beliebige Gewerke und Projekte', true),
  ('a1000001-0001-4001-8001-000000000011', NULL, 'construction', 'Bau – Gesamtübersicht', 'Typischer Ablauf Neubau und Sanierung', true),
  ('a1000001-0001-4001-8001-000000000012', NULL, 'hvac', 'Heizung/Klima – Standard', 'HLK von Rohinstallation bis Inbetriebnahme', true),
  ('a1000001-0001-4001-8001-000000000013', NULL, 'mechanical', 'Maschinenbau – Standard', 'Vorfertigung bis Abnahme vor Ort', true),
  ('a1000001-0001-4001-8001-000000000014', NULL, 'plant_engineering', 'Anlagenbau – Standard', 'Engineering bis Produktionsfreigabe', true),
  ('a1000001-0001-4001-8001-000000000015', NULL, 'metalwork', 'Metallbau – Standard', 'Stahlbau, Schweißen, Oberflächenschutz', true),
  ('a1000001-0001-4001-8001-000000000016', NULL, 'facades', 'Fassade – Standard', 'Unterkonstruktion bis Dichtheitsprüfung', true),
  ('a1000001-0001-4001-8001-000000000017', NULL, 'roofing', 'Dach – Standard', 'Dachstuhl bis Eindeckung', true),
  ('a1000001-0001-4001-8001-000000000018', NULL, 'flooring', 'Bodenbelag – Standard', 'Untergrund bis Belag', true),
  ('a1000001-0001-4001-8001-000000000019', NULL, 'commissioning', 'Inbetriebnahme – Standard', 'Funktionstest bis Übergabe', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_log_template_phases (template_id, trade, phase_name, sort_order) VALUES
  ('a1000001-0001-4001-8001-000000000010', 'Allgemein', 'Baustelleneinrichtung', 10),
  ('a1000001-0001-4001-8001-000000000010', 'Allgemein', 'Material bereitgestellt', 20),
  ('a1000001-0001-4001-8001-000000000010', 'Allgemein', 'Arbeiten ausgeführt', 30),
  ('a1000001-0001-4001-8001-000000000010', 'Allgemein', 'Abnahme / Dokumentation', 40),
  ('a1000001-0001-4001-8001-000000000011', 'Bau', 'Baustelleneinrichtung', 10),
  ('a1000001-0001-4001-8001-000000000011', 'Bau', 'Rohbau', 20),
  ('a1000001-0001-4001-8001-000000000011', 'Bau', 'Ausbau', 30),
  ('a1000001-0001-4001-8001-000000000011', 'Bau', 'Technische Gewerke', 40),
  ('a1000001-0001-4001-8001-000000000011', 'Bau', 'Schlussabnahme', 50),
  ('a1000001-0001-4001-8001-000000000012', 'Heizung/Klima', 'Leitungsführung', 10),
  ('a1000001-0001-4001-8001-000000000012', 'Heizung/Klima', 'Geräte montiert', 20),
  ('a1000001-0001-4001-8001-000000000012', 'Heizung/Klima', 'Inbetriebnahme', 30),
  ('a1000001-0001-4001-8001-000000000013', 'Maschinenbau', 'Vorfertigung', 10),
  ('a1000001-0001-4001-8001-000000000013', 'Maschinenbau', 'Montage vor Ort', 20),
  ('a1000001-0001-4001-8001-000000000013', 'Maschinenbau', 'Justage / Prüfung', 30),
  ('a1000001-0001-4001-8001-000000000013', 'Maschinenbau', 'Abnahme', 40),
  ('a1000001-0001-4001-8001-000000000014', 'Anlagenbau', 'Engineering / Freigabe', 10),
  ('a1000001-0001-4001-8001-000000000014', 'Anlagenbau', 'Fertigung', 20),
  ('a1000001-0001-4001-8001-000000000014', 'Anlagenbau', 'Montage', 30),
  ('a1000001-0001-4001-8001-000000000014', 'Anlagenbau', 'Inbetriebnahme', 40),
  ('a1000001-0001-4001-8001-000000000014', 'Anlagenbau', 'Produktionsfreigabe', 50),
  ('a1000001-0001-4001-8001-000000000015', 'Metallbau', 'Stahlbau / Schlosser', 10),
  ('a1000001-0001-4001-8001-000000000015', 'Metallbau', 'Schweißarbeiten', 20),
  ('a1000001-0001-4001-8001-000000000015', 'Metallbau', 'Oberflächenschutz', 30),
  ('a1000001-0001-4001-8001-000000000016', 'Fassade', 'Unterkonstruktion', 10),
  ('a1000001-0001-4001-8001-000000000016', 'Fassade', 'Beplankung / Verglasung', 20),
  ('a1000001-0001-4001-8001-000000000016', 'Fassade', 'Dichtheitsprüfung', 30),
  ('a1000001-0001-4001-8001-000000000017', 'Dach', 'Dachstuhl / Unterkonstruktion', 10),
  ('a1000001-0001-4001-8001-000000000017', 'Dach', 'Abdichtung / Eindeckung', 20),
  ('a1000001-0001-4001-8001-000000000017', 'Dach', 'Dachdurchdringungen', 30),
  ('a1000001-0001-4001-8001-000000000018', 'Boden', 'Untergrund vorbereitet', 10),
  ('a1000001-0001-4001-8001-000000000018', 'Boden', 'Estrich / Unterbau', 20),
  ('a1000001-0001-4001-8001-000000000018', 'Boden', 'Belag verlegt', 30),
  ('a1000001-0001-4001-8001-000000000019', 'IBN', 'Funktionstest', 10),
  ('a1000001-0001-4001-8001-000000000019', 'IBN', 'Dokumentation', 20),
  ('a1000001-0001-4001-8001-000000000019', 'IBN', 'Übergabe an Betrieb', 30)
ON CONFLICT DO NOTHING;
