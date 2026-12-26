-- =====================================================
-- Legal: Lizenzen bereinigen (n8n -> Node-RED), Aufbau vereinfachen
-- =====================================================

-- 1) Lizenz-Text: keine Markdown-Tabellen mehr (werden als UI-Tabelle gerendert)
UPDATE legal.legal_document_locales l
SET
  content_markdown = $md$# Lizenzen und Third-Party-Hinweise

EasyERP wird ausschließlich On-Premises betrieben und nutzt Open-Source-Software. Die verwendeten Komponenten mit Versionen und Lizenzhinweisen sind in den nachfolgenden Tabellen aufgeführt.

**EasyERP** selbst ist proprietäre Software von Example Company LLP. Nutzung nur gemäß Nutzungsbedingungen und Lizenzvereinbarung.
$md$,
  updated_at = now()
FROM legal.legal_document_versions v
JOIN legal.legal_documents d ON d.id = v.legal_document_id
WHERE l.legal_document_version_id = v.id
  AND d.document_kind = 'licenses'
  AND l.locale = 'de'
  AND v.is_current = true;

-- 2) n8n aus Third-Party-Notices entfernen, Node-RED eintragen
DELETE FROM legal.third_party_notices
WHERE package_name = 'n8n';

INSERT INTO legal.third_party_notices (
  package_name, package_version, license_name, source_url, source_type, notice_text, sort_order
)
SELECT
  'node-red',
  '4.1.0',
  'Apache-2.0',
  'https://nodered.org/about/',
  'docker',
  'Optionale On-Premises-Workflow-Engine für interne Automationen.',
  240
WHERE NOT EXISTS (
  SELECT 1 FROM legal.third_party_notices x WHERE x.package_name = 'node-red'
);

-- 3) Rechtstexte: n8n durch Node-RED ersetzen (Datenschutz, Sicherheit, About)
UPDATE legal.legal_document_locales l
SET
  content_markdown = replace(
    replace(
      replace(
        replace(
          replace(
            l.content_markdown,
            'Automations-Baustein (n8n)',
            'Automations-Baustein (Node-RED)'
          ),
          '### 4.8 Optional: Workflow-Automation (n8n)',
          '### 4.8 Optional: Workflow-Automation (Node-RED)'
        ),
        'Bei aktiviertem **n8n**-Baustein werden Workflow-Konfigurationen und Ausführungsdaten in einem eigenen lokalen Datenbankschema gespeichert (eigene Least-Privilege-Datenbankrolle `n8n_automation`). n8n läuft On-Premises und ist nur über den anwendungseigenen Reverse-Proxy erreichbar; ein Internetzugang ist nicht erforderlich.',
        'Bei aktiviertem **Node-RED**-Baustein werden Workflow-Konfigurationen und Ausführungsdaten lokal im Docker-Container gespeichert. Node-RED läuft On-Premises und ist nur über den anwendungseigenen Reverse-Proxy erreichbar; ein Internetzugang ist nicht erforderlich.'
      ),
      '| n8n (optional) | Workflow-Automation | lokal (On-Premises) |',
      '| Node-RED (optional) | Workflow-Automation | lokal (On-Premises) |'
    ),
    '- Optionaler n8n-Baustein nur an Loopback gebunden; Zugriff ausschließlich über den anwendungseigenen Reverse-Proxy
- Eigene Least-Privilege-Datenbankrolle `n8n_automation` mit separatem Schema für Automationen',
    '- Optionaler Node-RED-Baustein nur an Loopback gebunden; Zugriff ausschließlich über den anwendungseigenen Reverse-Proxy
- Workflow-Daten werden lokal im Node-RED-Container gehalten'
  ),
  updated_at = now()
FROM legal.legal_document_versions v
WHERE l.legal_document_version_id = v.id
  AND v.is_current = true
  AND l.content_markdown LIKE '%n8n%';

-- EN-Locales (privacy/terms) — gleiche Tabellenzeile
UPDATE legal.legal_document_locales l
SET
  content_markdown = replace(
    replace(
      replace(
        l.content_markdown,
        '### 4.8 Optional workflow automation (n8n)',
        '### 4.8 Optional workflow automation (Node-RED)'
      ),
      'When the **n8n** building block is enabled, workflow configurations and execution data are stored in a dedicated local database schema (with its own least-privilege database role `n8n_automation`). n8n runs on-premises and is only reachable through the application''s own reverse proxy; internet access is not required.',
      'When the **Node-RED** building block is enabled, workflow configurations and execution data are stored locally in the Docker container. Node-RED runs on-premises and is only reachable through the application''s own reverse proxy; internet access is not required.'
    ),
    '| n8n (optional) | Workflow automation | local (on-premises) |',
    '| Node-RED (optional) | Workflow automation | local (on-premises) |'
  ),
  updated_at = now()
FROM legal.legal_document_versions v
WHERE l.legal_document_version_id = v.id
  AND v.is_current = true
  AND l.locale = 'en'
  AND l.content_markdown LIKE '%n8n%';
