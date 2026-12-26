-- =====================================================
-- LEGAL: Firmendaten Example Company LLP vervollständigen
-- Ersetzt Platzhalter in Publisher-Profil und Footer-Rechtstexten.
-- Version: v1-2026-07-21 (DE + KZ, Dual-Track)
-- =====================================================

-- -----------------------------------------------------
-- 1) Herstellerprofil (system_publishers)
-- -----------------------------------------------------
UPDATE legal.system_publishers
SET
  legal_name = 'Example Company LLP',
  brand_name = 'EasyERP',
  legal_form = 'TOO (Товарищество с ограниченной ответственностью)',
  street = 'Musterstraße 1',
  postal_code = '10115',
  city = 'Musterstadt',
  country_code = 'KZ',
  contact_phone = '+49 30 1234567',
  contact_email = 'office@example.com',
  support_email = 'office@example.com',
  security_email = 'office@example.com',
  website_url = 'https://example.com',
  managing_directors = '["Max Mustermann"]'::jsonb,
  commercial_register_name = 'Nationales Register der Geschäftsidentifikationsnummern (BIN), Republik Kasachstan',
  commercial_register_number = '000000000000',
  vat_id = NULL,
  updated_at = now()
WHERE code = 'easy_erp';

-- -----------------------------------------------------
-- 2) Helper: Draft-Version + Locale (idempotent)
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
       'Firmendaten Example Company LLP – Platzhalter ersetzt (Max Mustermann, BIN, Adresse Musterstadt, Bankverbindung)')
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
-- 3) About vor dem Seed aktivieren (sonst überspringt der Helper inaktive Docs)
-- -----------------------------------------------------
UPDATE legal.legal_documents
SET is_active = true, updated_at = now()
WHERE document_kind = 'about'
  AND jurisdiction_code IN ('DE', 'KZ');

-- -----------------------------------------------------
-- 4) Vollständige Inhalte (DE/EN + KZ mit RU)
-- -----------------------------------------------------
DO $seed$
DECLARE
  v_label text := 'v1-2026-07-21';
  c_about_de text;
  c_about_ru text;
  c_imprint_de text;
  c_imprint_en text;
  c_imprint_ru text;
  c_privacy_de text;
  c_privacy_en text;
  c_privacy_ru text;
  c_terms_de text;
  c_terms_en text;
  c_terms_ru text;
  c_licenses_de text;
  c_licenses_ru text;
  c_accessibility_de text;
  c_accessibility_ru text;
  c_security_de text;
  c_security_ru text;
BEGIN
c_about_de := $md$# Über EasyERP

**EasyERP** ist eine webbasierte ERP-Plattform von **Example Company LLP** (Republik Kasachstan). Die Software bündelt zentrale Unternehmensprozesse in einer Anwendung:

- **Finanzen** — Kunden, Lieferanten, Angebote, Aufträge, Rechnungen, Zahlungen
- **Personal (HR)** — Mitarbeiter, Verträge, Zeiterfassung, Gehalt, Recruiting
- **Projekte & Planung** — Projektsteuerung, Kalender, Termine
- **Dokumente** — zentrale Dokumentenverwaltung und Anhänge
- **Einstellungen** — Mandanten, Module, Integrationen, Sicherheit (inkl. MFA)

EasyERP wird **ausschließlich On-Premises** betrieben — auf der Infrastruktur des Kunden oder in einer dedizierten Umgebung des Anbieters. Ein optionaler **Automations-Baustein (Node-RED)** ermöglicht Workflows wie Mahnungen, wiederkehrende Rechnungen oder Vertragsfrist-Erinnerungen. Ein optionaler **KI-Assistent** kann vollständig lokal (Ollama) betrieben werden.

## Anbieter

Example Company LLP
Microdistrict Musterstraße 1, Büro 33
10115 Musterstadt, Musterstadt G.A.
Republik Kasachstan

**Geschäftsführung:** Max Mustermann
**Telefon:** +49 30 1234567
**Support:** office@example.com
**Website:** https://example.com
$md$;

c_imprint_de := $md$# Impressum / Anbieterangaben

## Diensteanbieter

