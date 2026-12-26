# Dedizierter KI-Knoten (Atlas ausgelagert)

Atlas läuft standardmäßig als Ollama-Container **auf dem ERP-Server**. Bei mehreren gleichzeitigen Nutzern wird das zum Engpass: Ollama arbeitet Anfragen weitgehend seriell ab, und die CPU-Zeit fehlt gleichzeitig der Datenbank.

Dieses Dokument beschreibt, wie Atlas stattdessen auf einem **separaten Rechner im LAN** rechnet. Es ist keine Codeänderung nötig — die Umstellung ist reine Konfiguration.

---

## Wann lohnt sich ein KI-Knoten

| Situation | Empfehlung |
|-----------|------------|
| 1–3 Nutzer, Atlas gelegentlich | Server-Ollama reicht |
| 5+ Nutzer, Atlas im Tagesgeschäft | KI-Knoten |
| Belegscan (Vision) im Massenbetrieb | KI-Knoten |
| Datenbank wird bei Atlas-Nutzung spürbar langsam | KI-Knoten |

Der Gewinn ist **Entlastung und Durchsatz**, nicht bessere Antwortqualität. Das Modell bleibt dasselbe — es rechnet nur woanders und blockiert den ERP-Server nicht mehr.

---

## Wie es funktioniert

```
Browser ──HTTPS──> ERP-Server ──HTTP (LAN)──> KI-Knoten :11434
                   (Prompt-Bau,               (Ollama, Modell im RAM)
                    RLS, Rechte,
                    Redaction)
```

Der ERP-Server baut den Prompt weiterhin selbst — inklusive Mandantenfilter, Berechtigungsprüfung und Redaction. Nur der HTTP-Aufruf geht an eine andere Adresse. Der Browser spricht **nie** direkt mit dem KI-Knoten.

Verantwortlich dafür ist eine einzige Funktion:

```73:79:src/lib/ai/resolve-ollama-base-url.ts
export function resolveOllamaBaseUrl(storedBaseUrl: string | null | undefined): string {
  const stored = normalizeBaseUrl(storedBaseUrl ?? "");
  if (stored && !isManagedOllamaBaseUrl(stored)) {
    return stored;
  }
  return isAppRunningInDocker() ? OLLAMA_INTERNAL_BASE_URL : ollamaLoopbackBaseUrl();
}
```

Jede URL, die nicht `ai`, `localhost` oder `127.0.0.1` auf Port 11434 ist, wird unverändert durchgereicht. Eine LAN-Adresse fällt genau in diesen Fall.

---

## Hardware für den KI-Knoten

| | Empfehlung | Hinweis |
|---|---|---|
| **Mac mini (Apple Silicon)** | ab 16 GB, ideal 24–32 GB | Beste Leistung pro Euro und Watt. **Ollama nativ installieren, nicht in Docker** — Docker Desktop kann die Apple-GPU nicht durchreichen. |
| **Mini-PC / Workstation mit NVIDIA** | 12–16 GB VRAM | Schnellste Option. Docker mit `--gpus=all`. |
| **Beliebiger x64-PC, CPU-only** | 16–32 GB RAM, 8+ Kerne | Funktioniert, aber kaum schneller als der ERP-Server — lohnt nur zur Entlastung. |

Der Knoten braucht keine Festplattenreserve außer den Modellen (2–8 GB pro Modell) und sollte durchlaufen, damit das Modell im RAM warm bleibt.

---

## Schritt 1 — Ollama auf dem KI-Knoten installieren

Entscheidend ist, dass Ollama **nicht nur auf Loopback** lauscht. Ohne diese Einstellung ist der Dienst vom ERP-Server aus nicht erreichbar.

### macOS (nativ, empfohlen für Mac mini)

```bash
# Ollama von https://ollama.com/download installieren, dann:
launchctl setenv OLLAMA_HOST "0.0.0.0:11434"
launchctl setenv OLLAMA_KEEP_ALIVE "30m"
launchctl setenv OLLAMA_MAX_LOADED_MODELS "2"
# Ollama beenden und neu starten, damit die Variablen greifen
ollama pull qwen2.5:7b
ollama pull qwen2.5vl
```

### Linux (systemd)

```bash
curl -fsSL https://ollama.com/install.sh | sh
sudo systemctl edit ollama.service
```

