# Simplave — Systemanforderungen (Kunden)

**Stand:** August 2026  
**Gilt für:** Self-Hosted / On-Premise-Installationen beim Kunden

Simplave läuft als Web-Anwendung auf einem Server in Ihrem Netzwerk. Alle Daten bleiben lokal — es gibt keine Cloud-Pflicht. Die folgenden Angaben helfen bei der Planung von Hardware, Netzwerk und Betrieb.

---

## Kurzüberblick

| Rolle | Was wird benötigt |
|-------|-------------------|
| **Server** | Docker-fähiger PC/Server mit ausreichend RAM und SSD |
| **Arbeitsplätze** | Aktueller Browser, Zugriff auf den Server per HTTPS |
| **Atlas (KI, optional)** | Zusätzlicher Arbeitsspeicher auf dem Server oder separater KI-Knoten |
| **Netzwerk** | Stabiles LAN, HTTPS-Zugang zum Server |

---

## Server-Hardware

Der Server betreibt die Anwendung, die Datenbank (PostgreSQL) und optional lokale KI (Atlas) sowie Automatisierungen (Node-RED). **Arbeitsspeicher ist der wichtigste Faktor**, weil App, Datenbank und KI denselben Rechner teilen können.

### Empfohlene Konfigurationen

| Profil | Nutzer (Richtwert) | RAM | CPU | SSD (frei) | Einsatz |
|--------|-------------------|-----|-----|------------|---------|
| **Minimum** | 1–5 | **8 GB** | 4 Kerne | 128 GB | Kleiner Standort, Atlas mit kleinem Modell |
| **Empfohlen** | 5–25 | **16 GB** | 6–8 Kerne | 256 GB | Standard für die meisten Unternehmen |
| **Komfortabel** | 25+ oder viel KI | **32 GB** | 8+ Kerne | 512 GB | Viele Mandanten, große Datenmengen, intensiver Atlas-Einsatz |

**CPU:** Moderne x64- oder Apple-Silicon-Prozessoren (ab ca. 2020). Eine dedizierte Grafikkarte ist **nicht erforderlich** — Atlas läuft standardmäßig auf der CPU.

**Speicher:** SSD empfohlen (NVMe ideal). Planen Sie zusätzlichen Platz für:

- Datenbank und Datei-Uploads (wachsen mit der Nutzung)
- Automatische Sicherungen (konfigurierbare Aufbewahrung)
- KI-Modelle (ca. 2–8 GB pro Modell, je nach Größe)

Als Faustregel: **mindestens 50 GB frei** nach der Erstinstallation; bei wachsenden Daten und Backups eher **100 GB+**.

---

## Server-Software

| Komponente | Anforderung |
|------------|-------------|
| **Betriebssystem** | Linux (empfohlen für Dauerbetrieb), Windows Server oder macOS möglich |
| **Docker** | Docker Engine (Linux) oder Docker Desktop (Windows/macOS), aktuelle stabile Version |
| **Node.js** | Version **22** (wird bei der Installation bereitgestellt bzw. vom Betreiber installiert) |
| **HTTPS** | Reverse-Proxy mit TLS-Zertifikat (z. B. Nginx, Caddy, Traefik) — nur Port **443** nach außen |

Die Datenbank (PostgreSQL), Authentifizierung und Dateispeicher laufen in Docker-Containern und sind **nicht** direkt aus dem Internet erreichbar. Nutzer greifen ausschließlich über die Web-Anwendung zu.

---

## Arbeitsplatz-PCs (Clients)

Für die tägliche Nutzung reicht ein normaler Büro-PC oder Laptop. **Keine Installation auf jedem Arbeitsplatz nötig** — nur ein Webbrowser.

| Anforderung | Details |
|-------------|---------|
| **Browser** | Aktuelle Version von Chrome, Edge, Firefox oder Safari |
| **Auflösung** | Mindestens 1280 × 720; empfohlen 1920 × 1080 oder höher |
| **Netzwerk** | Zugriff auf den Simplave-Server im LAN oder per VPN |
| **Optional** | Mikrofon für Spracheingabe (Browser-Berechtigung erforderlich) |

---

## Netzwerk

| Thema | Empfehlung |
|-------|------------|
| **Verbindung Server ↔ Clients** | Gigabit-LAN oder vergleichbar |
| **Externer Zugriff** | Nur über HTTPS (443); VPN oder Reverse-Proxy |
| **Datenbank-Ports** | Bleiben intern — nicht in der Firewall nach außen öffnen |
| **E-Mail / Updates** | Optional Internet für ausgehende Mails und Sicherheitsupdates |

Die App-URL muss von allen Arbeitsplätzen erreichbar sein (z. B. `https://erp.firma.local`). Bei Outlook-Signaturen mit Firmenlogo muss die URL auch vom Client-Rechner aus auflösbar sein.

---

## Atlas — lokale KI (optional)

Atlas (der integrierte KI-Assistent) nutzt **Ollama** auf dem Server oder einem separaten Rechner im LAN. Alle Anfragen bleiben lokal — es werden keine Daten an Cloud-KI-Dienste gesendet.

### Modell-Empfehlung nach verfügbarem RAM

| Installierter RAM (Server) | Empfohlenes Modell | Hinweis |
|----------------------------|-------------------|---------|
| **8 GB** | `qwen2.5:3b` | Funktionsfähig, Antworten etwas langsamer |
| **16 GB** | `qwen2.5:7b` | **Standard-Empfehlung** — gutes Verhältnis aus Qualität und Geschwindigkeit |
| **32 GB+** | `qwen2.5:7b` oder größer | Mehr Reserve für parallele Nutzer |