**Example Company LLP** (ТОО «Example Company»)
Rechtsform: Товарищество с ограниченной ответственностью (TOO)

Microdistrict Musterstraße 1, Büro 33
10115 Musterstadt, Musterstadt G.A.
Republik Kasachstan

## Registrierung

Handelsregister / Register: Nationales Register der Geschäftsidentifikationsnummern (BIN), Republik Kasachstan
Registernummer / BIN: 000000000000
Steuernummer / USt-ID: entfällt — in Kasachstan gilt die BIN als einheitliche Kennnummer (One-Number-Policy)

## Vertretungsberechtigt

Max Mustermann (Direktor)

## Kontakt

E-Mail: office@example.com
Telefon: +49 30 1234567
Website: https://example.com

## Bankverbindung

**Kontoinhaber:** Example Company LLP

**Bank:** Kaspi Bank JSC
SWIFT/BIC: CASPKZKA
IBAN: KZ000000000000000000

**Korrespondenzbank:** Raiffeisen Zentralbank Österreich AG, Wien, Österreich
SWIFT/BIC: RZBAATWW
Konto: 000-00.000.000

## Verantwortlich für den Inhalt (EU-Nutzer, § 18 Abs. 2 MStV)

Max Mustermann
Microdistrict Musterstraße 1, Büro 33
10115 Musterstadt, Musterstadt G.A.
Republik Kasachstan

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

Musterstraße 1
10115 Musterstadt, Musterstadt G.A.
Republic of Kazakhstan

## Registration

Register: National Register of Business Identification Numbers (BIN), Republic of Kazakhstan
Registration number / BIN: 000000000000
Tax ID / VAT: not applicable — in Kazakhstan the BIN serves as the unified business identifier (one-number policy)

## Authorised Representative

Max Mustermann (Director)

## Contact

E-mail: office@example.com
Phone: +49 30 1234567
Website: https://example.com

## Bank Details

**Account holder:** Example Company LLP

**Bank:** Kaspi Bank JSC
SWIFT/BIC: CASPKZKA
IBAN: KZ000000000000000000

**Correspondent bank:** Raiffeisen Zentralbank Österreich AG, Vienna, Austria
SWIFT/BIC: RZBAATWW
Account: 000-00.000.000

## Responsible for Content (EU users, § 18(2) German Interstate Media Treaty)

Max Mustermann
Musterstraße 1
10115 Musterstadt, Musterstadt G.A.
Republic of Kazakhstan

## EU Online Dispute Resolution

The European Commission provides a platform for online dispute resolution (ODR):
https://ec.europa.eu/consumers/odr/

We are neither obliged nor willing to participate in dispute resolution proceedings before a consumer arbitration board unless legally required.

## Disclaimer

The content of this website/application has been compiled with care. We assume no liability for its accuracy, completeness or timeliness. Binding information is provided on request.
$md$;

c_privacy_de := $md$# Datenschutzerklärung

Stand: 21. Juli 2026

## 1. Verantwortlicher

Example Company LLP
Microdistrict Musterstraße 1, Büro 33, 10115 Musterstadt, Musterstadt G.A., Republik Kasachstan
E-Mail: office@example.com
Vertretungsberechtigt: Max Mustermann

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

### 4.8 Optional: Workflow-Automation (Node-RED)
Bei aktiviertem **Node-RED**-Baustein werden Workflow-Konfigurationen und Ausführungsdaten lokal im Docker-Container gespeichert. Node-RED läuft On-Premises und ist nur über den anwendungseigenen Reverse-Proxy erreichbar; ein Internetzugang ist nicht erforderlich.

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
- Logs: 90 Tage, sofern nicht längere Aufbewahrung erforderlich

## 7. Empfänger / Auftragsverarbeiter

EasyERP wird On-Premises betrieben; die folgenden Komponenten laufen auf der Infrastruktur des Betreibers/Kunden und übermitteln Daten **nicht** an einen Cloud-Dienst:

| Komponente | Funktion | Betrieb |
|---|---|---|
| PostgreSQL | Datenbank | lokal (On-Premises) |
| GoTrue | Authentifizierung | lokal (On-Premises) |
| PostgREST | REST-API-Schicht | lokal (On-Premises) |
| Storage API | Dateispeicher | lokal (On-Premises) |
| Node-RED (optional) | Workflow-Automation | lokal (On-Premises) |

Externe Dienste werden nur bei expliziter Konfiguration genutzt:

| Dienst | Anbieter | Zweck | Standort |
|---|---|---|---|
| Zahlung (Lizenz) | Freedom Pay (ТОО Freedom Pay) | Lizenz- und Abonnementabrechnung | Kasachstan |
| E-Mail | Resend (optional) oder Mandanten-SMTP | Transaktions-E-Mails | gemäß Vertrag |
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

Last updated: July 21, 2026

## 1. Controller

Example Company LLP
Musterstraße 1, 10115 Musterstadt, Musterstadt G.A., Republic of Kazakhstan
E-mail: office@example.com
Authorised representative: Max Mustermann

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

### 4.8 Optional workflow automation (Node-RED)
When the **Node-RED** building block is enabled, workflow configurations and execution data are stored locally in the Docker container. Node-RED runs on-premises and is only reachable through the application's own reverse proxy; internet access is not required.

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
- Logs: 90 days, unless longer retention is required

## 7. Recipients / Processors

EasyERP is operated on-premises; the following components run on the operator's/customer's infrastructure and do **not** transmit data to a cloud service:

| Component | Function | Operation |
|---|---|---|
| PostgreSQL | Database | local (on-premises) |
| GoTrue | Authentication | local (on-premises) |
| PostgREST | REST API layer | local (on-premises) |
| Storage API | File storage | local (on-premises) |
| Node-RED (optional) | Workflow automation | local (on-premises) |

External services are used only on explicit configuration:

| Service | Provider | Purpose | Location |
|---|---|---|---|
| Payment (license) | Freedom Pay (Freedom Pay LLP) | License and subscription billing | Kazakhstan |
| E-mail | Resend (optional) or tenant SMTP | Transactional e-mails | per contract |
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

Stand: 21. Juli 2026

## 1. Vertragspartner

