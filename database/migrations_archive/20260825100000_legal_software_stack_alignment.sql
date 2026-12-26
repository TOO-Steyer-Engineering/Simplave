-- =====================================================
-- Legal: Datenschutz/About/Lizenzen an den Softwarestand 2026-08 angleichen
-- - Empfänger/Auftragsverarbeiter zweispaltig wie Zwecke/Rechtsgrundlagen
-- - fehlende On-Premises-Komponenten (oCIS, Caddy, Mail, Ollama, GenOffice, OCR)
-- - Third-Party-Notices für neue Laufzeit- und UI-Komponenten
-- =====================================================

DO $legal$
DECLARE
  c_privacy_de text;
  c_privacy_en text;
  c_privacy_ru text;
  c_about_de text;
  c_about_ru text;
  c_security_de text;
  c_security_ru text;
BEGIN

c_privacy_de := $md$# Datenschutzerklärung

Stand: 25. August 2026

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
Vom Mandanten eingegebene Daten in den Modulen Finanzen (inkl. Belegscan), HR, CRM, Projekte, Aufgaben, Notizen, Dokumente, Dateiablage, Office, Mail und Kalender (z. B. Namen, Adressen, Vertrags-, Abrechnungs- und Kommunikationsdaten).

### 4.3 Technische Daten
Server-Logdaten (IP-Adresse, Zeitstempel, Browser), Sicherheitsereignisse.

### 4.4 Zahlungsdaten (Lizenzabrechnung)
Bei Erwerb oder Verlängerung einer EasyERP-Lizenz: Abwicklung über **Freedom Pay** (ТОО Freedom Pay, Kasachstan). Wir speichern Transaktionsreferenzen und Abrechnungsstatus; **keine vollständigen Kartendaten** auf unserer Infrastruktur (Kartenverarbeitung erfolgt beim zertifizierten Zahlungsdienstleister). Dies betrifft ausschließlich Lizenzzahlungen, nicht die im ERP-Finanzmodul vom Mandanten erfassten Zahlungen.

### 4.5 E-Mail
System-E-Mails (z. B. Einladungen) können über **Resend** oder einen vom Mandanten konfigurierten SMTP-Anbieter versendet werden. Das optionale **Mail-Modul** holt und sendet Mandanten-Postfächer über den lokalen Mail-Service (IMAP/SMTP oder optional OAuth bei Microsoft 365/Google). Die Inhalte bleiben in der On-Premises-Umgebung, außer der Mandant verbindet ein externes Postfach.

### 4.6 Passwort-Sicherheit
Optionaler Abgleich gegen **Have I Been Pwned** (nur SHA-1-Präfix, k-Anonymity). In On-Premises-Umgebungen ohne Internetzugang wird dieser Check übersprungen.

### 4.7 Optional: KI-Assistent
Bei aktiviertem **Ollama**-Modus werden Anfragen ausschließlich lokal verarbeitet; keine Übermittlung an externe KI-Dienste.

### 4.8 Optional: Workflow-Automation (Node-RED)
Bei aktiviertem **Node-RED**-Baustein werden Workflow-Konfigurationen und Ausführungsdaten lokal im Docker-Container gespeichert. Node-RED läuft On-Premises und ist nur über den anwendungseigenen Reverse-Proxy erreichbar; ein Internetzugang ist nicht erforderlich.

### 4.9 Dateiablage (oCIS)
Bei aktivierter Dateiablage speichert **ownCloud Infinite Scale (oCIS)** Dateien lokal im Docker-Netz. Es findet keine Übermittlung an eine ownCloud-Cloud statt.

### 4.10 Office-Editoren (GenOffice)
Die optionalen Office-Editoren (**GenOffice**) laufen im Browser auf der EasyERP-Instanz. Dateien werden in der lokalen Dokumenten- bzw. Dateiablage gespeichert.

### 4.11 Belegscan (OCR)
Der optionale Belegscan nutzt **Tesseract OCR** und **Poppler** lokal auf dem Host. Es wird keine Cloud-OCR eingesetzt.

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

