-- Onboarding: erweiterter Währungs- und Sprachkatalog (FK tenants.default_*)

INSERT INTO core.languages (code, name) VALUES
  ('ru-RU', 'Русский'),
  ('da-DK', 'Dansk'),
  ('fi-FI', 'Suomi'),
  ('nb-NO', 'Norsk'),
  ('sv-SE', 'Svenska')
ON CONFLICT (code) DO NOTHING;

INSERT INTO core.currencies (code, name, symbol, minor_unit) VALUES
  ('AED', 'VAE-Dirham', 'د.إ', 2),
  ('AUD', 'Australischer Dollar', 'A$', 2),
  ('BGN', 'Bulgarischer Lew', 'лв', 2),
  ('BRL', 'Brasilianischer Real', 'R$', 2),
  ('CAD', 'Kanadischer Dollar', 'C$', 2),
  ('CNY', 'Chinesischer Yuan', '¥', 2),
  ('HKD', 'Hongkong-Dollar', 'HK$', 2),
  ('IDR', 'Indonesische Rupiah', 'Rp', 2),
  ('ILS', 'Israelischer Schekel', '₪', 2),
  ('INR', 'Indische Rupie', '₹', 2),
  ('JPY', 'Japanischer Yen', '¥', 0),
  ('KRW', 'Südkoreanischer Won', '₩', 0),
  ('KZT', 'Kasachischer Tenge', '₸', 2),
  ('MXN', 'Mexikanischer Peso', '$', 2),
  ('MYR', 'Malaysischer Ringgit', 'RM', 2),
  ('NZD', 'Neuseeland-Dollar', 'NZ$', 2),
  ('RON', 'Rumänischer Leu', 'lei', 2),
  ('RSD', 'Serbischer Dinar', 'дин', 2),
  ('RUB', 'Russischer Rubel', '₽', 2),
  ('SAR', 'Saudi-Riyal', '﷼', 2),
  ('SGD', 'Singapur-Dollar', 'S$', 2),
  ('THB', 'Thailändischer Baht', '฿', 2),
  ('TRY', 'Türkische Lira', '₺', 2),
  ('TWD', 'Taiwan-Dollar', 'NT$', 2),
  ('UAH', 'Ukrainische Hrywnja', '₴', 2),
  ('ZAR', 'Südafrikanischer Rand', 'R', 2)
ON CONFLICT (code) DO NOTHING;
