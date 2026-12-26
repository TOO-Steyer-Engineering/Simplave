-- Kasachstan: Rechtsformen für Onboarding / Rechtsträger (z. B. TOO)

INSERT INTO core.legal_form_catalog (country_code, code, label_i18n, sort_order) VALUES
  ('KZ', 'TOO', '{"de":"TOO (Gesellschaft mit beschränkter Haftung)","en":"LLP (TOO)","ru":"ТОО (Товарищество с ограниченной ответственностью)","kk":"ЖШС (TOO)","es":"TOO","fr":"TOO","it":"TOO","nl":"TOO","pl":"TOO"}'::jsonb, 10),
  ('KZ', 'AO', '{"de":"AO (Aktiengesellschaft)","en":"JSC (AO)","ru":"АО (Акционерное общество)","kk":"АҚ (AO)","es":"AO","fr":"AO","it":"AO","nl":"AO","pl":"AO"}'::jsonb, 20),
  ('KZ', 'IP', '{"de":"IE (Einzelunternehmen)","en":"Sole proprietorship (IP)","ru":"ИП (Индивидуальный предприниматель)","kk":"ЖК (IP)","es":"IP","fr":"IP","it":"IP","nl":"IP","pl":"IP"}'::jsonb, 30)
ON CONFLICT (country_code, code) DO NOTHING;
