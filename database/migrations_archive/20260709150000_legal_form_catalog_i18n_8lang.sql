-- Rechtsform-Katalog: vollständige label_i18n für alle 8 UI-Sprachen (de, en, es, fr, it, nl, pl, ru)

UPDATE core.legal_form_catalog SET label_i18n = '{"de":"TOO (Gesellschaft mit beschränkter Haftung)","en":"LLP (TOO)","es":"Sociedad de responsabilidad limitada (TOO)","fr":"SRL (TOO)","it":"SRL (TOO)","nl":"VOF met beperkte aansprakelijkheid (TOO)","pl":"Spółka z o.o. (TOO)","ru":"ТОО (Товарищество с ограниченной ответственностью)"}'::jsonb
WHERE country_code = 'KZ' AND code = 'TOO';

UPDATE core.legal_form_catalog SET label_i18n = '{"de":"AO (Aktiengesellschaft)","en":"JSC (AO)","es":"Sociedad anónima (AO)","fr":"SA (AO)","it":"SPA (AO)","nl":"NV (AO)","pl":"Spółka akcyjna (AO)","ru":"АО (Акционерное общество)"}'::jsonb
WHERE country_code = 'KZ' AND code = 'AO';

UPDATE core.legal_form_catalog SET label_i18n = '{"de":"IE (Einzelunternehmen)","en":"Sole proprietorship (IP)","es":"Empresario individual (IP)","fr":"Entreprise individuelle (IP)","it":"Imprenditore individuale (IP)","nl":"Eenmanszaak (IP)","pl":"Działalność indywidualna (IP)","ru":"ИП (Индивидуальный предприниматель)"}'::jsonb
WHERE country_code = 'KZ' AND code = 'IP';