Im Editor eintragen:

```ini
[Service]
Environment="OLLAMA_HOST=0.0.0.0:11434"
Environment="OLLAMA_KEEP_ALIVE=30m"
Environment="OLLAMA_MAX_LOADED_MODELS=2"
```

```bash
sudo systemctl daemon-reload && sudo systemctl restart ollama
ollama pull qwen2.5:7b && ollama pull qwen2.5vl
```

### Linux mit NVIDIA-GPU (Docker)

```bash
docker run -d --name ollama --gpus=all \
  -p 0.0.0.0:11434:11434 \
  -v ollama:/root/.ollama \
  --restart unless-stopped \
  -e OLLAMA_KEEP_ALIVE=30m -e OLLAMA_MAX_LOADED_MODELS=2 \
  ollama/ollama
docker exec ollama ollama pull qwen2.5:7b
docker exec ollama ollama pull qwen2.5vl
```

> **`OLLAMA_MAX_LOADED_MODELS=2`** — anders als auf dem RAM-knappen ERP-Server soll der Knoten Text- und Vision-Modell gleichzeitig geladen halten. Sonst wird bei jedem Belegscan das Chat-Modell verdrängt und muss danach neu laden.

---

## Schritt 2 — Erreichbarkeit vom ERP-Server prüfen

**Vom ERP-Server aus** (nicht vom Arbeitsplatz):

```bash
curl -s http://192.168.1.50:11434/v1/models
```

Erwartet wird eine JSON-Liste mit den geladenen Modellen. Kommt nichts zurück, liegt es fast immer an einem von drei Dingen: Ollama lauscht noch auf Loopback (`OLLAMA_HOST` nicht gesetzt oder Dienst nicht neu gestartet), die Firewall des KI-Knotens blockiert Port 11434, oder die IP ist falsch.

Läuft die App im Container, muss der Test **aus dem Container heraus** erfolgen:

```bash
docker exec easyerp-app curl -s http://192.168.1.50:11434/v1/models
```

### Erlaubte Adressen

Ein Egress-Guard verhindert, dass Atlas versehentlich gegen einen Cloud-Endpunkt läuft:

```173:192:src/lib/ai/ai-config.ts
export function isInternalLlmHost(baseUrl: string): boolean {
  let host: string;
  try {
    host = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "127.0.0.1" || host === "::1") return true;
  // Container-/Service-Namen ohne Punkt (z. B. "ai", "ollama") sind interne DNS-Namen.
  if (!host.includes(".")) return true;
  // Private IPv4-Bereiche (RFC 1918) + Link-local.
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  // *.internal / *.local (mDNS / interne Zonen).
  if (host.endsWith(".internal") || host.endsWith(".local")) return true;
  return false;
}
```

Damit sind zulässig: `192.168.x.x`, `10.x.x.x`, `172.16–31.x.x`, sowie Namen auf `.local` und `.internal`.

**Nicht zulässig** ist ein Name mit Punkt außerhalb dieser Zonen, etwa `ki-knoten.firma.de` — selbst wenn er intern auflöst. Verwende in dem Fall die IP-Adresse oder einen `.internal`-Namen. Vergib dem KI-Knoten außerdem eine **feste IP** oder eine DHCP-Reservierung, sonst bricht Atlas beim nächsten Lease-Wechsel ab.

---

## Schritt 3 — EasyERP auf den KI-Knoten umstellen

In der Setup-Oberfläche unter **Atlas-Konfiguration → Konfiguration ändern** gibt es das Feld **Endpunkt**. Dort die Adresse des Knotens eintragen und speichern:

```
http://192.168.1.50:11434
```

Leer lassen (oder `managed://ollama` eintragen) bedeutet „lokaler Container". Standard-Adressen wie `http://127.0.0.1:11434` werden automatisch darauf normalisiert.

Beim Speichern passiert dreierlei: Die Adresse wird gegen den Egress-Guard geprüft, in `data/runtime-config.json` geschrieben, und das konfigurierte Modell wird auf dem Knoten vorgeladen, damit die erste Frage nicht kalt startet.

Die Statuszeile zeigt danach **Betrieb: KI-Knoten im LAN** und die effektive Adresse.

### Alternative: direkt in der Konfigurationsdatei

