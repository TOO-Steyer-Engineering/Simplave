-- =====================================================
-- LEGAL CORE: Footer-Inhalte (Entwurf) fuer Example Company LLP
-- Dual-Track KZ/EU: Publisher-Update, KZ-Jurisdiktion, Draft-Texte,
-- Third-Party-Notices.
-- Inhalte sind ENTWUERFE (status='draft') und werden erst nach
-- Anwaltspruefung (KZ + EU/DSGVO) veroeffentlicht.
-- =====================================================

-- -----------------------------------------------------
-- 1) Herstellerprofil auf Example Company LLP setzen
--    Platzhalter [...] und example.kz-Adressen muessen vor
--    Go-Live durch echte Firmendaten ersetzt werden.
-- -----------------------------------------------------
UPDATE legal.system_publishers
SET
  legal_name = 'Example Company LLP',
  brand_name = 'EasyERP',
  legal_form = 'TOO (Tovarishchestvo s ogranichennoy otvetstvennostyu)',
  street = '[Strasse und Hausnummer - bitte ausfuellen]',
  postal_code = '[PLZ]',
  city = '[Stadt]',
  country_code = 'KZ',
  contact_email = 'office@example.com',
  support_email = 'office@example.com',
  security_email = 'office@example.com',
  website_url = 'https://example.com',
  managing_directors = '["[Name des Direktors - bitte ausfuellen]"]'::jsonb,
  commercial_register_name = 'Nationales Register der Geschaeftsidentifikationsnummern (BIN), Republik Kasachstan',
  commercial_register_number = '[BIN - bitte ausfuellen]',
  vat_id = NULL,
  updated_at = now()
WHERE code = 'easy_erp';

-- -----------------------------------------------------
-- 2) Jurisdiktion KZ (Kasachstan) anlegen
-- -----------------------------------------------------
INSERT INTO legal.legal_jurisdictions (code, default_locale, available_locales, display_name, sort_order)
VALUES ('KZ', 'ru', '["ru","de","en"]'::jsonb, '{"de":"Kasachstan","en":"Kazakhstan","ru":"Казахстан"}'::jsonb, 110)
ON CONFLICT (code) DO UPDATE SET
  default_locale = EXCLUDED.default_locale,
  available_locales = EXCLUDED.available_locales,
  display_name = EXCLUDED.display_name,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- Footer-Labels (Glossar) fuer KZ
INSERT INTO legal.legal_glossary_entries (jurisdiction_code, locale, glossary_key, label) VALUES
  ('KZ', 'ru', 'legal_notice', 'Сведения об операторе'),
  ('KZ', 'de', 'legal_notice', 'Impressum / Anbieterangaben'),
  ('KZ', 'en', 'legal_notice', 'Legal notice'),
  ('KZ', 'ru', 'privacy_notice', 'Политика конфиденциальности'),
  ('KZ', 'de', 'privacy_notice', 'Datenschutz'),
  ('KZ', 'en', 'privacy_notice', 'Privacy')
ON CONFLICT (jurisdiction_code, locale, glossary_key) DO UPDATE SET label = EXCLUDED.label;

-- Pflichtfelder-Anforderungen fuer KZ
INSERT INTO legal.legal_jurisdiction_requirements (jurisdiction_code, document_kind, requirement_key, requirement_value, sort_order) VALUES
  ('KZ', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","legal_form","street","postal_code","city","country_code","contact_email","representatives","register_data_if_applicable","tax_id_if_applicable"]'::jsonb, 10),
  ('KZ', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10)
ON CONFLICT (jurisdiction_code, document_kind, requirement_key) DO UPDATE SET requirement_value = EXCLUDED.requirement_value;

-- Dokumentstammsaetze fuer KZ (7 Typen)
INSERT INTO legal.legal_documents (jurisdiction_code, document_kind, document_type, slug, visibility_mode, acceptance_requirement_mode, sort_order)
SELECT 'KZ', dk.kind::legal.document_kind, dk.legacy_type, dk.slug, 'both'::legal.visibility_mode,
  CASE WHEN dk.kind IN ('privacy_notice','terms') THEN 'required_once_per_version'::legal.acceptance_requirement_mode ELSE 'none'::legal.acceptance_requirement_mode END,
  dk.ord
FROM (VALUES
  ('about', 'about'::legal.document_type, 'about', 10),
  ('legal_notice', 'imprint'::legal.document_type, 'impressum', 20),
  ('privacy_notice', 'privacy'::legal.document_type, 'privacy', 30),
  ('terms', 'terms'::legal.document_type, 'terms', 40),
  ('licenses', 'licenses'::legal.document_type, 'licenses', 50),
  ('accessibility', 'accessibility'::legal.document_type, 'accessibility', 60),
  ('security', 'security'::legal.document_type, 'security', 70)
) AS dk(kind, legacy_type, slug, ord)
ON CONFLICT (jurisdiction_code, document_kind) DO NOTHING;

-- -----------------------------------------------------
-- 3) Resolver um KZ erweitern, damit company_country_code='KZ'
--    auch wirklich auf die KZ-Jurisdiktion aufloest.
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_effective_jurisdiction(
  p_tenant_id uuid,
  p_company_country_code text,
  p_locale text
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_jurisdiction text;
  v_supported text[] := ARRAY['DE','AT','CH','GB','ES','FR','IT','NL','PL','RU','KZ'];
BEGIN
  -- 1. tenant_legal_profiles
  IF p_tenant_id IS NOT NULL THEN
    SELECT jurisdiction_code INTO v_jurisdiction
    FROM legal.tenant_legal_profiles
    WHERE tenant_id = p_tenant_id;
    IF v_jurisdiction IS NOT NULL THEN
      RETURN v_jurisdiction;
    END IF;
  END IF;

  -- 2. company_country_code (uppercase, supported)
  IF p_company_country_code IS NOT NULL AND upper(trim(p_company_country_code)) = ANY(v_supported) THEN
    RETURN upper(trim(p_company_country_code));
  END IF;

  -- 3. default_locale_to_jurisdiction
  v_jurisdiction := CASE lower(trim(coalesce(p_locale, 'en')))
    WHEN 'de' THEN 'DE'
    WHEN 'en' THEN 'GB'
    WHEN 'es' THEN 'ES'
    WHEN 'fr' THEN 'FR'
    WHEN 'it' THEN 'IT'
    WHEN 'nl' THEN 'NL'
    WHEN 'pl' THEN 'PL'
    WHEN 'ru' THEN 'RU'
    ELSE NULL
  END;

  IF v_jurisdiction IS NOT NULL THEN
    RETURN v_jurisdiction;
  END IF;

  -- 4. Fallback: en->GB, sonst DE
  IF lower(trim(coalesce(p_locale, ''))) = 'en' THEN
    RETURN 'GB';
  END IF;
  RETURN 'DE';
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_effective_jurisdiction(uuid, text, text) TO anon, authenticated, service_role;

-- -----------------------------------------------------
-- 4) Temporaerer Helper: Draft-Version + Locale anlegen (idempotent)
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION legal.seed_footer_draft_v1(
  p_jurisdiction text,
  p_document_kind text,
  p_version_label text,
  p_locale text,
  p_title text,
  p_summary text,
  p_content text
) RETURNS void
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_doc_id uuid;
  v_version_id uuid;