| Komponente | Betrieb |
|---|---|
| PostgreSQL (Datenbank) | lokal (On-Premises) |
| GoTrue (Authentifizierung) | lokal (On-Premises) |
| PostgREST (REST-API-Schicht) | lokal (On-Premises) |
| Storage API (Dokumenten- und Objektablage) | lokal (On-Premises) |
| oCIS / ownCloud Infinite Scale (Dateiablage) | lokal (On-Premises) |
| Caddy (Reverse-Proxy, TLS) | lokal (On-Premises) |
| Mail-Service (E-Mail und Kalender) | lokal (On-Premises) |
| Node-RED (optional, Workflow-Automation) | lokal (On-Premises) |
| Ollama (optional, KI-Assistent) | lokal (On-Premises) |
| GenOffice (optional, Office-Editoren) | lokal (On-Premises) |
| Tesseract OCR / Poppler (optional, Belegscan) | lokal (On-Premises) |

Externe Dienste werden nur bei expliziter Konfiguration genutzt:

| Dienst | Standort |
|---|---|
| Freedom Pay (ТОО Freedom Pay) — Lizenz- und Abonnementabrechnung | Kasachstan |
| Resend oder Mandanten-SMTP — Transaktions-E-Mails | gemäß Vertrag |
| Have I Been Pwned (optional) — Passwort-Leak-Check (k-Anonymity) | extern |
| Microsoft 365 / Google (optional) — Mail-OAuth, nur bei Anbindung eines Mandanten-Postfachs | gemäß Konto |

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

Last updated: 25 August 2026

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
Data entered by the tenant in the Finance (including receipt scan), HR, CRM, Projects, Tasks, Notes, Documents, Files, Office, Mail and Calendar modules (e.g. names, addresses, contract, billing and communication data).

### 4.3 Technical data
Server log data (IP address, timestamp, browser), security events.

### 4.4 Payment data (license billing)
For the purchase or renewal of an EasyERP license: processed via **Freedom Pay** (Freedom Pay LLP, Kazakhstan). We store transaction references and billing status; **no full card data** on our infrastructure (card processing takes place at the certified payment service provider). This concerns license payments only, not the payments entered by the tenant in the ERP finance module.

### 4.5 E-mail
System e-mails (e.g. invitations) may be sent via **Resend** or an SMTP provider configured by the tenant. The optional **mail module** fetches and sends tenant mailboxes via the local mail service (IMAP/SMTP or optional OAuth with Microsoft 365/Google). Content remains in the on-premises environment unless the tenant connects an external mailbox.

### 4.6 Password security
Optional check against **Have I Been Pwned** (SHA-1 prefix only, k-anonymity). In on-premises environments without internet access this check is skipped.

### 4.7 Optional AI assistant
When the **Ollama** mode is enabled, requests are processed strictly locally; no transfer to external AI services.

### 4.8 Optional workflow automation (Node-RED)
When the **Node-RED** building block is enabled, workflow configurations and execution data are stored locally in the Docker container. Node-RED runs on-premises and is only reachable through the application's own reverse proxy; internet access is not required.

### 4.9 File storage (oCIS)
When file storage is enabled, **ownCloud Infinite Scale (oCIS)** stores files locally in the Docker network. There is no transfer to an ownCloud cloud.

### 4.10 Office editors (GenOffice)
The optional office editors (**GenOffice**) run in the browser on the EasyERP instance. Files are stored in the local documents or file storage.

### 4.11 Receipt scan (OCR)
The optional receipt scan uses **Tesseract OCR** and **Poppler** locally on the host. No cloud OCR is used.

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

| Component | Operation |
|---|---|
| PostgreSQL (database) | local (on-premises) |
| GoTrue (authentication) | local (on-premises) |
| PostgREST (REST API layer) | local (on-premises) |
| Storage API (document and object storage) | local (on-premises) |
| oCIS / ownCloud Infinite Scale (file storage) | local (on-premises) |
| Caddy (reverse proxy, TLS) | local (on-premises) |
| Mail service (e-mail and calendar) | local (on-premises) |
| Node-RED (optional, workflow automation) | local (on-premises) |
| Ollama (optional, AI assistant) | local (on-premises) |
| GenOffice (optional, office editors) | local (on-premises) |
| Tesseract OCR / Poppler (optional, receipt scan) | local (on-premises) |

External services are used only on explicit configuration:

