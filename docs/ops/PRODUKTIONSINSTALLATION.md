# EasyERP — Produktionsinstallation (Self-Hosted)

**Stand:** August 2026  
**Ziel:** Jungfräulicher Linux-Server → HTTPS-App → Configure-Assistent (DB + Admin).  
**Atlas/KI:** nicht Teil des Bootstraps — danach manuell ([KI_KNOTEN_EINRICHTEN.md](KI_KNOTEN_EINRICHTEN.md) oder Tab „KI“).

## Voraussetzungen

| | |
|---|---|
| Server | Linux x64, empfohlen ≥ 16 GB RAM, ≥ 100 GB frei (siehe [SYSTEMANFORDERUNGEN.md](../SYSTEMANFORDERUNGEN.md)) |
| Rechte | root (SSH) |
| Domain | A/AAAA-Record zeigt auf den Server |
| GitHub | Privates Repo — `GITHUB_TOKEN` (repo read) **oder** Deploy-Key (Admin) **oder** `SKIP_CLONE=1` |
| npm | Token für `@untitledui-pro` — einmalig nach `/etc/easyerp/untitledui.token` oder `/root/.npmrc` (nicht ins Git). One-time-Purchase-Token darf dauerhaft auf dem Server liegen. |

## One-Click Bootstrap

Auf dem Server (als root):

```bash
# 1) Optional: Skript zuerst lokal holen, oder nach erstem Clone aus dem Repo
export DOMAIN=simplave.example.com
export GIT_REF=main
export GITHUB_TOKEN='…'              # z. B. gh auth token (repo read)
export ACME_EMAIL=admin@simplave.example.com
# UNTITLEDUI_TOKEN nur nötig, wenn /etc/easyerp/untitledui.token und /root/.npmrc fehlen

bash /pfad/zu/install-prod.sh
```

Ohne Token: Deploy-Key (Repo-Admin) oder Code nach `/opt/easyerp` legen und `SKIP_CLONE=1`.

**UntitledUI:** Token einmalig auf dem Server ablegen (One-time-Purchase, darf dauerhaft bleiben):

```bash
printf '%s\n' 'DEIN_TOKEN' > /etc/easyerp/untitledui.token
chmod 600 /etc/easyerp/untitledui.token
```

Nicht ins Git-Repository schreiben — auch bei privatem Repo.

Skript: [`scripts/prod/install-prod.sh`](../../scripts/prod/install-prod.sh)

Was installiert wird:

1. Node.js 22  
2. Docker Engine  
3. Caddy (Let’s Encrypt)  
4. App unter `/opt/easyerp` (Build + `systemd` `easyerp.service`)  
5. Firewall: SSH, 80, 443 sowie LiveKit `7881/tcp`, `3478/udp`, `50000:50050/udp`
6. LiveKit-Container über das idempotente `scripts/prod/ensure-livekit.sh`

`marketing-site/` ist **kein** Bestandteil dieses Deploys. `install-prod.sh` entfernt den Ordner nach dem Checkout. Bei manuellem rsync: `scripts/prod/rsync-excludes.txt`. Die Marketing-Website ist ein eigenes Next.js-Projekt (eigener Build, nicht Caddy auf dieser Domain).

App lauscht auf `127.0.0.1:3500`; öffentlich nur über `https://$DOMAIN`.

### Nützliche Umgebungsvariablen

| Variable | Default | Bedeutung |
|----------|---------|-----------|
| `DOMAIN` | `simplave.example.com` | Öffentliche Hostname |
| `APP_DIR` | `/opt/easyerp` | Installationsverzeichnis |
| `APP_PORT` | `3500` | Interner Port |
| `GIT_REF` | `main` | Branch/Tag |
| `SKIP_CLONE` | `0` | `1` = vorhandenes `$APP_DIR` nutzen |
| `SKIP_BUILD` | `0` | `1` = nur Dependencies, kein `next build` |
| `SKIP_NPM_CI` | `0` | `1` = `node_modules` von Live übernehmen (Fast-Deploy) |
| `FORCE_NPM_CI` | `0` | `1` = immer `npm ci`, auch bei unverändertem Lockfile |
| `REUSE_NEXT_CACHE` | `1` | `0` = kein `.next`-Cache von Live vor dem Build |
| `USE_TURBO_BUILD` | `0` | `1` = `npm run build:turbo` statt Webpack-Build |
| `LETSENCRYPT_STAGING` | `0` | Staging-CA (Tests) |
| `EASYERP_ALLOW_UNHEALTHY_INSTALL` | `0` | Nur Notfall-Override: `1` lässt den Installer trotz fehlgeschlagener Abschluss-Health-Prüfung mit lauter Warnung fortfahren |