BEGIN
  SELECT id INTO v_doc_id
  FROM legal.legal_documents
  WHERE jurisdiction_code = p_jurisdiction
    AND document_kind::text = p_document_kind
    AND is_active = true
  LIMIT 1;

  IF v_doc_id IS NULL THEN
    RETURN;
  END IF;

  SELECT id INTO v_version_id
  FROM legal.legal_document_versions
  WHERE legal_document_id = v_doc_id
    AND version_label = p_version_label;

  IF v_version_id IS NULL THEN
    INSERT INTO legal.legal_document_versions
      (legal_document_id, jurisdiction_code, version_label, status, is_current, change_summary)
    VALUES
      (v_doc_id, p_jurisdiction, p_version_label, 'draft', false,
       'Initialer Entwurf Example Company LLP (Dual-Track KZ/EU) - vor Veroeffentlichung anwaltlich pruefen')
    RETURNING id INTO v_version_id;
  END IF;

  INSERT INTO legal.legal_document_locales
    (legal_document_version_id, locale, title, summary, content_markdown, status)
  VALUES
    (v_version_id, p_locale, p_title, p_summary, p_content, 'draft')
  ON CONFLICT (legal_document_version_id, locale) DO UPDATE SET
    title = EXCLUDED.title,
    summary = EXCLUDED.summary,
    content_markdown = EXCLUDED.content_markdown,
    status = 'draft',
    updated_at = now();
END;
$fn$;

-- -----------------------------------------------------
-- 5) Draft-Inhalte fuer alle 7 Dokumente seeden.
--    DE-Inhalte fuer alle 7; EN zusaetzlich fuer die rechtlich
--    kritischen Dokumente (Impressum, Datenschutz, Nutzungsbedingungen).
--    Inhalt wird sowohl an die DE- (EU-Track) als auch die KZ-Jurisdiktion
--    gehaengt (Dual-Track). Texte sind bewusst dual formuliert.
-- -----------------------------------------------------
DO $seed$
DECLARE
  v_label text := 'v0-draft-2026-06';
  j text;
  jurs text[] := ARRAY['DE','KZ'];
  c_about_de text;
  c_imprint_de text;
  c_imprint_en text;
  c_privacy_de text;
  c_privacy_en text;
  c_terms_de text;
  c_terms_en text;
  c_licenses_de text;
  c_accessibility_de text;
  c_security_de text;
BEGIN
c_about_de := $md$# Über EasyERP

**EasyERP** ist eine webbasierte ERP-Plattform von **Example Company LLP** (Kasachstan). Die Software bündelt zentrale Unternehmensprozesse in einer Anwendung:

- **Finanzen** — Kunden, Lieferanten, Angebote, Aufträge, Rechnungen, Zahlungen
- **Personal (HR)** — Mitarbeiter, Verträge, Zeiterfassung, Gehalt, Recruiting
- **Projekte & Planung** — Projektsteuerung, Kalender, Termine
- **Dokumente** — zentrale Dokumentenverwaltung und Anhänge
- **Einstellungen** — Mandanten, Module, Integrationen, Sicherheit (inkl. MFA)

EasyERP wird **ausschließlich On-Premises** betrieben — auf der Infrastruktur des Kunden oder in einer dedizierten Umgebung des Anbieters. Ein optionaler **Automations-Baustein (n8n)** ermöglicht Workflows wie Mahnungen, wiederkehrende Rechnungen oder Vertragsfrist-Erinnerungen. Ein optionaler **KI-Assistent** kann vollständig lokal (Ollama) betrieben werden.