| Service | Location |
|---|---|
| Freedom Pay (Freedom Pay LLP) — license and subscription billing | Kazakhstan |
| Resend or tenant SMTP — transactional e-mails | per contract |
| Have I Been Pwned (optional) — password leak check (k-anonymity) | external |
| Microsoft 365 / Google (optional) — mail OAuth, only when a tenant mailbox is connected | per account |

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

c_privacy_ru := $md$# Политика конфиденциальности

Дата: 25 августа 2026 г.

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
Данные, вводимые арендатором в модулях «Финансы» (включая сканирование документов), HR, CRM, «Проекты», «Задачи», «Заметки», «Документы», «Файлы», Office, «Почта» и «Календарь».

### 4.3 Технические данные
Серверные логи (IP-адрес, время, браузер), события безопасности.

### 4.4 Платёжные данные (лицензирование)
При покупке или продлении лицензии EasyERP — через **Freedom Pay** (ТОО Freedom Pay, Казахстан). Мы храним ссылки на транзакции и статус оплаты; **полные данные карт** на нашей инфраструктуре не хранятся.

### 4.5 Отправка e-mail
Системные письма могут отправляться через **Resend** или SMTP, настроенный арендатором. Опциональный почтовый модуль обрабатывает ящики арендатора через локальный mail-service (IMAP/SMTP или OAuth Microsoft 365/Google).

### 4.6 Безопасность паролей
Опциональная проверка через **Have I Been Pwned** (только префикс SHA-1, k-anonymity). В средах без интернета проверка пропускается.

### 4.7 Опционально: ИИ-ассистент
В режиме **Ollama** запросы обрабатываются локально; передача внешним ИИ-сервисам не осуществляется.

### 4.8 Опционально: автоматизация (Node-RED)
При включённом **Node-RED** конфигурации и данные выполнения хранятся локально в Docker-контейнере. Доступ только через reverse-proxy приложения; интернет не требуется.

### 4.9 Файловое хранилище (oCIS)
При включённом модуле файлов **ownCloud Infinite Scale (oCIS)** хранит файлы локально. Передачи в облако ownCloud нет.

### 4.10 Офисные редакторы (GenOffice)
Опциональные редакторы **GenOffice** работают в браузере на экземпляре EasyERP; файлы сохраняются в локальном хранилище.

### 4.11 Сканирование документов (OCR)
Опциональный Belegscan использует **Tesseract OCR** и **Poppler** локально. Облачное OCR не применяется.

## 5. Сроки хранения

- Учётные данные: срок договора + установленные законом сроки
- Данные арендатора: по договору и политике удаления арендатора
- Логи: 90 дней, если более длительное хранение не требуется

## 6. Получатели / обработчики

EasyERP работает On-Premises; следующие компоненты размещаются на инфраструктуре оператора/заказчика и **не** передают данные в облачный сервис:

| Компонент | Эксплуатация |
|---|---|
| PostgreSQL (база данных) | локально (On-Premises) |
| GoTrue (аутентификация) | локально (On-Premises) |
| PostgREST (REST API) | локально (On-Premises) |
| Storage API (документы и объекты) | локально (On-Premises) |
| oCIS / ownCloud Infinite Scale (файлы) | локально (On-Premises) |
| Caddy (reverse-proxy, TLS) | локально (On-Premises) |
| Mail-Service (почта и календарь) | локально (On-Premises) |
| Node-RED (опционально, автоматизация) | локально (On-Premises) |
| Ollama (опционально, ИИ) | локально (On-Premises) |
| GenOffice (опционально, офисные редакторы) | локально (On-Premises) |
| Tesseract OCR / Poppler (опционально, Belegscan) | локально (On-Premises) |

Внешние сервисы используются только при явной настройке:

| Сервис | Расположение |
|---|---|
| Freedom Pay (ТОО Freedom Pay) — оплата лицензий | Казахстан |
| Resend или SMTP арендатора — транзакционные письма | по договору |
| Have I Been Pwned (опционально) — проверка утечек паролей | внешний |
| Microsoft 365 / Google (опционально) — Mail-OAuth при подключении ящика арендатора | по учётной записи |

## 7. Права субъектов данных

