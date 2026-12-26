# Simplave

[![Lizenz: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
![Status: Beta](https://img.shields.io/badge/status-beta-orange.svg)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black.svg)
![Selbst gehostet](https://img.shields.io/badge/self--hosted-yes-green.svg)

[English](README.md) · **Deutsch**

**Open-Source-Bürosoftware für kleine Firmen. Projekte, Zeiterfassung, Finanzen, Personal, Mail
und Dateien in einer Web-App, die auf dem eigenen Server läuft.**

![Simplave: ein Projekt mit seinen Leistungspositionen](docs/screenshots/project.png)

Simplave ist als Bürosoftware eines kleinen Ingenieurbüros entstanden. Wir arbeiten jeden Tag
damit, vom ersten Angebot bis zum Stundennachweis, der auf der Baustelle unterschrieben wird. Jetzt
veröffentlichen wir es, damit andere Firmen es nutzen, selbst betreiben und mit verbessern können.

> **Wir suchen Mitstreiter.** Entwicklerinnen und Entwickler, Buchhaltung, Übersetzer und
> Designerinnen sind willkommen. Siehe [Mitmachen](#mitmachen).

## Ausprobieren

Mit Docker starten zwei Befehle Simplave samt Datenbank auf dem eigenen Rechner:

```bash
git clone https://github.com/TOO-Steyer-Engineering/Simplave.git && cd Simplave
docker compose up --build
```

Danach <http://localhost:3000> öffnen, Firma und Admin-Konto anlegen und umschauen. Der erste Build
dauert 10 bis 20 Minuten, spätere Starts unter einer Minute. Einzelheiten, Einstellungen und Grenzen
stehen in [docs/quickstart.md](docs/quickstart.md) (englisch).

## Für wen

Simplave ist für **kleine Firmen mit etwa 3 bis 50 Leuten** gedacht, die in Projekten arbeiten und
Mitarbeiter unterwegs haben: Ingenieurbüros, Installateure, Handwerk, Dienstleister. Es passt, wenn

- ihr ein Werkzeug für Angebote, Projekte, Stunden, Rechnungen und Personal wollt statt fünf
  einzelner;
- eure Leute ihre Stunden am Handy beim Kunden buchen;
- ihr eure Daten lieber auf dem eigenen Server habt als in einer fremden Cloud;
- ihr selbst oder jemand aus eurem Umfeld einen Linux-Server betreiben kann.

**Nicht** passend ist es für große Firmen, die eine vollständige Produktionsplanung (MRP), Lager an
vielen Standorten oder eine zertifizierte Lohnabrechnung in jedem Land brauchen.

## Screenshots

| | |
|---|---|
| ![Planung](docs/screenshots/planning.png) **Planung** von Leuten und Baustellen nach Woche | ![Meilensteine](docs/screenshots/milestones.png) **Meilensteine** aller Projekte, überfällige markiert |
| ![Rechnungen](docs/screenshots/invoices.png) **Rechnungen** mit Status und Fälligkeit | ![Pipeline](docs/screenshots/pipeline.png) **Vertriebspipeline** vom Lead bis zum Angebot |
| ![Vertriebs-Dashboard](docs/screenshots/sales-dashboard.png) **Vertriebs-Dashboard** mit Abschlussquote und Prognose | ![Mitarbeiter](docs/screenshots/employees.png) **Mitarbeiter** mit Stammdaten, Verträgen und Dokumenten |

Am Handy: der Tag mit Stempeluhr und Terminen, was Aufmerksamkeit braucht, und die Stunden nach
Kalenderwoche.

<p>
<img src="docs/screenshots/mobile-clock.png" width="30%" alt="Stempeln am Handy">
<img src="docs/screenshots/mobile-today.png" width="30%" alt="Heute am Handy">
<img src="docs/screenshots/mobile-timesheet.png" width="30%" alt="Stunden am Handy">
</p>

Die Screenshots zeigen Demodaten.

## Was es kann

- **Projekte:** Kunden, Projekte, Mitglieder, Meilensteine, Budget, Dateien mit internem und
  freigegebenem Bereich und ein Baustellenmodus für Leute unterwegs
- **Zeiterfassung:** Stempeluhr, manuelle Einträge mit Pausen, Wochenansicht nach Kalenderwoche und
  monatliche Stundennachweise als PDF mit Unterschrift von Kunde und Mitarbeiter (mit dem Finger
  gezeichnet oder einmal hinterlegt). Versand per Mail oder über das Teilen-Menü des Handys
- **Vertrieb und Finanzen:** Angebote, Auftragsbestätigungen, Lieferscheine, Rechnungen und
  Gutschriften mit lückenloser Nummerierung, Mahnwesen, Belegerfassung, E-Rechnung (XRechnung /
  ZUGFeRD) und DATEV-Export
- **Partner:** Kunden und Lieferanten mit mehreren Adressen, Bankkonten und Ansprechpartnern;
  Lieferantenbestellungen und Eingangsrechnungen
- **Personal:** Mitarbeiter, Konten und Rollen, Abwesenheiten, Lohnzuschläge und
  Mitarbeiter-Self-Service
- **Mail und Kalender:** IMAP/SMTP- und Microsoft-365-Postfächer, Entwürfe und Anhänge direkt aus
  der App
- **Kommunikation:** interner Chat und Audioanrufe (Anrufe optional, über LiveKit)
- **Dashboards und Automationen:** anpassbare Dashboards und einfache Abläufe
- **Sicherheit:** mandantenfähig, Rechte nach Rollen, Passkeys und Zwei-Faktor-Anmeldung
- **Sprachen:** Deutsch, Englisch, Russisch, Spanisch, Französisch, Italienisch, Niederländisch und
  Polnisch

## Stand

Simplave läuft bei der Firma, aus der es stammt, jeden Tag im Betrieb. Die Hauptabläufe
funktionieren also: Projekte, Stunden, Stundennachweise, Angebote, Rechnungen und Personal. Als
offenes Projekt ist es aber jung:

- die Oberfläche wurde zuerst auf Deutsch gebaut, Texte in anderen Sprachen sind teils noch holprig;
- der Start mit einem Docker-Befehl ist neu und bisher vor allem unter Linux getestet;
- Rechnungen und Steuerhinweise folgen deutscher und kasachischer Praxis. Für andere Länder braucht
  es Leute, die die Regeln dort kennen.

Betrachtet es als **Beta**. Testet es mit euren eigenen Daten, bevor ihr euch darauf verlasst.

## Wunschliste

Was fehlt oder was wir bauen möchten. Hilfe ist bei allem willkommen. Die gepflegte Liste steht im
[englischen README](README.md#roadmap-and-wish-list).

- Kleineres App-Image und fertig gebaute Images
- Demo-Instanz und Demodaten auf Englisch
- Steuerregeln, Rechnungstexte und Zahlenformate je Land (Österreich, Schweiz und weitere)
- Bessere Übersetzungen, geprüft von Muttersprachlern
- Mobile Apps (iOS/Android) auf Basis der bestehenden Handy-Ansicht
- Zeiterfassung am Handy auch offline
- Bankimport und automatischer Zahlungsabgleich
- Weitere Exportformate für Buchhaltungssoftware neben DATEV
- Öffentliche API und Webhooks
- Bessere Barrierefreiheit (Tastatur, Screenreader)

Eine Idee, die fehlt? Legt ein Issue an, gern auch auf Deutsch.

## Technik

| Bereich | Technik |
|---|---|
| App | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| Oberfläche | Tailwind CSS 4, shadcn/ui, Base UI, Lucide-Icons |
| Daten | PostgreSQL mit PostgREST, GoTrue (Anmeldung) und Storage, alles auf dem eigenen Server |
| Dokumente | pdf-lib, `@e-invoice-eu/core` |
| Tests | Vitest, Testing Library |
| Laufzeit | Node.js 22 |

## Entwicklung

Ihr braucht Node.js 22 und eine PostgreSQL-Datenbank mit PostgREST, GoTrue und Storage. Am
einfachsten startet ihr die Datenbankdienste mit dem Docker-Schnellstart oben.

```bash
git clone https://github.com/TOO-Steyer-Engineering/Simplave.git
cd Simplave
npm install
cp .env.example .env.local        # die Datei erklärt jeden Wert
npm run dev                       # http://localhost:3000
```

Beim ersten Start führt `/setup` durch die Verbindung zur Datenbank und legt Firma und Admin an. Die
Migrationen liegen in `database/migrations/` (`npm run db:push`).

Vor einem Pull Request bitte prüfen:

```bash
npx tsc --noEmit
npm run lint
npm test
```

## Wo es läuft

Simplave läuft auf eigener Hardware oder auf einem gemieteten Server. Ein Cloud-Konto bei uns oder
sonst jemandem braucht ihr nicht.

| Wo | Gut für | Wie |
|---|---|---|
| Eigener Rechner (Linux, oder Docker Desktop auf Mac/Windows) | Ausprobieren | `docker compose up --build`, siehe [Ausprobieren](#ausprobieren) |
| Gemieteter Server (VPS) | **Empfehlung für den echten Betrieb**: erreichbar aus Büro, Baustelle und vom Handy, mit HTTPS | `scripts/prod/install-prod.sh`, siehe unten |
| Linux-Server im eigenen Büro | Firmen, die ihre Daten physisch im Haus haben wollen | dasselbe Skript; für Zugriff von außen braucht es eine Domain und offenen Port 443 oder ein VPN |

Was ein Server für eine Firma mit ein paar Dutzend Nutzern braucht:

- Ubuntu 22.04 oder 24.04 LTS auf x86-64 (ARM, etwa ein Raspberry Pi, ist nicht getestet)
- 4 CPU-Kerne und **mindestens 8 GB RAM**, weil die App auf dem Server gebaut wird; mit 16 GB
  geht es entspannter
- 80 GB SSD oder mehr, je nachdem, wie viele Dateien ihr ablegt
- eine Domain oder Subdomain, die auf den Server zeigt, zum Beispiel `erp.eure-firma.de`

Jeder Anbieter, der Linux-Server vermietet, funktioniert. Kleine Firmen in Europa nehmen wegen des
Datenschutzes oft Anbieter mit Rechenzentren in der EU, etwa Hetzner, netcup oder IONOS. Wir haben
mit keinem davon etwas zu tun.

Was **nicht** geht: klassisches Webhosting (PHP/FTP-Pakete) und Serverless-Plattformen wie Vercel
oder Netlify. Simplave braucht einen dauerhaft laufenden Node.js-Server und einen eigenen
PostgreSQL-Stack.

## Selbst betreiben

`scripts/prod/install-prod.sh` richtet einen frischen Ubuntu-Server ein: Node.js, Docker, Caddy mit
automatischem HTTPS, einen systemd-Dienst, den Datenbank-Stack und auf Wunsch LiveKit für Anrufe.
Als root mit eurer Domain ausführen:

```bash
DOMAIN=erp.example.com GIT_URL=https://github.com/TOO-Steyer-Engineering/Simplave.git GIT_REPO_SLUG=TOO-Steyer-Engineering/Simplave \
  bash scripts/prod/install-prod.sh
```

Danach `https://<eure Domain>/configure/database` öffnen und Datenbank und ersten Admin einrichten.

Aktualisieren mit `scripts/prod/deploy-prod.sh` auf dem Server oder `scripts/prod/deploy-from-laptop.sh`
vom eigenen Rechner (`DEPLOY_HOST=root@<server>`). Domain, Schlüssel, Logo, Vorlagen und Firmendaten
liegen nur in der Env-Datei und der Datenbank des Servers, nie in diesem Repository. Sichert die
Datenbank und das Storage-Volume regelmäßig und bewahrt eine Kopie außerhalb des Servers auf.

## Mitmachen

Simplave wird von einem kleinen Team gepflegt, und wir wollen es mit anderen zusammen weiterbauen.
Am meisten helfen die, die es in ihrer eigenen Firma nutzen und uns sagen, was fehlt.

Wir suchen:

- **Entwicklung** (TypeScript, React, Next.js, PostgreSQL) für Funktionen, Tests und Einrichtung
- **Buchhaltung und Steuerberatung**, um Rechnungs- und Lohnregeln im eigenen Land zu prüfen
- **Übersetzung** für neue Sprachen und bessere Formulierungen
- **Design** für die Handy-Ansicht und Barrierefreiheit
- **Firmen, die es ausprobieren** und Fehler und Lücken melden

So geht es los:

1. Schaut nach Issues mit dem Label
   [`good first issue`](../../issues?q=label%3A%22good+first+issue%22) oder nehmt etwas von der
   Wunschliste.
2. Vor größeren Änderungen bitte erst ein Issue anlegen, damit wir uns über den Weg einig werden.
3. Repository forken, Branch anlegen, Pull Requests klein halten und die Prüfungen oben laufen lassen.
4. Commits abzeichnen (`git commit -s`). Damit bestätigt ihr, dass ihr den Code unter der Lizenz des
   Projekts beitragen dürft ([DCO](https://developercertificate.org)).

Fragen und Ideen gehören in die [Discussions](../../discussions). Einzelheiten stehen in
[CONTRIBUTING.md](CONTRIBUTING.md). Sicherheitslücken bitte nicht öffentlich melden, sondern wie in
[SECURITY.md](SECURITY.md) beschrieben.

## Lizenz

Simplave steht unter der [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0).

- Ihr dürft es kostenlos nutzen, ändern und betreiben, auch in der eigenen Firma.
- Wer eine geänderte Fassung an andere weitergibt oder anderen als Dienst übers Netz anbietet, muss
  die Änderungen unter derselben Lizenz veröffentlichen.
- Wer es unverändert für die eigene Firma betreibt, muss nichts weiter tun.

Der Name „Simplave“ und das Logo gehören TOO Steyer Engineering und fallen nicht unter die Lizenz.
Ihr dürft den Code forken, ein öffentlicher Fork braucht aber einen anderen Namen.

Simplave kommt ohne Gewährleistung. Ihr seid selbst dafür verantwortlich, dass Rechnungen, Lohn- und
Steuerunterlagen den Regeln eures Landes entsprechen.