## Anbieter

Example Company LLP
[Adresse]
Kasachstan

**Support:** office@example.com
**Website:** https://example.com
$md$;

c_imprint_de := $md$# Impressum / Anbieterangaben

## Diensteanbieter

**Example Company LLP** (ТОО «Example Company»)
Rechtsform: Товарищество с ограниченной ответственностью (TOO)

[Straße und Hausnummer]
[PLZ] [Stadt]
Republik Kasachstan

## Registrierung

Handelsregister / Register: [Name des Registers]
Registernummer / BIN: [BIN]
[USt-/Steuer-ID, falls zutreffend]

## Vertretungsberechtigt

[Name des Geschäftsführers / Direktors]

## Kontakt

E-Mail: office@example.com
Telefon: [+7 …] (optional)
Website: https://example.com

## Verantwortlich für den Inhalt (EU-Nutzer, § 18 Abs. 2 MStV)

[Name, Adresse — falls abweichend vom Diensteanbieter, sonst wie oben]

## EU-Streitschlichtung

Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:
https://ec.europa.eu/consumers/odr/

Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen, sofern nicht gesetzlich zwingend.

## Haftungshinweis

Inhalte dieser Website/Anwendung wurden mit Sorgfalt erstellt. Für Richtigkeit, Vollständigkeit und Aktualität übernehmen wir keine Gewähr. Verbindliche Auskünfte erfolgen auf Anfrage.
$md$;

c_imprint_en := $md$# Legal Notice / Provider Information

## Service Provider

**Example Company LLP**
Legal form: Limited Liability Partnership (TOO)

[Street and number]
[Postal code] [City]
Republic of Kazakhstan

## Registration

Register: [Name of register]
Registration number / BIN: [BIN]
[VAT/Tax ID, if applicable]

## Authorised Representative

[Name of the managing director]

## Contact

E-mail: office@example.com
Phone: [+7 …] (optional)
Website: https://example.com

## Responsible for Content (EU users)

[Name, address — if different from the service provider, otherwise as above]

## EU Online Dispute Resolution

The European Commission provides a platform for online dispute resolution (ODR):
https://ec.europa.eu/consumers/odr/

We are neither obliged nor willing to participate in dispute resolution proceedings before a consumer arbitration board unless legally required.

## Disclaimer

The content of this website/application has been compiled with care. We assume no liability for its accuracy, completeness or timeliness. Binding information is provided on request.
$md$;

c_privacy_de := $md$# Datenschutzerklärung

Stand: [Datum]

## 1. Verantwortlicher

Example Company LLP
[Adresse], Kasachstan
E-Mail: office@example.com

Für Nutzer in der EU/EWR gelten zusätzlich die Bestimmungen der Datenschutz-Grundverordnung (DSGVO).

## 2. Gegenstand

Diese Erklärung gilt für die Nutzung der Software **EasyERP** (Web-Anwendung), die ausschließlich **On-Premises** betrieben wird — auf der Infrastruktur des Kunden oder in einer dedizierten Umgebung des Anbieters.

## 3. Rollenmodell (B2B)

- **Example Company LLP** ist Hersteller und Lizenzgeber der Software EasyERP.
- Beim **On-Premises-Betrieb** verarbeitet der **Kunde (Mandant)** die in EasyERP erfassten Personaldaten seiner Mitarbeiter und Geschäftspartner auf eigener Infrastruktur und ist hierfür Verantwortlicher.
- Example Company LLP verarbeitet diese Daten **nur** im Rahmen von Support- oder Wartungsleistungen und in diesem Fall als **Auftragsverarbeiter** gemäß Art. 28 DSGVO, sofern ein Auftragsverarbeitungsvertrag (AVV/DPA) geschlossen wurde.

## 4. Welche Daten wir verarbeiten

### 4.1 Kontodaten
E-Mail-Adresse, Passwort (gehasht), Sitzungs-Cookies, Profil (Anzeigename, Sprache, Theme).

### 4.2 Geschäftsdaten des Mandanten
Vom Mandanten eingegebene Daten in Modulen Finanzen, HR, Projekte, Dokumente (z. B. Namen, Adressen, Vertrags- und Abrechnungsdaten).

### 4.3 Technische Daten
Server-Logdaten (IP-Adresse, Zeitstempel, Browser), Sicherheitsereignisse.

### 4.4 Zahlungsdaten (Lizenzabrechnung)
Bei Erwerb oder Verlängerung einer EasyERP-Lizenz: Abwicklung über **Freedom Pay** (ТОО Freedom Pay, Kasachstan). Wir speichern Transaktionsreferenzen und Abrechnungsstatus; **keine vollständigen Kartendaten** auf unserer Infrastruktur (Kartenverarbeitung erfolgt beim zertifizierten Zahlungsdienstleister). Dies betrifft ausschließlich Lizenzzahlungen, nicht die im ERP-Finanzmodul vom Mandanten erfassten Zahlungen.

### 4.5 E-Mail-Versand
System-E-Mails können über **Resend** oder einen vom Mandanten konfigurierten SMTP-Anbieter versendet werden.

### 4.6 Passwort-Sicherheit
Optionaler Abgleich gegen **Have I Been Pwned** (nur SHA-1-Präfix, k-Anonymity). In On-Premises-Umgebungen ohne Internetzugang wird dieser Check übersprungen.