Anbieter: Example Company LLP, Microdistrict Musterstraße 1, Büro 33, 10115 Musterstadt, Musterstadt G.A., Republik Kasachstan („Anbieter"), vertreten durch Max Mustermann.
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

Lizenzgebühren gemäß Preisliste. Abwicklung über **Freedom Pay**, sofern Online-Zahlung vereinbart; alternativ per Rechnung/Überweisung auf das Konto von Example Company LLP bei Kaspi Bank JSC (IBAN KZ000000000000000000) gemäß Lizenzvereinbarung.

## 9. Haftung

Haftung unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper, Gesundheit. Im Übrigen Haftung nur bei Verletzung wesentlicher Vertragspflichten, begrenzt auf vorhersehbaren Schaden. Keine Haftung für Datenverluste, sofern der Kunde keine angemessenen Backups vorgenommen hat.

## 10. Datenschutz

Es gilt die Datenschutzerklärung. Auftragsverarbeitung nach Art. 28 DSGVO auf Anfrage / als Anlage.

## 11. Laufzeit und Kündigung

Vertragslaufzeit gemäß Bestellung bzw. Lizenzvereinbarung. Ordentliche Kündigung mit einer Frist von **3 Monaten** zum Monatsende. Außerordentliche Kündigung bei schwerwiegenden Verstößen.

## 12. Änderungen der Bedingungen

Anbieter kann Bedingungen mit Wirkung für die Zukunft ändern; Nutzer werden informiert und müssen wesentliche Änderungen akzeptieren (in-app).

## 13. Anwendbares Recht

Es gilt das Recht der **Republik Kasachstan**. Gerichtsstand ist **Musterstadt**, Republik Kasachstan.

## 14. Salvatorische Klausel

Unwirksamkeit einzelner Bestimmungen berührt die übrigen nicht.
$md$;

c_terms_en := $md$# Terms of Use

Last updated: July 21, 2026

## 1. Contracting Parties

Provider: Example Company LLP, Musterstraße 1, 10115 Musterstadt, Musterstadt G.A., Republic of Kazakhstan ("Provider"), represented by Max Mustermann.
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

License fees according to the price list. Processed via **Freedom Pay** where online payment is agreed; alternatively by invoice/bank transfer to Example Company LLP at Kaspi Bank JSC (IBAN KZ000000000000000000) according to the license agreement.

## 9. Liability

Unlimited liability for intent and gross negligence and for injury to life, body or health. Otherwise, liability only for breach of material contractual obligations, limited to foreseeable damage. No liability for data loss where the customer has not made appropriate backups.

## 10. Data Protection

The privacy policy applies. Data processing under Art. 28 GDPR on request / as an annex.

## 11. Term and Termination

Contract term according to the order or license agreement. Ordinary termination with **3 months'** notice to the end of a calendar month. Extraordinary termination for serious breaches.

## 12. Changes to the Terms

The provider may amend the terms with future effect; users are informed and must accept material changes (in-app).

## 13. Governing Law

The law of the **Republic of Kazakhstan** applies. Place of jurisdiction is **Musterstadt**, Republic of Kazakhstan.

## 14. Severability

The invalidity of individual provisions does not affect the remaining provisions.
$md$;

c_licenses_de := $md$# Lizenzen und Third-Party-Hinweise

EasyERP wird ausschließlich On-Premises betrieben und nutzt Open-Source-Software. Die verwendeten Komponenten mit Versionen und Lizenzhinweisen sind in den nachfolgenden Tabellen aufgeführt.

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

Stand: 21. Juli 2026
$md$;

c_security_de := $md$# Sicherheit

## Unser Ansatz

EasyERP ist mandantenfähig mit **Row-Level Security**, rollenbasierter Zugriffskontrolle und optionaler **Multi-Faktor-Authentifizierung (MFA)**.

## Architektur (Kurz)

- HTTPS für alle Verbindungen
- On-Premises-Betrieb: Datenbank standardmäßig nicht öffentlich erreichbar (Loopback-Bindung)
- Service-Role-Keys nur serverseitig
- Optionaler Node-RED-Baustein nur an Loopback gebunden; Zugriff ausschließlich über den anwendungseigenen Reverse-Proxy
- Workflow-Daten werden lokal im Node-RED-Container gehalten
- Passwortrichtlinie nach NIST-Empfehlungen (min. 12 Zeichen, optional HIBP-Leak-Check)

## Meldung von Sicherheitslücken (Responsible Disclosure)

Bitte melden Sie Schwachstellen vertraulich an:
**office@example.com**

Bitte geben Sie uns angemessene Zeit zur Behebung, bevor Sie Details öffentlich machen. Wir bestätigen den Eingang in der Regel innerhalb von 48–72 Stunden.

## Kein Bug-Bounty

Derzeit kein öffentliches Bug-Bounty-Programm.

## Datenschutz bei Sicherheitsvorfällen

Im Incident-Fall informieren wir betroffene Kunden und — wo erforderlich — Aufsichtsbehörden gemäß DSGVO Art. 33/34 bzw. kasachischem Recht.
$md$;

c_about_ru := $md$# О EasyERP

**EasyERP** — веб-платформа ERP от **ТОО «Example Company»** (Республика Казахстан). Программа объединяет ключевые бизнес-процессы в одном приложении:

- **Финансы** — клиенты, поставщики, предложения, заказы, счета, платежи
- **Персонал (HR)** — сотрудники, договоры, учёт времени, зарплата, рекрутинг
- **Проекты и планирование** — управление проектами, календарь, встречи
- **Документы** — централизованное хранение документов и вложений
- **Настройки** — арендаторы, модули, интеграции, безопасность (включая MFA)

EasyERP работает **исключительно On-Premises** — на инфраструктуре заказчика или в выделенной среде поставщика. Опциональный **модуль автоматизации (Node-RED)** поддерживает напоминания, повторяющиеся счета и уведомления о сроках договоров. Опциональный **ИИ-ассистент** может работать полностью локально (Ollama).

## Поставщик

ТОО «Example Company»
мкр. Аса, д. 41, кв./офис 33
10115 Мюстерштадт, Мюстерштадтская область
Республика Казахстан

**Директор:** Арнольд Штейер
**Телефон:** +49 30 1234567
**Поддержка:** office@example.com
**Сайт:** https://example.com
$md$;

c_imprint_ru := $md$# Сведения об операторе

## Поставщик услуг

**ТОО «Example Company»**
Организационно-правовая форма: Товарищество с ограниченной ответственностью (ТОО)

мкр. Аса, д. 41, кв./офис 33
10115 Мюстерштадт, Мюстерштадтская область
Республика Казахстан

## Регистрация

Реестр: Национальный реестр бизнес-идентификационных номеров (БИН), Республика Казахстан
Номер БИН: 000000000000
Налоговый номер / НДС: не применяется — в Казахстане БИН является единым идентификатором (политика one-number)

## Уполномоченное лицо

Арнольд Штейер (директор)

## Контакты

E-mail: office@example.com
Телефон: +49 30 1234567
Сайт: https://example.com

## Банковские реквизиты

**Владелец счёта:** ТОО «Example Company»

**Банк:** Kaspi Bank JSC
SWIFT/BIC: CASPKZKA
IBAN: KZ000000000000000000

**Банк-корреспондент:** Raiffeisen Zentralbank Österreich AG, Вена, Австрия
SWIFT/BIC: RZBAATWW
Счёт: 000-00.000.000

## Ответственный за контент

Арнольд Штейер
мкр. Аса, д. 41, кв./офис 33
10115 Мюстерштадт, Мюстерштадтская область
Республика Казахстан

## Отказ от ответственности

Содержание сайта/приложения подготовлено с должной тщательностью. Мы не гарантируем полноту, точность и актуальность. Обязательная информация предоставляется по запросу.
$md$;

c_privacy_ru := $md$# Политика конфиденциальности

Дата: 21 июля 2026 г.

## 1. Оператор персональных данных

ТОО «Example Company»
мкр. Аса, д. 41, кв./офис 33, 10115 Мюстерштадт, Мюстерштадтская область, Республика Казахстан
E-mail: office@example.com
Уполномоченное лицо: Арнольд Штейер

## 2. Предмет

Настоящая политика распространяется на использование программного обеспечения **EasyERP** (веб-приложение), которое работает **исключительно On-Premises** — на инфраструктуре заказчика или в выделенной среде поставщика.

## 3. Модель ролей (B2B)

- **ТОО «Example Company»** — разработчик и лицензиар EasyERP.
- При **On-Premises**-эксплуатации **заказчик (арендатор)** обрабатывает персональные данные своих сотрудников и контрагентов на собственной инфраструктуре и является оператором этих данных.
- ТОО «Example Company» обрабатывает такие данные **только** в рамках поддержки или обслуживания и в этом случае выступает **обработчиком** по договору обработки данных (DPA), если такой договор заключён.

## 4. Какие данные мы обрабатываем

### 4.1 Учётные данные
Адрес e-mail, пароль (хэш), сессионные cookie, профиль (отображаемое имя, язык, тема).

### 4.2 Бизнес-данные арендатора
Данные, вводимые арендатором в модулях «Финансы», «HR», «Проекты», «Документы».

### 4.3 Технические данные
Серверные логи (IP-адрес, время, браузер), события безопасности.

### 4.4 Платёжные данные (лицензирование)
При покупке или продлении лицензии EasyERP — через **Freedom Pay** (ТОО Freedom Pay, Казахстан). Мы храним ссылки на транзакции и статус оплаты; **полные данные карт** на нашей инфраструктуре не хранятся.

### 4.5 Отправка e-mail
Системные письма могут отправляться через **Resend** или SMTP, настроенный арендатором.

### 4.6 Безопасность паролей
Опциональная проверка через **Have I Been Pwned** (только префикс SHA-1, k-anonymity). В средах без интернета проверка пропускается.

### 4.7 Опционально: ИИ-ассистент
В режиме **Ollama** запросы обрабатываются локально; передача внешним ИИ-сервисам не осуществляется.

### 4.8 Опционально: автоматизация (Node-RED)
При включённом **Node-RED** конфигурации и данные выполнения хранятся локально в Docker-контейнере. Доступ только через reverse-proxy приложения; интернет не требуется.

## 5. Сроки хранения

- Учётные данные: срок договора + установленные законом сроки
- Данные арендатора: по договору и политике удаления арендатора
- Логи: 90 дней, если более длительное хранение не требуется

## 6. Получатели / обработчики

EasyERP работает On-Premises; основные компоненты (PostgreSQL, GoTrue, PostgREST, Storage API, Node-RED) размещаются локально.

Внешние сервисы используются только при явной настройке: Freedom Pay (платежи за лицензию), Resend или SMTP арендатора (e-mail), Have I Been Pwned (опционально).

## 7. Права субъектов данных

В соответствии с Законом РК «О персональных данных и их защите» (№ 94-V): доступ, исправление, удаление. Запросы: office@example.com

## 8. Cookie

EasyERP использует технически необходимые cookie/сессии для аутентификации. Рекламные и tracking-cookie поставщиком платформы не используются.

## 9. Безопасность

HTTPS, изоляция арендаторов (Row-Level Security), опциональная MFA, принцип минимальных привилегий.

## 10. Изменения

Мы можем обновлять политику. Существенные изменения сообщаются в приложении; при необходимости повторного согласия используется система принятия условий.
$md$;

c_terms_ru := $md$# Условия использования (лицензионное соглашение)

Дата: 21 июля 2026 г.

## 1. Стороны

Поставщик: ТОО «Example Company», мкр. Аса, д. 41, кв./офис 33, 10115 Мюстерштадт, Мюстерштадтская область, Республика Казахстан («Поставщик»), в лице директора Арнольда Штейера.
Пользователь: зарегистрированное физическое или юридическое лицо («Заказчик» / «Пользователь»).

## 2. Предмет

Предоставление программного обеспечения **EasyERP** как лицензионного **On-Premises**-ПО с модулями согласно выбранному плану (Core / Plus). Эксплуатация на инфраструктуре заказчика или в выделенной среде поставщика.

## 3. Регистрация и доступ

- Доступ только уполномоченным пользователям, созданным арендатором
- Надёжный пароль (не менее 12 символов)
- MFA рекомендуется / доступна опционально
- Передача учётных данных запрещена

## 4. Права использования

Простое непередаваемое право на срок договора. Запрещены reverse engineering, злоупотребление и обход лицензионных ограничений.

## 5. Обязанности заказчика

- Достоверность вводимых данных
- Соблюдение применимого законодательства
- Ответственность за содержание и права доступа внутри арендатора

## 6. Доступность и обслуживание

При On-Premises эксплуатация, доступность, обновления и обслуживание — ответственность оператора (заказчика или согласованной среды). Поставщик предоставляет обновления и поддержку по лицензионному соглашению.

## 7. Поддержка

office@example.com; объём согласно лицензионному соглашению.

## 8. Цены и оплата

Лицензионные платежи по прайс-листу. Через **Freedom Pay** при онлайн-оплате; либо по счёту/переводом на счёт ТОО «Example Company» в Kaspi Bank JSC (IBAN KZ000000000000000000).

## 9. Ответственность

Без ограничений при умысле и грубой неосторожности, а также при вреде жизни и здоровью. В остальном — только за нарушение существенных обязательств, в пределах предсказуемого ущерба. Нет ответственности за потерю данных при отсутствии резервного копирования у заказчика.

## 10. Конфиденциальность

Действует политика конфиденциальности. Обработка по DPA — по запросу.

## 11. Срок и расторжение

Срок по заказу / лицензионному соглашению. Обычное расторжение с уведомлением за **3 месяца** до конца календарного месяца. Внеочередное расторжение при существенных нарушениях.

## 12. Изменение условий

Поставщик может изменять условия с будущей датой; пользователи уведомляются и должны принять существенные изменения в приложении.

## 13. Применимое право

Применяется право **Республики Казахстан**. Место юрисдикции — **Мюстерштадт**, Республика Казахстан.

## 14. Сохранение действительности

Недействительность отдельных положений не затрагивает остальные.
$md$;

c_licenses_ru := $md$# Лицензии и уведомления о стороннем ПО

EasyERP работает исключительно On-Premises и использует программное обеспечение с открытым исходным кодом. Используемые компоненты с версиями и лицензиями приведены в таблицах ниже.

**EasyERP** — проприетарное ПО ТОО «Example Company». Использование только в соответствии с условиями и лицензионным соглашением.
$md$;

c_accessibility_ru := $md$# Заявление о доступности

ТОО «Example Company» стремится сделать **EasyERP** доступным в соответствии с WCAG 2.1 уровня AA.

## Статус соответствия

Приложение использует доступные UI-компоненты (в т.ч. Radix/shadcn с управлением фокусом и ARIA). Полный аудит WCAG ещё не завершён.

## Известные ограничения

- Не все модули проверены на доступность
- Сложные таблицы и диаграммы могут быть неудобны для screen reader
- PDF-экспорт не всегда структурирован

## Обратная связь

Сообщайте о барьерах: office@example.com

Дата: 21 июля 2026 г.
$md$;

c_security_ru := $md$# Безопасность

## Наш подход

EasyERP поддерживает мультитенантность с **Row-Level Security**, ролевым доступом и опциональной **MFA**.

## Архитектура (кратко)

- HTTPS для всех соединений
- On-Premises: БД по умолчанию недоступна извне (loopback)
- Service-role ключи только на сервере
- Node-RED только на loopback; доступ через reverse-proxy приложения
- Парольная политика: мин. 12 символов, опционально HIBP

## Сообщение об уязвимостях

Конфиденциально: **office@example.com**

Подтверждение обычно в течение 48–72 часов.

## Bug Bounty

Публичная программа bug bounty отсутствует.

## Инциденты

При инцидентах уведомляем затронутых заказчиков и, при необходимости, надзорные органы согласно применимому праву.
$md$;

  -- DE-Jurisdiktion: DE + EN
  PERFORM legal.seed_footer_draft_v1('DE', 'about',          v_label, 'de', 'Über EasyERP',                          NULL, c_about_de);
  PERFORM legal.seed_footer_draft_v1('DE', 'legal_notice',   v_label, 'de', 'Impressum / Anbieterangaben',          NULL, c_imprint_de);
  PERFORM legal.seed_footer_draft_v1('DE', 'legal_notice',   v_label, 'en', 'Legal Notice / Provider Information',  NULL, c_imprint_en);
  PERFORM legal.seed_footer_draft_v1('DE', 'privacy_notice', v_label, 'de', 'Datenschutzerklärung',                 NULL, c_privacy_de);
  PERFORM legal.seed_footer_draft_v1('DE', 'privacy_notice', v_label, 'en', 'Privacy Policy',                       NULL, c_privacy_en);
  PERFORM legal.seed_footer_draft_v1('DE', 'terms',          v_label, 'de', 'Nutzungsbedingungen',                  NULL, c_terms_de);
  PERFORM legal.seed_footer_draft_v1('DE', 'terms',          v_label, 'en', 'Terms of Use',                         NULL, c_terms_en);
  PERFORM legal.seed_footer_draft_v1('DE', 'licenses',       v_label, 'de', 'Lizenzen und Third-Party-Hinweise',    NULL, c_licenses_de);
  PERFORM legal.seed_footer_draft_v1('DE', 'accessibility',  v_label, 'de', 'Erklärung zur Barrierefreiheit',       NULL, c_accessibility_de);
  PERFORM legal.seed_footer_draft_v1('DE', 'security',       v_label, 'de', 'Sicherheit',                           NULL, c_security_de);

  -- KZ-Jurisdiktion: RU + DE + EN
  PERFORM legal.seed_footer_draft_v1('KZ', 'about',          v_label, 'ru', 'О EasyERP',                            NULL, c_about_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'about',          v_label, 'de', 'Über EasyERP',                          NULL, c_about_de);
  PERFORM legal.seed_footer_draft_v1('KZ', 'legal_notice',   v_label, 'ru', 'Сведения об операторе',                NULL, c_imprint_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'legal_notice',   v_label, 'de', 'Impressum / Anbieterangaben',          NULL, c_imprint_de);
  PERFORM legal.seed_footer_draft_v1('KZ', 'legal_notice',   v_label, 'en', 'Legal Notice / Provider Information',  NULL, c_imprint_en);
  PERFORM legal.seed_footer_draft_v1('KZ', 'privacy_notice', v_label, 'ru', 'Политика конфиденциальности',        NULL, c_privacy_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'privacy_notice', v_label, 'de', 'Datenschutzerklärung',                 NULL, c_privacy_de);
  PERFORM legal.seed_footer_draft_v1('KZ', 'privacy_notice', v_label, 'en', 'Privacy Policy',                       NULL, c_privacy_en);
  PERFORM legal.seed_footer_draft_v1('KZ', 'terms',          v_label, 'ru', 'Условия использования',                NULL, c_terms_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'terms',          v_label, 'de', 'Nutzungsbedingungen',                  NULL, c_terms_de);
  PERFORM legal.seed_footer_draft_v1('KZ', 'terms',          v_label, 'en', 'Terms of Use',                         NULL, c_terms_en);
  PERFORM legal.seed_footer_draft_v1('KZ', 'licenses',       v_label, 'ru', 'Лицензии и стороннее ПО',              NULL, c_licenses_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'licenses',       v_label, 'de', 'Lizenzen und Third-Party-Hinweise',    NULL, c_licenses_de);
  PERFORM legal.seed_footer_draft_v1('KZ', 'accessibility',  v_label, 'ru', 'Заявление о доступности',              NULL, c_accessibility_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'accessibility',  v_label, 'de', 'Erklärung zur Barrierefreiheit',       NULL, c_accessibility_de);
  PERFORM legal.seed_footer_draft_v1('KZ', 'security',       v_label, 'ru', 'Безопасность',                         NULL, c_security_ru);
  PERFORM legal.seed_footer_draft_v1('KZ', 'security',       v_label, 'de', 'Sicherheit',                           NULL, c_security_de);
END
$seed$;

DROP FUNCTION IF EXISTS legal.seed_footer_draft_v1(text, text, text, text, text, text, text);

-- npm-Pakete ohne source_type korrigieren (Gruppierung Lizenzen-Tabelle)
UPDATE legal.third_party_notices
SET source_type = 'npm', updated_at = now()
WHERE source_type IS NULL
  AND package_name NOT IN ('postgresql', 'postgrest', 'gotrue', 'storage-api', 'node-red', 'n8n');

-- -----------------------------------------------------
-- 5) Alte Version ablösen, neue veröffentlichen
-- -----------------------------------------------------
UPDATE legal.legal_document_versions v
SET is_current = false,
    updated_at = now()