Für automatisierte Installationen lässt sich derselbe Wert direkt setzen — Datei `data/runtime-config.json`, im Docker-Betrieb im Datenverzeichnis des App-Containers:

```json
{
  "ai": {
    "enabled": true,
    "baseUrl": "http://192.168.1.50:11434",
    "model": "qwen2.5:7b",
    "visionModel": "qwen2.5vl",
    "timeoutMs": 60000
  }
}
```

Andere Blöcke der Datei bleiben unverändert. Sie wird bei jedem Zugriff frisch gelesen, ein Neustart ist nicht nötig.

### Warum nicht `ERP_AI_BASE_URL`?

Die Environment-Variable existiert, greift aber **nur, wenn in `runtime-config.json` kein `baseUrl` steht**:

```146:148:src/lib/ai/ai-config.ts
  const rawBaseUrl =
    normalizeString(stored.baseUrl) ?? env.baseUrl ?? ollamaLoopbackBaseUrl();
  const model = normalizeString(stored.model) ?? env.model ?? DEFAULT_MODEL;
```

Sobald Atlas einmal über die UI eingerichtet wurde, steht dort ein Wert und gewinnt gegen jedes Env. Die Variable taugt deshalb nur für Erstinstallationen ohne UI-Setup. **Verlass dich auf das Endpunkt-Feld oder die JSON-Datei.**

---

## Schritt 4 — Verifizieren

Der Button **Verbindung testen** in der Setup-UI prüft den konfigurierten Endpunkt per HTTP und funktioniert für den KI-Knoten genauso wie für den lokalen Container. Er meldet drei Dinge:

| Ergebnis | Bedeutung |
|----------|-----------|
| Grün | Endpunkt erreichbar, Text- und Vision-Modell vorhanden |
| Gelb | Endpunkt erreichbar, aber das Vision-Modell fehlt — Chat läuft, Belegscan nicht |
| Rot | Endpunkt nicht erreichbar oder das konfigurierte Textmodell fehlt dort |

Zusätzlich als Praxistest: Stelle Atlas eine Frage im Chat und beobachte dabei den Knoten.

```bash
# Auf dem KI-Knoten: zeigt geladene Modelle und Restlaufzeit
ollama ps
```

Während der Anfrage steigt dort die CPU- bzw. GPU-Last, auf dem ERP-Server bleibt sie flach. Das ist der Nachweis, dass die Umstellung greift.

---

## Bekannte Einschränkungen

**Kein automatischer Fallback.** Ist der KI-Knoten aus oder nicht erreichbar, laufen Atlas-Anfragen in den Timeout (`timeoutMs`, Standard 60 s) und schlagen fehl. Ein Rückfall auf den Server-Ollama findet nicht statt. Der Knoten sollte also durchlaufen und über eine USV abgesichert sein, wenn Atlas geschäftskritisch genutzt wird.

**Warmhalten gehört auf den Knoten.** EasyERP lädt das Modell beim Speichern des Endpunkts einmalig vor — danach ist der Knoten auf sich gestellt. Ohne `OLLAMA_KEEP_ALIVE` entlädt Ollama das Modell nach fünf Minuten und jede Frage nach einer Pause startet kalt. Bei Knoten, die auch über Nacht sofort antworten sollen, hilft ein Cron-Job:

```bash
*/10 * * * * curl -s http://127.0.0.1:11434/api/generate \
  -d '{"model":"qwen2.5:7b","prompt":"","keep_alive":"30m","stream":false}' > /dev/null
```

**Vision-Modell nicht vergessen.** Belegscan und Szenen-Klassifikation nutzen dieselbe Adresse, aber ein anderes Modell. Fehlt `qwen2.5vl` auf dem Knoten, bricht der Belegscan ab, während der Chat weiterläuft. Der Verbindungstest weist mit einer gelben Meldung darauf hin.

**Der lokale `ai`-Container bleibt bestehen.** Er wird nach der Umstellung nicht mehr angesprochen, belegt aber weiter Speicherplatz und ggf. RAM. Wenn er dauerhaft nicht gebraucht wird: `docker stop ai` (das Volume `ollama` mit den Modellen bleibt erhalten).

**„Neu installieren" ändert den Endpunkt nicht.** Ist ein KI-Knoten eingetragen, installiert der Button zwar den lokalen Container, lässt den Endpunkt aber stehen und weist mit einer gelben Meldung darauf hin. Um zurück auf lokal zu wechseln, muss das Endpunkt-Feld geleert werden.