### 4.7 Optional: KI-Assistent
Bei aktiviertem **Ollama**-Modus werden Anfragen ausschließlich lokal verarbeitet; keine Übermittlung an externe KI-Dienste.

### 4.8 Optional: Workflow-Automation (n8n)
Bei aktiviertem **n8n**-Baustein werden Workflow-Konfigurationen und Ausführungsdaten in einem eigenen lokalen Datenbankschema gespeichert (eigene Least-Privilege-Datenbankrolle `n8n_automation`). n8n läuft On-Premises und ist nur über den anwendungseigenen Reverse-Proxy erreichbar; ein Internetzugang ist nicht erforderlich.

## 5. Zwecke und Rechtsgrundlagen (EU)

| Zweck | Rechtsgrundlage |
|---|---|
| Bereitstellung des Vertrags (EasyERP-Nutzung) | Art. 6 Abs. 1 lit. b DSGVO |
| Sicherheit, Missbrauchsprävention | Art. 6 Abs. 1 lit. f DSGVO |
| Gesetzliche Pflichten | Art. 6 Abs. 1 lit. c DSGVO |
| Einwilligung (falls erforderlich) | Art. 6 Abs. 1 lit. a DSGVO |

## 6. Speicherdauer

- Kontodaten: Dauer des Vertragsverhältnisses + gesetzliche Aufbewahrungsfristen
- Mandantendaten: nach Vertrag und Löschkonzept des Mandanten
- Logs: [z. B. 90 Tage], sofern nicht längere Aufbewahrung erforderlich

## 7. Empfänger / Auftragsverarbeiter

EasyERP wird On-Premises betrieben; die folgenden Komponenten laufen auf der Infrastruktur des Betreibers/Kunden und übermitteln Daten **nicht** an einen Cloud-Dienst:

| Komponente | Funktion | Betrieb |
|---|---|---|
| PostgreSQL | Datenbank | lokal (On-Premises) |
| GoTrue | Authentifizierung | lokal (On-Premises) |
| PostgREST | REST-API-Schicht | lokal (On-Premises) |
| Storage API | Dateispeicher | lokal (On-Premises) |
| n8n (optional) | Workflow-Automation | lokal (On-Premises) |

Externe Dienste werden nur bei expliziter Konfiguration genutzt:

| Dienst | Anbieter | Zweck | Standort |
|---|---|---|---|
| Zahlung (Lizenz) | Freedom Pay (ТОО Freedom Pay) | Lizenz- und Abonnementabrechnung | Kasachstan |
| E-Mail | Resend (optional) oder Mandanten-SMTP | Transaktions-E-Mails | [Standort laut Vertrag] |
| Passwort-Leak-Check | Have I Been Pwned (optional) | Sicherheitsprüfung (k-Anonymity) | extern |

## 8. Drittlandübermittlung

Sofern externe Dienstleister außerhalb der EU/EWR eingesetzt werden (z. B. Freedom Pay in Kasachstan), erfolgt die Übermittlung auf Basis geeigneter Garantien (z. B. EU-Standardvertragsklauseln) bzw. nach Maßgabe des anwendbaren Rechts. Details auf Anfrage.

## 9. Betroffenenrechte (EU)

Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch, Beschwerde bei einer Aufsichtsbehörde. Anfragen an: office@example.com

## 10. Rechte nach kasachischem Recht

Nutzer in Kasachstan können Rechte nach dem Gesetz der Republik Kasachstan „Über personenbezogene Daten und deren Schutz" (Nr. 94-V) geltend machen (Auskunft, Berichtigung, Löschung). Kontakt: office@example.com

## 11. Cookies

EasyERP verwendet technisch notwendige Cookies/Session-Speicher für Authentifizierung. Keine Werbe- oder Tracking-Cookies durch den Plattformbetreiber.

## 12. Sicherheit

Verschlüsselte Verbindungen (HTTPS), Mandantentrennung (Row-Level Security), MFA optional, Least-Privilege-Zugriff.

## 13. Änderungen

Wir können diese Erklärung anpassen. Wesentliche Änderungen werden in der Anwendung kommuniziert; bei Pflicht zur erneuten Zustimmung wird das Akzeptanz-System genutzt.
$md$;

c_privacy_en := $md$# Privacy Policy

Last updated: [Date]

## 1. Controller

Example Company LLP
[Address], Kazakhstan
E-mail: office@example.com

For users in the EU/EEA, the provisions of the General Data Protection Regulation (GDPR) additionally apply.

## 2. Scope

This policy applies to the use of the **EasyERP** software (web application), which is operated exclusively **on-premises** — on the customer's infrastructure or in a dedicated environment of the provider.

## 3. Roles (B2B)

- **Example Company LLP** is the manufacturer and licensor of the EasyERP software.
- In **on-premises** operation, the **customer (tenant)** processes the personnel data of its employees and business partners entered in EasyERP on its own infrastructure and is the controller for this.
- Example Company LLP processes such data **only** in the context of support or maintenance services and, in that case, as a **processor** under Art. 28 GDPR, provided a data processing agreement (DPA) has been concluded.

## 4. Data We Process

### 4.1 Account data
E-mail address, password (hashed), session cookies, profile (display name, language, theme).

### 4.2 Tenant business data
Data entered by the tenant in the Finance, HR, Projects and Documents modules (e.g. names, addresses, contract and billing data).