Eine fehlgeschlagene Abschluss-Health-Prüfung beendet `install-prod.sh`
standardmäßig mit einem Fehlerstatus. `EASYERP_ALLOW_UNHEALTHY_INSTALL=1` ist
ausschließlich ein expliziter Diagnose-/Notfall-Override und darf nicht als
normaler Installationsweg verwendet werden.

## Nach dem Bootstrap — Kundenweg

1. Browser: `https://<DOMAIN>/configure/database`  
2. **Datenbank** → Self-Hosted (Docker) → Container starten → Schema installieren  
3. **Admin / Firma** (First-Setup)  
4. Optional später: Automationen (Node-RED)  
5. **Atlas:** manuell — [KI_KNOTEN_EINRICHTEN.md](KI_KNOTEN_EINRICHTEN.md)

## Betrieb

```bash
systemctl status easyerp caddy
journalctl -u easyerp -f
journalctl -u caddy -f

# App-Env
cat /etc/easyerp/easyerp.env
```

### LiveKit (Chat-Audioanrufe)

Für interne Sprachanrufe im Chat wird **LiveKit self-hosted** betrieben — **kein LiveKit Cloud**. Signaling lauscht nur auf `127.0.0.1:7880`. Caddy terminiert HTTPS/WSS für `rtc.simplave.example.com` und leitet diesen Host an LiveKit weiter:

```caddy
rtc.simplave.example.com {
	reverse_proxy 127.0.0.1:7880
}
```

Der App-vHost begrenzt den Webhook-Pfad mit Standard-Caddy:

```caddy
request_body /api/livekit/webhook {
	max_size 256KB
}
```

Die App begrenzt den Body zusätzlich auf 256 KiB. Ein echtes verteiltes
Rate-Limit ist mit Standard-Caddy ohne Rate-Limit-Plugin nicht verfügbar und
wird nicht simuliert; die JWT-Signaturprüfung bleibt die Auth-Grenze.

Embedded TURN ist **kein HTTP-Dienst** und läuft nicht durch Caddy. Clients erreichen ihn direkt unter `turn.simplave.example.com:3478/udp`. Öffentlich geöffnet werden ausschließlich die LiveKit-Medienports:

- `7881/tcp` — WebRTC über TCP
- `3478/udp` — Embedded TURN
- `50000:50050/udp` — WebRTC-RTP

`7880/tcp` bleibt auf `127.0.0.1` gebunden und wird nicht in UFW geöffnet.

`install-prod.sh` erzeugt `LIVEKIT_API_KEY` und `LIVEKIT_API_SECRET` selbst, wenn noch kein aktiver Eintrag in `/etc/easyerp/easyerp.env` steht. Der Wert wird nicht ausgegeben und nicht ins Git geschrieben. Ein bereits gesetzter Key bleibt unverändert. Die Secrets nicht als Shell-Argument protokollieren. Der Installer erhält alle bestehenden Env-Einträge einschließlich der Secrets und ergänzt nur fehlende Defaults:

```dotenv
LIVEKIT_WS_URL=wss://rtc.simplave.example.com
LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/
```

Bereits aktive `LIVEKIT_WS_URL`- oder `LIVEKIT_HEALTH_URL`-Einträge werden **nie automatisch überschrieben**. Bei einer Abweichung loggt der Installer ausschließlich den betroffenen Key und eine Warnung, niemals den vorhandenen Wert. Die Migration erfolgt manuell: `/etc/easyerp/easyerp.env` mit einem Editor öffnen, den betreffenden Eintrag auf den oben empfohlenen Wert ändern und anschließend den normalen Deploy erneut ausführen.

Leere aktive Keys werden nicht still überschrieben. Werte wie `changeme` oder `<placeholder>` schreibt der Installer nicht selbst. Ohne belegten Key bricht `ensure-livekit.sh` ab. Nur dieses Skript darf den Container `easyerp-livekit` erstellen oder aktualisieren; `install-prod.sh` und `deploy-prod.sh` rufen es idempotent auf.