В соответствии с Законом РК «О персональных данных и их защите» (№ 94-V): доступ, исправление, удаление. Запросы: office@example.com

## 8. Cookie

EasyERP использует технически необходимые cookie/сессии для аутентификации. Рекламные и tracking-cookie поставщиком платформы не используются.

## 9. Безопасность

HTTPS, изоляция арендаторов (Row-Level Security), опциональная MFA, принцип минимальных привилегий.

## 10. Изменения

Мы можем обновлять политику. Существенные изменения сообщаются в приложении; при необходимости повторного согласия используется система принятия условий.
$md$;

c_about_de := $md$# Über EasyERP

**EasyERP** ist eine webbasierte ERP-Plattform von **Example Company LLP** (Republik Kasachstan). Die Software bündelt zentrale Unternehmensprozesse in einer Anwendung:

- **Finanzen** — Kunden, Lieferanten, Angebote, Aufträge, Rechnungen, Zahlungen, Belegscan
- **Personal (HR)** — Mitarbeiter, Verträge, Zeiterfassung, Gehalt, Recruiting
- **CRM** — Leads und Opportunities
- **Projekte & Planung** — Projektsteuerung, Kalender, Termine
- **Aufgaben** — Aufgaben und Zuweisungen
- **Notizen** — Notizbuch mit Verknüpfungen
- **Dokumente & Dateien** — zentrale Ablage, Dateiablage (oCIS), Office-Editoren
- **Mail** — E-Mail, Kalender, Signaturen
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

c_about_ru := $md$# О EasyERP

**EasyERP** — веб-платформа ERP от **ТОО «Example Company»** (Республика Казахстан). Программа объединяет ключевые бизнес-процессы в одном приложении:

- **Финансы** — клиенты, поставщики, предложения, заказы, счета, платежи, сканирование документов
- **Персонал (HR)** — сотрудники, договоры, учёт времени, зарплата, рекрутинг
- **CRM** — лиды и сделки
- **Проекты и планирование** — управление проектами, календарь, встречи
- **Задачи** — задачи и назначения
- **Заметки** — блокнот со связями
- **Документы и файлы** — централизованное хранение, файловое хранилище (oCIS), офисные редакторы
- **Почта** — e-mail, календарь, подписи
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

c_security_de := $md$# Sicherheit

## Unser Ansatz

EasyERP ist mandantenfähig mit **Row-Level Security**, rollenbasierter Zugriffskontrolle und optionaler **Multi-Faktor-Authentifizierung (MFA)**.

## Architektur (Kurz)

- HTTPS für alle Verbindungen
- On-Premises-Betrieb: Datenbank standardmäßig nicht öffentlich erreichbar (Loopback-Bindung)
- Service-Role-Keys nur serverseitig
- oCIS-Dateiablage nur im internen Docker-Netz; Browserzugriff ausschließlich über `/api/files/*`
- Mail-Service On-Premises (IMAP/SMTP bzw. optional OAuth)
- Optionaler Node-RED-Baustein nur an Loopback gebunden; Zugriff ausschließlich über den anwendungseigenen Reverse-Proxy
- Workflow-Daten werden lokal im Node-RED-Container gehalten
- Optionaler Belegscan (Tesseract/Poppler) nur lokal auf dem Host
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

c_security_ru := $md$# Безопасность

## Наш подход

EasyERP — мультитенантная система с **Row-Level Security**, ролевым доступом и опциональной **многофакторной аутентификацией (MFA)**.

## Архитектура (кратко)

- HTTPS для всех соединений
- On-Premises: база данных по умолчанию недоступна извне (loopback)
- Service-Role-ключи только на сервере
- Файловое хранилище oCIS только во внутренней Docker-сети; доступ браузера исключительно через `/api/files/*`
- Mail-Service On-Premises (IMAP/SMTP или опциональный OAuth)
- Node-RED только на loopback; доступ через reverse-proxy приложения
- Данные workflows хранятся локально в контейнере Node-RED
- Опциональный Belegscan (Tesseract/Poppler) только локально
- Парольная политика: мин. 12 символов, опционально HIBP

## Сообщение об уязвимостях

Конфиденциально: **office@example.com**

Подтверждение обычно в течение 48–72 часов.

## Bug Bounty

Публичная программа bug bounty отсутствует.