### 4.3 Technical data
Server log data (IP address, timestamp, browser), security events.

### 4.4 Payment data (license billing)
For the purchase or renewal of an EasyERP license: processed via **Freedom Pay** (Freedom Pay LLP, Kazakhstan). We store transaction references and billing status; **no full card data** on our infrastructure (card processing takes place at the certified payment service provider). This concerns license payments only, not the payments entered by the tenant in the ERP finance module.

### 4.5 E-mail delivery
System e-mails may be sent via **Resend** or an SMTP provider configured by the tenant.

### 4.6 Password security
Optional check against **Have I Been Pwned** (SHA-1 prefix only, k-anonymity). In on-premises environments without internet access this check is skipped.

### 4.7 Optional AI assistant
When the **Ollama** mode is enabled, requests are processed strictly locally; no transfer to external AI services.

### 4.8 Optional workflow automation (n8n)
When the **n8n** building block is enabled, workflow configurations and execution data are stored in a dedicated local database schema (with its own least-privilege database role `n8n_automation`). n8n runs on-premises and is only reachable through the application's own reverse proxy; internet access is not required.

## 5. Purposes and Legal Bases (EU)

| Purpose | Legal basis |
|---|---|
| Provision of the contract (use of EasyERP) | Art. 6(1)(b) GDPR |
| Security, abuse prevention | Art. 6(1)(f) GDPR |
| Legal obligations | Art. 6(1)(c) GDPR |
| Consent (where required) | Art. 6(1)(a) GDPR |

## 6. Retention

- Account data: duration of the contractual relationship + statutory retention periods
- Tenant data: according to the tenant's contract and deletion policy
- Logs: [e.g. 90 days], unless longer retention is required

## 7. Recipients / Processors

EasyERP is operated on-premises; the following components run on the operator's/customer's infrastructure and do **not** transmit data to a cloud service:

| Component | Function | Operation |
|---|---|---|
| PostgreSQL | Database | local (on-premises) |
| GoTrue | Authentication | local (on-premises) |
| PostgREST | REST API layer | local (on-premises) |
| Storage API | File storage | local (on-premises) |
| n8n (optional) | Workflow automation | local (on-premises) |

External services are used only on explicit configuration:

| Service | Provider | Purpose | Location |
|---|---|---|---|
| Payment (license) | Freedom Pay (Freedom Pay LLP) | License and subscription billing | Kazakhstan |
| E-mail | Resend (optional) or tenant SMTP | Transactional e-mails | [Location per contract] |
| Password leak check | Have I Been Pwned (optional) | Security check (k-anonymity) | external |

## 8. International Transfers

Where external processors outside the EU/EEA are used (e.g. Freedom Pay in Kazakhstan), transfers are based on appropriate safeguards (e.g. EU Standard Contractual Clauses) or in accordance with applicable law. Details on request.

## 9. Data Subject Rights (EU)

Access, rectification, erasure, restriction, data portability, objection, complaint to a supervisory authority. Requests to: office@example.com

## 10. Rights under Kazakh Law

Users in Kazakhstan may exercise rights under the Law of the Republic of Kazakhstan "On Personal Data and Its Protection" (No. 94-V) (access, rectification, deletion). Contact: office@example.com

## 11. Cookies

EasyERP uses technically necessary cookies/session storage for authentication. No advertising or tracking cookies by the platform operator.

## 12. Security

Encrypted connections (HTTPS), tenant isolation (Row-Level Security), optional MFA, least-privilege access.

## 13. Changes

We may update this policy. Material changes are communicated within the application; where renewed consent is required, the acceptance system is used.
$md$;

c_terms_de := $md$# Nutzungsbedingungen (Allgemeine Geschäftsbedingungen)

Stand: [Datum]

## 1. Vertragspartner