Die versionierte statische Config `infra/livekit/livekit.yaml` enthält keine
Credentials. `ensure-livekit.sh` rendert daraus atomar
`/etc/easyerp/livekit-runtime.yaml` mit Mode `600`; nur diese Runtime-Datei
wird read-only gemountet. Sie enthält die `LIVEKIT_API_KEY`-ID und
`https://simplave.example.com/api/livekit/webhook`. Das Secret bleibt
ausschließlich in `easyerp.env` beziehungsweise `LIVEKIT_KEYS`. Smoke-Ausgaben
nennen nur den erfüllten Vertrag, nie den Key-Wert.

#### Read-only Production-Smoke

Nach einem abgeschlossenen Deploy auf dem Server ausführen:

```bash
ORIGIN_IP=203.0.113.10 bash /opt/easyerp/scripts/prod/smoke-livekit.sh
```

Bei öffentlicher IPv6 zusätzlich `ORIGIN_IPV6=<echte-IPv6>` setzen. Der Smoke gibt bei Env-Keys ausschließlich deren Vorhandensein aus, nie die Werte. Er verlangt für `rtc` und `turn` exakt `A == ORIGIN_IP`; ohne `ORIGIN_IPV6` dürfen keine `AAAA`-Records existieren, mit `ORIGIN_IPV6` müssen beide Hosts exakt darauf zeigen.

Für Signaling ruft der Smoke den tatsächlichen WebSocket-Pfad `/rtc` mit HTTP/1.1-Upgrade-Headern und einem absichtlich ungültigen Token direkt gegen `ORIGIN_IP` (`curl --resolve`) auf. Erfolgreich ist ausschließlich die erwartete LiveKit-Auth-Ablehnung mit HTTP `401` und Invalid-Token-Antwort — generische `2xx`- oder `404`-Antworten gelten als Fehler. Zusätzlich prüft er Container, Loopback-Signaling, TCP `7881`, abschnittsbezogene RTC-/TURN-Config, Docker-Portbindungen und uneingeschränkte UFW-`Anywhere`-Regeln.

Exit `0` bedeutet, dass alle read-only Prüfungen erfolgreich waren. Exit `1` kennzeichnet fachliche Smoke-Fehler; Exit `2` fehlende Ausführungsabhängigkeiten oder eine nicht lesbare Env-Datei. Die Signaling-Route/Auth-Challenge ist **kein erfolgreicher Browser-Call** und führt **keinen aktiven UDP-Datenflusstest** durch. Ein erfolgreicher Lauf bestätigt daher Konfiguration, Auth-Grenze und Listener, aber nicht den bidirektionalen Medienfluss eines realen Gesprächs.

#### DNS für Signaling und TURN

Vor Installation beziehungsweise Deploy müssen beide Medien-Hosts direkt auf den Origin zeigen:

| Typ | Name | Ziel | Cloudflare |
|---|---|---|---|
| `A` | `rtc.simplave.example.com` | `203.0.113.10` | **DNS-only** / graue Wolke |
| `A` | `turn.simplave.example.com` | `203.0.113.10` | **DNS-only** / graue Wolke |
| `A` | `designbook.simplave.example.com` | `203.0.113.10` | **DNS-only** / graue Wolke |
| `AAAA` | `rtc.simplave.example.com` | echte öffentliche IPv6 des Servers, falls vorhanden | **DNS-only** |
| `AAAA` | `turn.simplave.example.com` | dieselbe echte öffentliche IPv6, falls vorhanden | **DNS-only** |

Eine IPv4-Adresse wie `203.0.113.10` ist kein gültiges `AAAA`-Ziel. Wenn der Server keine öffentliche IPv6 hat, keine `AAAA`-Records anlegen. Ein unerwarteter `AAAA`-Record lässt den Public-Health-Check bewusst fehlschlagen. Falls beide Hosts zusätzlich eine echte öffentliche IPv6 besitzen, diese beim Install/Deploy explizit als `ORIGIN_IPV6` setzen; der Health-Check verlangt dann exakt diesen `AAAA`-Wert für `rtc` und `turn`.

Weder `rtc` noch `turn` darf über die orange Cloudflare-Wolke proxied sein; TURN/UDP kann nicht über Caddys `reverse_proxy` oder den normalen Cloudflare-HTTP-Proxy laufen.

### Designbook (Penpot im Notizbuch)