FROM legal.legal_documents d
WHERE v.legal_document_id = d.id
  AND v.version_label = 'v0-draft-2026-06'
  AND d.jurisdiction_code IN ('DE', 'KZ')
  AND d.document_kind IN ('legal_notice', 'privacy_notice', 'terms', 'licenses', 'accessibility', 'security', 'about');

UPDATE legal.legal_document_versions v
SET status = 'published'::legal.document_status,
    is_current = true,
    published_at = now(),
    effective_from = current_date,
    contains_placeholder_content = false,
    updated_at = now()
FROM legal.legal_documents d
WHERE v.legal_document_id = d.id
  AND v.version_label = 'v1-2026-07-21'
  AND d.jurisdiction_code IN ('DE', 'KZ')
  AND d.document_kind IN ('legal_notice', 'privacy_notice', 'terms', 'licenses', 'accessibility', 'security', 'about');

UPDATE legal.legal_document_locales l
SET status = 'published'::legal.document_status,
    updated_at = now()
FROM legal.legal_document_versions v
JOIN legal.legal_documents d ON d.id = v.legal_document_id
WHERE l.legal_document_version_id = v.id
  AND v.version_label = 'v1-2026-07-21'
  AND d.jurisdiction_code IN ('DE', 'KZ')
  AND d.document_kind IN ('legal_notice', 'privacy_notice', 'terms', 'licenses', 'accessibility', 'security', 'about');