Anbieter: Example Company LLP, [Adresse], Kasachstan („Anbieter").
Nutzer: registrierte natürliche oder juristische Person („Kunde" / „Nutzer").

## 2. Leistungsgegenstand

Bereitstellung der Software **EasyERP** als lizenzierte **On-Premises-Software** mit Modulen gemäß gewähltem Lizenzplan (Core / Plus). Der Betrieb erfolgt auf der Infrastruktur des Kunden oder in einer dedizierten Umgebung des Anbieters.

## 3. Registrierung und Zugang

- Zugang nur für berechtigte, vom Mandanten angelegte Benutzer
- Pflicht zur sicheren Passwortwahl (mind. 12 Zeichen)
- MFA empfohlen / optional verfügbar
- Weitergabe von Zugangsdaten untersagt

## 4. Nutzungsrechte

Einfaches, nicht übertragbares Nutzungsrecht für die Vertragslaufzeit. Kein Reverse Engineering, keine missbräuchliche Nutzung, keine Umgehung von Lizenzbeschränkungen.

## 5. Pflichten des Kunden

- Richtigkeit der eingegebenen Daten
- Einhaltung geltenden Rechts bei Nutzung (insb. Arbeits-, Steuer-, Datenschutzrecht)
- Verantwortung für Inhalte und Berechtigungskonzepte innerhalb des Mandanten

## 6. Verfügbarkeit und Wartung

Beim On-Premises-Betrieb liegen Betrieb, Verfügbarkeit, Updates und Wartung in der Verantwortung des Betreibers (Kunde bzw. die vereinbarte Betriebsumgebung). Der Anbieter stellt Updates und Support gemäß Lizenzvereinbarung bereit.

## 7. Support

Support über office@example.com; Umfang gemäß Lizenzvereinbarung.

## 8. Preise und Zahlung

Lizenzgebühren gemäß Preisliste. Abwicklung über **Freedom Pay**, sofern Online-Zahlung vereinbart; alternativ per Rechnung/Überweisung gemäß Lizenzvereinbarung.

## 9. Haftung

Haftung unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper, Gesundheit. Im Übrigen Haftung nur bei Verletzung wesentlicher Vertragspflichten, begrenzt auf vorhersehbaren Schaden. Keine Haftung für Datenverluste, sofern der Kunde keine angemessenen Backups vorgenommen hat.

## 10. Datenschutz

Es gilt die Datenschutzerklärung. Auftragsverarbeitung nach Art. 28 DSGVO auf Anfrage / als Anlage.

## 11. Laufzeit und Kündigung

Vertragslaufzeit gemäß Bestellung. Ordentliche Kündigung nach [Frist]. Außerordentliche Kündigung bei schwerwiegenden Verstößen.

## 12. Änderungen der Bedingungen

Anbieter kann Bedingungen mit Wirkung für die Zukunft ändern; Nutzer werden informiert und müssen wesentliche Änderungen akzeptieren (in-app).

## 13. Anwendbares Recht

- **Kasachstan:** Für Kunden mit Sitz in Kasachstan gilt kasachisches Recht, Gerichtsstand [Stadt, KZ].
- **EU:** Für Verbraucher in der EU gelten zwingende Verbraucherschutzvorschriften des Wohnsitzstaates. Für Unternehmer in DE/EU: deutsches Recht, Gerichtsstand [falls vereinbart].

## 14. Salvatorische Klausel

Unwirksamkeit einzelner Bestimmungen berührt die übrigen nicht.
$md$;

c_terms_en := $md$# Terms of Use

Last updated: [Date]

## 1. Contracting Parties

Provider: Example Company LLP, [Address], Kazakhstan ("Provider").
User: registered natural or legal person ("Customer" / "User").

## 2. Subject Matter

Provision of the **EasyERP** software as licensed **on-premises** software with modules according to the chosen license plan (Core / Plus). It is operated on the customer's infrastructure or in a dedicated environment of the provider.

## 3. Registration and Access

- Access only for authorised users created by the tenant
- Obligation to choose a secure password (at least 12 characters)
- MFA recommended / optionally available
- Sharing of credentials prohibited

## 4. Usage Rights

A simple, non-transferable right of use for the contract term. No reverse engineering, no abusive use, no circumvention of license restrictions.

## 5. Customer Obligations

- Accuracy of the data entered
- Compliance with applicable law (in particular labour, tax and data protection law)
- Responsibility for content and permission concepts within the tenant

## 6. Availability and Maintenance

In on-premises operation, operation, availability, updates and maintenance are the responsibility of the operator (the customer or the agreed operating environment). The provider supplies updates and support according to the license agreement.

## 7. Support

Support via office@example.com; scope according to the license agreement.

## 8. Prices and Payment

License fees according to the price list. Processed via **Freedom Pay** where online payment is agreed; alternatively by invoice/bank transfer according to the license agreement.

## 9. Liability

Unlimited liability for intent and gross negligence and for injury to life, body or health. Otherwise, liability only for breach of material contractual obligations, limited to foreseeable damage. No liability for data loss where the customer has not made appropriate backups.

## 10. Data Protection

The privacy policy applies. Data processing under Art. 28 GDPR on request / as an annex.

## 11. Term and Termination

Contract term according to the order. Ordinary termination after [period]. Extraordinary termination for serious breaches.

## 12. Changes to the Terms

The provider may amend the terms with future effect; users are informed and must accept material changes (in-app).

## 13. Governing Law

- **Kazakhstan:** For customers established in Kazakhstan, Kazakh law applies, place of jurisdiction [City, KZ].
- **EU:** For consumers in the EU, the mandatory consumer protection provisions of the state of residence apply. For business customers in DE/EU: German law, place of jurisdiction [if agreed].

## 14. Severability

The invalidity of individual provisions does not affect the remaining provisions.
$md$;

c_licenses_de := $md$# Lizenzen und Third-Party-Hinweise

EasyERP wird ausschließlich On-Premises betrieben und nutzt Open-Source-Software. Nachfolgend die wichtigsten Komponenten.

## Anwendungs-Bibliotheken

| Komponente | Lizenz | Hinweis |
|---|---|---|
| Next.js | MIT | Vercel |
| React | MIT | Meta |
| Tailwind CSS | MIT | Tailwind Labs |
| shadcn/ui | MIT | shadcn |
| Radix UI | MIT | WorkOS |
| Recharts | MIT | Recharts |
| pdf-lib | MIT | pdf-lib |
| Resend SDK | MIT | Resend (optional) |
| Lucide Icons | ISC | Lucide |
| date-fns | MIT | date-fns |

## On-Premises-Laufzeitkomponenten

| Komponente | Lizenz | Hinweis |
|---|---|---|
| PostgreSQL | PostgreSQL License | Datenbank |
| PostgREST | MIT | REST-API-Schicht |
| GoTrue | MIT | Authentifizierung |
| Storage API | Apache-2.0 | Dateispeicher (lokal, S3-kompatibel) |
| n8n | Sustainable Use License | Optionale Workflow-Automation |

Die vollständige, automatisch gepflegte Liste der Drittanbieter-Komponenten mit Versionen und Lizenztexten wird im Lizenzen-Bereich des Footers angezeigt.

**EasyERP** selbst ist proprietäre Software von Example Company LLP. Nutzung nur gemäß Nutzungsbedingungen und Lizenzvereinbarung.
$md$;

c_accessibility_de := $md$# Erklärung zur Barrierefreiheit

Example Company LLP bemüht sich, **EasyERP** barrierefrei zugänglich zu machen, orientiert an WCAG 2.1 Level AA.

## Stand der Vereinbarkeit

Die Anwendung nutzt zugängliche UI-Komponenten (u. a. Radix/shadcn-Primitives mit Fokus-Management und ARIA-Unterstützung). Ein vollständiger WCAG-Audit ist noch nicht abgeschlossen.

## Bekannte Einschränkungen

- Nicht alle Module wurden auf Barrierefreiheit geprüft
- Einige komplexe Tabellen und Diagramme können für Screenreader erschwert nutzbar sein
- PDF-Exporte sind nicht immer strukturiert getaggt

## Feedback und Kontakt

Melden Sie Barrieren an: office@example.com
Wir bemühen uns um zeitnahe Prüfung und Verbesserung.

Stand: [Datum]
$md$;

c_security_de := $md$# Sicherheit

## Unser Ansatz

EasyERP ist mandantenfähig mit **Row-Level Security**, rollenbasierter Zugriffskontrolle und optionaler **Multi-Faktor-Authentifizierung (MFA)**.

## Architektur (Kurz)

- HTTPS für alle Verbindungen
- On-Premises-Betrieb: Datenbank standardmäßig nicht öffentlich erreichbar (Loopback-Bindung)
- Service-Role-Keys nur serverseitig
- Optionaler n8n-Baustein nur an Loopback gebunden; Zugriff ausschließlich über den anwendungseigenen Reverse-Proxy
- Eigene Least-Privilege-Datenbankrolle `n8n_automation` mit separatem Schema für Automationen
- Passwortrichtlinie nach NIST-Empfehlungen (min. 12 Zeichen, optional HIBP-Leak-Check)

## Meldung von Sicherheitslücken (Responsible Disclosure)

Bitte melden Sie Schwachstellen vertraulich an:
**office@example.com**

Bitte geben Sie uns angemessene Zeit zur Behebung, bevor Sie Details öffentlich machen. Wir bestätigen den Eingang in der Regel innerhalb von [48–72] Stunden.

## Kein Bug-Bounty

Derzeit kein öffentliches Bug-Bounty-Programm.

## Datenschutz bei Sicherheitsvorfällen

Im Incident-Fall informieren wir betroffene Kunden und — wo erforderlich — Aufsichtsbehörden gemäß DSGVO Art. 33/34 bzw. kasachischem Recht.
$md$;

  FOREACH j IN ARRAY jurs LOOP
    PERFORM legal.seed_footer_draft_v1(j, 'about',          v_label, 'de', 'Über EasyERP',                          NULL, c_about_de);
    PERFORM legal.seed_footer_draft_v1(j, 'legal_notice',   v_label, 'de', 'Impressum / Anbieterangaben',          NULL, c_imprint_de);
    PERFORM legal.seed_footer_draft_v1(j, 'legal_notice',   v_label, 'en', 'Legal Notice / Provider Information',  NULL, c_imprint_en);
    PERFORM legal.seed_footer_draft_v1(j, 'privacy_notice', v_label, 'de', 'Datenschutzerklärung',                 NULL, c_privacy_de);
    PERFORM legal.seed_footer_draft_v1(j, 'privacy_notice', v_label, 'en', 'Privacy Policy',                       NULL, c_privacy_en);
    PERFORM legal.seed_footer_draft_v1(j, 'terms',          v_label, 'de', 'Nutzungsbedingungen',                  NULL, c_terms_de);
    PERFORM legal.seed_footer_draft_v1(j, 'terms',          v_label, 'en', 'Terms of Use',                         NULL, c_terms_en);
    PERFORM legal.seed_footer_draft_v1(j, 'licenses',       v_label, 'de', 'Lizenzen und Third-Party-Hinweise',    NULL, c_licenses_de);
    PERFORM legal.seed_footer_draft_v1(j, 'accessibility',  v_label, 'de', 'Erklärung zur Barrierefreiheit',       NULL, c_accessibility_de);
    PERFORM legal.seed_footer_draft_v1(j, 'security',       v_label, 'de', 'Sicherheit',                           NULL, c_security_de);
  END LOOP;
END
$seed$;

-- -----------------------------------------------------
-- 6) Temporaeren Helper wieder entfernen
-- -----------------------------------------------------
DROP FUNCTION IF EXISTS legal.seed_footer_draft_v1(text, text, text, text, text, text, text);