Der Bereich **Designbook** im Notizbuch bettet [Penpot per Docker](https://help.penpot.app/technical-guide/getting-started/docker/) ein. Der Stack läuft nur auf `127.0.0.1:9001`. Caddy stellt `designbook.<domain>` bereit und erlaubt die Einbettung in die App. `install-prod.sh` schreibt den vHost in die Caddyfile; ein späteres Deploy hängt denselben Block über `scripts/prod/ensure-penpot.sh` an, falls er fehlt, und lässt den übrigen Inhalt stehen. Secrets liegen in `/etc/easyerp/penpot.env` (Modus 600), nicht im Git. `DESIGNBOOK_PUBLIC_URL` muss vor dem App-Build in der Env stehen, damit die Content-Security-Policy den Frame erlaubt. Der DNS-Record `designbook` zeigt wie `rtc` direkt auf den Origin (graue Wolke).

Penpot hat kein eigenes Passwort-Login. Der Designbook-Rahmen startet `/easyerp-session`; Penpot holt darüber die angemeldete Simplave-Person per OIDC (`/api/designbook/oidc`), inklusive Anzeigename. Das Profil in Penpot wird dabei angelegt, damit die Seite „Konto erstellen“ nicht erscheint. Das ist ein eigener Anbieter und nicht das Discovery-Dokument der Dateiablage. Verwaltungsaufgaben laufen über `manage.py` im Backend-Container, solange `enable-prepl-server` gesetzt ist. Penpot selbst bleibt unter der MPL 2.0; der Bereich in Simplave heißt Designbook.

Update (ohne lange Offlinezeit): Code nach `/opt/easyerp` legen (rsync oder Git), **nicht** `.next` / `node_modules` / `data` überschreiben.

**Vom Laptop (empfohlen):**

```bash
# UI/CSS/React — schnell (~5–8 Min): node_modules + .next-Cache wiederverwenden
scripts/prod/deploy-from-laptop.sh fast

# Neue npm-Dependency oder erster Deploy nach Bootstrap
scripts/prod/deploy-from-laptop.sh full

# Nur Datei unter public/ (Sekunden, kein Build)
scripts/prod/deploy-from-laptop.sh static public/favicon.ico
```

**Auf dem Server:**

```bash
bash /opt/easyerp/scripts/prod/deploy-fast.sh    # UI-Änderungen
bash /opt/easyerp/scripts/prod/deploy-prod.sh    # Standard (npm ci nur bei geändertem package-lock)
bash /opt/easyerp/scripts/prod/deploy-prod.sh --swap      # LiveKit pre-swap prüfen, dann Staging tauschen
bash /opt/easyerp/scripts/prod/deploy-prod.sh --rollback  # ausschließlich die App zurückrollen
```

`deploy-prod.sh` überspringt `npm ci` automatisch, wenn `package-lock.json` unverändert ist, und übernimmt dann `node_modules` von Live. Vor jedem Build wird standardmäßig der `.next`-Cache von Live nach Staging kopiert (inkrementeller Build). Alles läuft in `/opt/easyerp-staging`; die Live-App bleibt bis zum Swap erreichbar. Nach erfolgreichem Staging-Build laufen zuerst der read-only Host-Preflight `check-livekit-host.sh` und danach `ensure-livekit.sh` aus dem Staging-Release. Der Preflight verlangt einen per `caddy validate` gültigen `rtc`-vHost auf `127.0.0.1:7880`, den exakten Env-Vertrag und die UFW-Anywhere-Regeln. Fehlt dieses einmalige Wiring, bricht der normale Deploy mit Hinweis auf `install-prod.sh`/Bootstrap ab. Image-Pull, rollbackfähiger Config-Wechsel und LiveKit-Readiness müssen vollständig erfolgreich sein, **bevor** `systemctl stop` beziehungsweise der App-Swap beginnt. Erst danach wird nur `easyerp` neu gestartet (nicht caddy oder der Docker-Daemon). Vorheriger App-Stand: `/opt/easyerp-prev`. Overlay-rsync: `scripts/prod/rsync-excludes.txt`.

**Bewusste Trennung:** LiveKit ist ein separates, rollbackfähiges Infrastruktur-Upgrade. LiveKit-Ensure stellt bei Fehlern die vorherige Runtime-Config und den zuvor laufenden Container wieder her und prüft dessen Readiness. Ein späterer `--rollback` bleibt app-only, weil eine erfolgreiche LiveKit-Transaktion bereits stabil abgeschlossen ist.

**Kurze Offline-Phase beim Swap:** Während `systemctl stop` → Verzeichnis-Tausch → `start` antwortet Caddy mit **502** (typisch **3–10 Sekunden**). LiveKit-Pull und -Readiness gehören nicht zu dieser Offline-Phase. App-Swap, `data/`-Übernahme und App-Rollback verwenden wieder ausschließlich die bewährte Release-Verzeichnislogik.

**Nach jedem Deploy im Browser:** Einmal **Hard-Reload** (Cmd+Shift+R). Offene Tabs haben sonst alte Server-Action-IDs und wirken „kaputt“ (`Failed to find Server Action`), obwohl die Seite läuft.

Erstinstallation oder kaputtes Setup weiter mit `install-prod.sh` (baut **im** Live-Verzeichnis und legt die App während des Builds lahm).

## Cloudflare DNS (DNS-only / graue Wolke)

`simplave.example.com` nutzt Cloudflare-Nameserver. **Orange Wolke (Proxy)** kann in einigen Regionen nicht erreichbar sein, während der Origin (`203.0.113.10`) gesund ist.

**Einmalig auf dem Server:**

```bash
cp /opt/easyerp/scripts/prod/cloudflare.env.example /etc/easyerp/cloudflare.env
# CLOUDFLARE_API_TOKEN eintragen (Zone DNS Edit für simplave.example.com)
chmod 600 /etc/easyerp/cloudflare.env
bash /opt/easyerp/scripts/prod/ensure-cloudflare-dns-direct.sh
```

Das Skript setzt `A`/`AAAA` für `@` und `www` auf den Origin mit **`proxied: false`**. `deploy-prod.sh` ruft es bei jedem Deploy auf (überspringt, wenn kein Token). Die zusätzlichen Records `rtc`, `turn` und `designbook` werden gemäß obiger Tabelle separat als DNS-only gepflegt.

**Health-Check nach Deploy** prüft nicht mehr `/etc/hosts` (`127.0.1.1`), sondern App `:3500`, Caddy via `--resolve …:127.0.0.1`, TLS via Origin-IP, die öffentlichen A/AAAA-Ziele von `rtc` und `turn` sowie die WebSocket-Auth-Challenge `https://rtc.simplave.example.com/rtc?access_token=<absichtlich-ungültig>`. Erfolgreich ist nur LiveKits `401`-Invalid-Token-Antwort, nicht Root-`2xx` oder `404`. Ohne `ORIGIN_IPV6` sind AAAA-Records unzulässig; mit `ORIGIN_IPV6` müssen beide exakt dorthin zeigen. Der UDP-Port `3478` wird dabei ausdrücklich nicht als HTTP-Endpunkt behandelt.

## Bekannte Stolpersteine

- **`NODE_ENV=production` vor `npm ci`:** lässt `devDependencies` weg — Build braucht u. a. `@tailwindcss/postcss`, Start braucht `tsx`. Das Skript setzt deshalb während `npm ci` `NODE_ENV=development`.
- **Update in `/opt/easyerp` bauen:** `npm run build` oder `install-prod.sh` auf einer laufenden Instanz legt die App für die Build-Dauer lahm. Updates: `deploy-prod.sh` (braucht Platz für `/opt/easyerp-staging` plus `/opt/easyerp-prev`).
- **Deploy-Key:** erfordert Repo-Admin; ohne Admin `GITHUB_TOKEN` (repo read) nutzen.
- **Atlas:** nicht Teil des Bootstraps.

## Abnahme-Checkliste

- [ ] `curl -fsS -o /dev/null https://<DOMAIN>/auth/login` → HTTP 200
- [ ] Zertifikat gültig (Browser / `curl -vI`)
- [ ] `rtc` und `turn` lösen DNS-only direkt zu `203.0.113.10` auf
- [ ] `/rtc?access_token=<ungültig>` antwortet mit LiveKit-`401` und Invalid-Token-Text
- [ ] UFW erlaubt `7881/tcp`, `3478/udp`, `50000:50050/udp`, aber nicht `7880/tcp`
- [ ] Configure: Docker erkannt, Container starten, Schema „installiert“
- [ ] First-Setup: Admin + Firma, Login funktioniert
- [ ] Keine DB-Ports nach außen (nur Loopback / Docker-Netz)
- [ ] Atlas bewusst noch nicht — Guide bekannt

## Referenz-Installation (dieses Projekt)

| | |
|---|---|
| Host | `203.0.113.10` |
| Domain | `simplave.example.com` |
| OS | Ubuntu 24.04 |

## Abgrenzung

- **Nicht** `00_Entwicklung/setup/einrichtung.sh` (veraltete Dev-Einrichtung)  
- **Nicht** `npm run dev:workspace` (lokaler Dev-Simulator)  
- Kein Demo-Snapshot / Dev-Seed in der Produktionsinstallation  