Beim ersten Start wird das gewählte Modell heruntergeladen (typisch **2–8 GB** Download, je nach Modell). Planen Sie Zeit und Bandbreite für den initialen Download ein.

### Option: Dedizierter KI-Knoten pro Standort

Wenn viele Mitarbeiter Atlas gleichzeitig nutzen, kann ein **separates Gerät** nur für die KI sinnvoll sein:

| | Empfehlung |
|---|------------|
| **Hardware** | Mac mini (Apple Silicon, ≥ 16 GB RAM) oder Mini-PC mit GPU (12–16 GB VRAM) |
| **Anbindung** | Feste LAN-Adresse (z. B. `http://192.168.1.50:11434`), eintragbar in der Atlas-Konfiguration |
| **Vorteil** | Mehrere Mitarbeiter können Atlas gleichzeitig nutzen, ohne dass das ERP langsamer wird |

Für die Anwender ändert sich nichts — Atlas verhält sich in der Oberfläche unverändert. Die Einrichtung übernimmt Ihr IT-Dienstleister; die technische Anleitung steht in [docs/ops/KI_KNOTEN_EINRICHTEN.md](ops/KI_KNOTEN_EINRICHTEN.md).

---

## Automatisierungen (Node-RED, optional)

Workflow-Automatisierungen laufen optional in einem lokalen Node-RED-Container im selben Docker-Netz wie die Datenbank. Zusätzliche Anforderungen gegenüber dem Basis-Server sind gering (ca. **512 MB–1 GB RAM**). Die Engine ist nur über die angemeldete Simplave-Oberfläche erreichbar.

---

## Sicherung & Betrieb

| Thema | Empfehlung |
|-------|------------|
| **Automatische Sicherung** | In Simplave konfigurierbar (Datenbank, Dateien, Laufzeit-Konfiguration) |
| **Zielverzeichnis** | Separates Laufwerk oder Netzwerkfreigabe mit ausreichend freiem Speicher |
| **Aufbewahrung** | Mindestens mehrere Tages- und Wochenstände; freier Speicher ≥ letzte Sicherung × 1,2 |
| **Betrieb** | Server für Dauerbetrieb ausgelegt (24/7 empfohlen bei automatischen Sicherungen und geplanten Jobs) |

Sicherungsarchive enthalten Zugangsdaten und müssen entsprechend geschützt werden (Zugriffsrechte, verschlüsselte Ablage).

---

## Checkliste vor der Installation

- [ ] Server mit **mindestens 16 GB RAM** und **256 GB SSD** (empfohlen)
- [ ] Docker installiert und lauffähig
- [ ] Fester Hostname oder DNS-Eintrag für die App-URL
- [ ] HTTPS-Zertifikat und Reverse-Proxy vorbereitet
- [ ] Firewall: nur **443** nach außen, Datenbank-Ports geschlossen
- [ ] Backup-Zielverzeichnis mit ausreichend Speicher
- [ ] Optional: Entscheidung für Atlas (ja/nein) und ggf. KI-Knoten

---

## Häufige Fragen

**Reicht ein normaler Büro-PC als Server?**  
Für sehr kleine Teams (1–5 Nutzer) ja, mit 16 GB RAM und SSD. Für den Dauerbetrieb mit mehreren Nutzern ist ein dedizierter Server oder ein kleiner Rack-/Tower-PC sinnvoller.

**Brauchen alle Mitarbeiter Docker?**  
Nein. Docker läuft nur auf dem Server. Arbeitsplätze benötigen nur einen Browser.

**Funktioniert Simplave ohne Internet?**  
Ja, im LAN-Betrieb. Internet ist optional (E-Mail-Versand, Sicherheitsupdates, Leak-Prüfung bei Passwortvergabe).

**Was passiert bei zu wenig RAM?**  
Die Anwendung kann langsamer werden oder Container werden beendet (Out-of-Memory). Bei Atlas-Problemen hilft ein kleineres KI-Modell (`qwen2.5:3b`) oder ein separater KI-Knoten.

---

## Weiterführende Dokumentation

| Dokument | Inhalt |
|----------|--------|
| [README.md](../README.md) | Überblick, Sicherheit, Netzwerk-Härtung |
| [docs/ops/PRODUKTIONSINSTALLATION.md](ops/PRODUKTIONSINSTALLATION.md) | One-Click-Bootstrap (Node, Docker, HTTPS, systemd) |
| [docs/internal/DATENBANK_UND_ARCHITEKTUR.md](internal/DATENBANK_UND_ARCHITEKTUR.md) | Architektur und Datenhaltung (technisch) |
| [docs/ops/KI_KNOTEN_EINRICHTEN.md](ops/KI_KNOTEN_EINRICHTEN.md) | Atlas auf einen separaten Rechner auslagern (technisch) |
| [docs/internal/INFERENCE_BACKEND_ENTSCHEIDUNG.md](internal/INFERENCE_BACKEND_ENTSCHEIDUNG.md) | Warum Ollama (nicht Colibri/vLLM) als Standard-Inference |

Bei der Planung einer konkreten Installation wendet sich Ihr Simplave-Ansprechpartner oder IT-Dienstleister an den Projektvertrieb.