-- -----------------------------------------------------
-- 7) Third-Party-Notices aus package.json (Auswahl Kern-Abhaengigkeiten)
--    Idempotent: nur einfuegen, wenn package_name noch nicht vorhanden.
-- -----------------------------------------------------
-- Supabase-Client-Pakete werden in den Rechtstexten nicht als Drittanbieter
-- gefuehrt; etwaige Eintraege aus frueheren Laeufen entfernen (idempotent).
DELETE FROM legal.third_party_notices
WHERE package_name IN ('@supabase/supabase-js', '@supabase/ssr');

INSERT INTO legal.third_party_notices (package_name, package_version, license_name, source_url, source_type, notice_text, sort_order)
SELECT t.package_name, t.package_version, t.license_name, t.source_url, t.source_type, t.notice_text, t.sort_order
FROM (VALUES
  ('next',                    '16.1.6',  'MIT',                     'https://github.com/vercel/next.js',           'npm',    NULL,                                                                                          10),
  ('react',                   '19.2.3',  'MIT',                     'https://github.com/facebook/react',           'npm',    NULL,                                                                                          20),
  ('react-dom',               '19.2.3',  'MIT',                     'https://github.com/facebook/react',           'npm',    NULL,                                                                                          30),
  ('tailwindcss',             '4.0.0',   'MIT',                     'https://github.com/tailwindlabs/tailwindcss', 'npm',    NULL,                                                                                          60),
  ('shadcn',                  '4.11.0',  'MIT',                     'https://github.com/shadcn-ui/ui',             'npm',    NULL,                                                                                          70),
  ('@base-ui/react',          '1.6.0',   'MIT',                     'https://github.com/mui/base-ui',              'npm',    NULL,                                                                                          80),
  ('@radix-ui/react-dialog',  '1.1.15',  'MIT',                     'https://github.com/radix-ui/primitives',      'npm',    NULL,                                                                                          90),
  ('recharts',                '3.8.0',   'MIT',                     'https://github.com/recharts/recharts',        'npm',    NULL,                                                                                         100),
  ('pdf-lib',                 '1.17.1',  'MIT',                     'https://github.com/Hopding/pdf-lib',          'npm',    NULL,                                                                                         110),
  ('resend',                  '6.9.3',   'MIT',                     'https://github.com/resend/resend-node',       'npm',    NULL,                                                                                         120),
  ('lucide-react',            '1.21.0',  'ISC',                     'https://github.com/lucide-icons/lucide',      'npm',    NULL,                                                                                         130),
  ('date-fns',                '4.4.0',   'MIT',                     'https://github.com/date-fns/date-fns',        'npm',    NULL,                                                                                         140),
  ('react-markdown',          '10.1.0',  'MIT',                     'https://github.com/remarkjs/react-markdown',  'npm',    NULL,                                                                                         150),
  ('sonner',                  '2.0.7',   'MIT',                     'https://github.com/emilkowalski/sonner',      'npm',    NULL,                                                                                         160),
  ('postgresql',              '15.8',    'PostgreSQL License',      'https://www.postgresql.org/about/licence/',   'docker', NULL,                                                                                         200),
  ('postgrest',               '12.2.3',  'MIT',                     'https://github.com/PostgREST/postgrest',      'docker', NULL,                                                                                         210),
  ('gotrue',                  '2.165.1', 'MIT',                     'https://github.com/supabase/gotrue',          'docker', NULL,                                                                                         220),
  ('storage-api',             '1.48.26', 'Apache-2.0',              'https://github.com/supabase/storage',         'docker', NULL,                                                                                         230),
  ('n8n',                     '2.27.3',  'Sustainable Use License', 'https://github.com/n8n-io/n8n',               'docker', 'Optionaler On-Premises-Automations-Baustein fuer interne Workflows. Keine SaaS-Weitervermarktung.', 240)
) AS t(package_name, package_version, license_name, source_url, source_type, notice_text, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM legal.third_party_notices x WHERE x.package_name = t.package_name
);