## Инциденты

При инцидентах уведомляем затронутых заказчиков и, при необходимости, надзорные органы согласно применимому праву.
$md$;

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_privacy_de, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'privacy_notice'
    AND l.locale = 'de';

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_privacy_en, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'privacy_notice'
    AND l.locale = 'en';

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_privacy_ru, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'privacy_notice'
    AND l.locale = 'ru';

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_about_de, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'about'
    AND l.locale = 'de';

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_about_ru, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'about'
    AND l.locale = 'ru';

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_security_de, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'security'
    AND l.locale = 'de';

  UPDATE legal.legal_document_locales l
  SET content_markdown = c_security_ru, updated_at = now()
  FROM legal.legal_document_versions v
  JOIN legal.legal_documents d ON d.id = v.legal_document_id
  WHERE l.legal_document_version_id = v.id
    AND v.is_current = true
    AND d.document_kind = 'security'
    AND l.locale = 'ru';
END
$legal$;

-- -----------------------------------------------------
-- Third-Party-Notices: neue Komponenten, bestehende Kernpakete bleiben
-- -----------------------------------------------------
INSERT INTO legal.third_party_notices (
  package_name, package_version, license_name, source_url, source_type, notice_text, sort_order
)
SELECT t.package_name, t.package_version, t.license_name, t.source_url, t.source_type, t.notice_text, t.sort_order
FROM (VALUES
  ('@blocksuite/store', '0.19.5', 'MPL-2.0',     'https://github.com/toeverything/blocksuite',           'npm',    'Editor-Kern für das Notizbuch.',                                                                 170),
  ('@tiptap/core',      '3.27.3', 'MIT',         'https://github.com/ueberdosis/tiptap',                 'npm',    'Rich-Text-Editor in Formularen und Mail.',                                                       175),
  ('gridstack',         '13.2.0', 'MIT',         'https://github.com/gridstack/gridstack.js',            'npm',    'Dashboard-Raster.',                                                                              180),
  ('antd',              '6.4.5',  'MIT',         'https://github.com/ant-design/ant-design',             'npm',    'UI-Komponenten in ausgewählten Oberflächen.',                                                    185),
  ('pdfjs-dist',        '4.10.38','Apache-2.0',  'https://github.com/mozilla/pdf.js',                    'npm',    'PDF-Anzeige in der Anwendung.',                                                                  190),
  ('yjs',               '13.6.32','MIT',         'https://github.com/yjs/yjs',                           'npm',    'CRDT-Schicht für den Notiz-Editor.',                                                             195),
  ('xlsx',              '0.18.5', 'Apache-2.0',  'https://github.com/SheetJS/sheetjs',                   'npm',    'Tabellenimport und -export.',                                                                    198),
  ('ocis',              '8.2.0',  'Apache-2.0',  'https://github.com/owncloud/ocis',                     'docker', 'On-Premises-Dateiablage (ownCloud Infinite Scale).',                                             250),
  ('caddy',             '2',      'Apache-2.0',  'https://github.com/caddyserver/caddy',                 'docker', 'Reverse-Proxy und TLS-Terminierung in der Betriebsumgebung.',                                    260),
  ('ollama',            NULL::text, 'MIT',       'https://github.com/ollama/ollama',                     'docker', 'Optionaler lokaler KI-Assistent; kein Cloud-Modellzwang.',                                       270),
  ('tesseract-ocr',     '5',      'Apache-2.0',  'https://github.com/tesseract-ocr/tesseract',           'other',  'Optionale lokale Texterkennung für den Belegscan.',                                              280),
  ('poppler-utils',     NULL::text, 'GPL-2.0-or-later', 'https://poppler.freedesktop.org/',              'other',  'Optionale lokale PDF-Rasterung für den Belegscan (separater Host-Prozess, keine Einbettung).',   290),
  ('genoffice',         NULL::text, 'Apache-2.0', 'https://github.com/genspark-ai/genoffice',            'other',  'Optionale Office-Editoren (Text, Tabellen, Folien) als On-Premises-Bundle.',                     300)
) AS t(package_name, package_version, license_name, source_url, source_type, notice_text, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM legal.third_party_notices x WHERE x.package_name = t.package_name
);