---

## Sicherheit

Ollama hat **keine Authentifizierung**. Wer Port 11434 erreicht, kann das Modell nutzen und Prompts absetzen. Der Port darf deshalb nur vom ERP-Server aus offen sein.

Beispiel für den KI-Knoten unter Linux (ERP-Server = 192.168.1.10):

```bash
sudo ufw allow from 192.168.1.10 to any port 11434 proto tcp
sudo ufw deny 11434
```

Weitere Punkte für die Abnahme:

- Port 11434 gehört **niemals** in ein Port-Forwarding am Router.
- Der KI-Knoten verarbeitet Geschäftsdaten aus den Prompts. Er gehört damit in dieselbe Schutzklasse wie der ERP-Server (Standort, Zugriff, Festplattenverschlüsselung).
- Ollama-Logs können Prompt-Inhalte enthalten. Bei DSGVO-Dokumentation mit auflisten.
- Der Datenfluss bleibt vollständig im LAN. Es geht weiterhin nichts an Cloud-KI-Dienste.

---

## Rückbau auf den Server-Ollama

Das Endpunkt-Feld in der Setup-UI leeren und speichern. Danach prüfen, dass der lokale Container läuft (`docker ps | grep ai`), sonst über den Installer-Button neu einrichten.

Gleichwertig direkt in `data/runtime-config.json`:

```json
{ "ai": { "enabled": true, "baseUrl": "managed://ollama", "model": "qwen2.5:3b" } }
```

---

## Testaufbau zur Bewertung (empfohlen vor dem Kauf)

Bevor ein Knoten beschafft wird, lässt sich der Nutzen mit einem vorhandenen Rechner in etwa einer Stunde belegen.

**Vorbereitung.** Einen beliebigen Rechner mit 16 GB+ nach Schritt 1 einrichten. Modell identisch zum Server wählen, damit nur die Hardware variiert.

**Messung 1 — Einzelanfrage.** Drei feste Atlas-Fragen definieren (eine kurze Auskunft, eine Recherche über mehrere Datensätze, eine Zusammenfassung). Jede dreimal stellen, Zeit bis zum ersten Token und bis zur fertigen Antwort notieren. Erst gegen den Server, dann gegen den Knoten.

**Messung 2 — Last.** Der eigentliche Punkt. Fünf Anfragen gleichzeitig absetzen, entweder mit fünf Kollegen oder per Skript:

```bash
for i in $(seq 1 5); do
  ( time curl -s http://192.168.1.50:11434/v1/chat/completions \
      -H 'content-type: application/json' \
      -d '{"model":"qwen2.5:7b","messages":[{"role":"user","content":"Fasse in drei Saetzen zusammen, was ein Lieferschein ist."}],"max_tokens":200}' \
      > /dev/null ) &
done; wait
```

Dieselbe Schleife gegen den ERP-Server laufen lassen und die langsamste der fünf Antworten vergleichen. Hier zeigt sich der Unterschied deutlich, während Einzelanfragen oft ähnlich schnell sind.

**Messung 3 — Nebenwirkung auf das ERP.** Während der Lastmessung parallel im ERP arbeiten (Liste öffnen, Rechnung speichern) und beurteilen, ob die Oberfläche zäh wird. Genau dieses Problem soll der Knoten beseitigen.

**Entscheidungsgrundlage.** Bringt Messung 2 keine spürbare Verbesserung, ist nicht die Rechenleistung der Engpass, sondern eher das Modell oder die Prompt-Größe — dann helfen die offenen Punkte A3/A4 aus `docs/superpowers/specs/2026-07-22-atlas-cpu-optimierung-design.md` mehr als neue Hardware.

---

## Weiterführend

| Dokument | Inhalt |
|----------|--------|
| [docs/SYSTEMANFORDERUNGEN.md](../SYSTEMANFORDERUNGEN.md) | Hardware-Profile und Modellempfehlung für Kunden |
| [docs/superpowers/specs/2026-07-22-atlas-cpu-optimierung-design.md](../superpowers/specs/2026-07-22-atlas-cpu-optimierung-design.md) | Atlas-Performance: umgesetzte und offene Optimierungen |