-- -----------------------------------------------------
-- 8) Footer aufraeumen: Punkt "Ueber EasyERP" (about) entfernen
--    Wird nicht veroeffentlicht und erscheint nicht mehr im Footer.
-- -----------------------------------------------------
UPDATE legal.legal_documents
SET is_active = false, updated_at = now()
WHERE document_kind = 'about';

-- -----------------------------------------------------
-- 9) Veroeffentlichung der Footer-Dokumente
--    DE als Hauptsprache; EN-Locales (wo vorhanden) werden mitveroeffentlicht.
--    About ist ausgenommen (siehe oben). Es gilt weiterhin:
--    ACHTUNG - Platzhalter ([Strasse], [PLZ], [Stadt], [BIN], [Datum], [Direktor])
--    sind noch nicht durch echte Firmendaten ersetzt. Vor finalem Go-Live
--    sowie nach Anwaltspruefung (KZ + EU/DSGVO) ergaenzen.
-- -----------------------------------------------------
UPDATE legal.legal_document_versions v
SET status = 'published'::legal.document_status,
    is_current = true,
    published_at = now(),
    effective_from = current_date,
    updated_at = now()
FROM legal.legal_documents d
WHERE v.legal_document_id = d.id
  AND v.version_label = 'v0-draft-2026-06'
  AND d.jurisdiction_code IN ('DE','KZ')
  AND d.document_kind IN ('legal_notice','privacy_notice','terms','licenses','accessibility','security');

UPDATE legal.legal_document_locales l
SET status = 'published'::legal.document_status,
    updated_at = now()
FROM legal.legal_document_versions v
JOIN legal.legal_documents d ON d.id = v.legal_document_id
WHERE l.legal_document_version_id = v.id
  AND v.version_label = 'v0-draft-2026-06'
  AND d.jurisdiction_code IN ('DE','KZ')
  AND d.document_kind IN ('legal_notice','privacy_notice','terms','licenses','accessibility','security');
