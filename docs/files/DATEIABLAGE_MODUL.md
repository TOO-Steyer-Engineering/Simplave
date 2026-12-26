# Dateiablage-Modul (oCIS)

**Stand:** August 2026 — Stufe 1 (Explorer + Teilen im Mandanten + TUS) abgeschlossen und im Menü
erreichbar (`/dashboard/files`), sofern der Modulschalter aktiv ist und `files.read` vorliegt.

Persönlicher Space, Unternehmens-Space und eingehende Freigaben sind nutzbar: Ordner anlegen,
umbenennen, löschen, navigieren, Dateien hoch- und herunterladen (wiederaufsetzbar per TUS),
Freigaben an Kolleginnen im selben Mandanten erteilen und entziehen. Die Ablage selbst liegt in
oCIS; EasyERP ist Hülle, Anmeldung und Oberfläche.

Design-Grundlage: `docs/superpowers/specs/2026-08-21-files-ocis-drive-design.md`. Dieses Dokument
beschreibt nur, was tatsächlich gebaut wurde — bei Abweichungen zwischen Spec und Code gilt der
Code.

---

## Aufbau

### Schema und Speicherung

Eigenes Schema `files` (wie `notes`/`mail`), drei Tabellen, RLS auf jeder einzelnen:
`tenant_spaces`, `user_identities`, `entity_folders`. Dateien, Ordner, Versionen, Papierkorb und Freigaben liegen
**ausschließlich in oCIS** — Postgres merkt sich nur die Zuordnung Unternehmens-Space ↔ Mandant
(`files.tenant_spaces.drive_id`) und den Zwischenspeicher Profil ↔ oCIS-Kennung
(`files.user_identities.ocis_user_id`). Letzteres ist keine Quelle: die Zuordnung ließe sich
jederzeit über LibreGraph neu ermitteln.

Modulschalter: `public.tenant_settings.files_module_enabled` (Vorgabe `false`). Ohne aktiven Schalter
leitet `/dashboard/files` auf `/settings/modules/files` um.

Drei Mandanten-Klammern im Schema (Unique-Indizes, zusammengesetzter FK auf `profiles`):

- `drive_id` eindeutig — sonst schrieben zwei Mandanten in denselben oCIS-Space.
- `ocis_user_id` eindeutig — sonst landete eine Freigabe bei der falschen Person.
- `(profile_id, tenant_id)` gebunden — sonst wäre ein Profil aus Mandant A mit `tenant_id` von B
  lesbar.

Geschrieben wird ausschließlich über den Service-Role-Client der Bereitstellung; `authenticated`
hat nur `SELECT` über RLS. Kein `DELETE` auf den Tabellen — Kaskaden bei Mandant/Profil-Löschung
räumen auf.

Migrationen: `20260822090000_files_core.sql`, `20260822090100_files_permissions.sql`,
`20260824130000_files_entity_folders.sql`. Das Schema
`files` steht in `PGRST_DB_SCHEMAS` (`src/lib/runtime/postgrest-db-schemas.ts`); PostgREST muss
danach neu gestartet werden.

### EasyERP als OIDC-Anbieter

oCIS vertraut EasyERP — nicht umgekehrt im Browser. Die Person bleibt in der ERP-Sitzung; die BFF
stellt serverseitig kurzlebige Bearer-Tokens aus (`src/lib/files/oidc-tokens.ts`, RS256, `kid`
fest aus `data/runtime-config.json`). Keine Tabelle mit Nutzer-Geheimnissen.

| Endpunkt | Pfad |
|---|---|
| Discovery | `/.well-known/openid-configuration` |
| JWKS | `/api/files/oidc/jwks.json` (`alg: "RS256"` — Pflicht, nicht Zierde) |
| userinfo | `/api/files/oidc/userinfo` |

Der `issuer` wird an **einer** Schreibstelle normalisiert (abschließender Schrägstrich entfernt)
und danach byte-exakt überall verwendet — in Discovery, im `iss`-Claim und als `OCIS_OIDC_ISSUER`
des Containers. Abweichungen führen zu 401 ohne erkennbaren Grund.

Claims: `sub` = `profiles.id`, `roles` = genau ein Wert (`ocisUser` oder `ocisAdmin`), kurzes
`exp`. Tokens werden pro Person im Arbeitsspeicher zwischengespeichert (`src/lib/files/access.server.ts`).

Zwei getrennte Identitäten (Sicherheitsauflage 4):

- **`withUserToken`** — alles, was Dateiinhalte betrifft (`token` im Kontext).
- **`withServiceToken`** — Verwaltung: Unternehmens-Space anlegen, fehlende oCIS-Nutzer vor dem
  Teilen anlegen (`serviceToken` im Kontext — absichtlich anderer Feldname).

`access.server.ts` importiert nur `ocis-graph`, nicht WebDAV/TUS — die Verwaltungsidentität kann
so keine Dateiinhalte anfassen.

Konfiguration: `files`-Block in `data/runtime-config.json`, gelesen über
`getRuntimeFilesConfig` / `getFilesConfig` mit prozesslokalem Zwischenspeicher
(`src/lib/files/config-cache.server.ts`).

### oCIS-Container

Gestartet über `startOcisContainer` / `DEFAULT_OCIS_OPTIONS` in
`src/lib/runtime/docker.server.ts`:

| Eigenschaft | Wert |
|---|---|
| Image | `owncloud/ocis:8.2.0` (festgenagelt, kein `latest`) |
| Container | `easyerp-ocis` |
| Netz | `easyerp-net` |
| Interne URL | `http://easyerp-ocis:9200` (`OCIS_INTERNAL_URL`) |
| Volumes | `easyerp-ocis-config:/etc/ocis`, `easyerp-ocis-data:/var/lib/ocis` |
| Host-Port | **keiner**, wenn die App mit im `easyerp-net` läuft (Sim). Läuft die App
  auf dem Host (`systemd` / Native-Dev), veröffentlicht `scripts/prod/ensure-files-ocis.sh`
  Port 9200 **nur** auf `127.0.0.1`; `files.externalUrl` ist dann
  `http://127.0.0.1:9200`. Niemals `0.0.0.0`. |

Vor dem ersten Start: einmaliges `ocis init`, wenn das Config-Volume leer ist. Die Leer-Prüfung
läuft über einen Wegwerf-Container mit `--entrypoint /bin/sh` — nicht über den Standard-Entrypoint
des Images.

Eingebaute oCIS-Dienste `idp` und `web` sind ausgeschlossen (`OCIS_EXCLUDE_RUN_SERVICES=idp,web`).

### Spaces

| Bereich in der Oberfläche | Herkunft in oCIS |
|---|---|
| Persönlich | persönlicher Space; oCIS legt ihn beim ersten Zugriff an |
| Unternehmen | Projekt-Space pro Mandant; einmalig über Verwaltungsidentität, Zeile in
  `files.tenant_spaces`. Der Ordner `ERP` ist reserviert und in diesem Tab unsichtbar. |
| Vorgänge | synthetischer Bereich (`cases`); physisch `ERP/{kind}/{folderKey}/` im
  Unternehmens-Space. Sichtbar nur mit demselben Fachrecht wie die Detailseite.
  Zuordnung in `files.entity_folders`. |
| Geteilt mit mir | `GET /graph/v1beta1/me/drive/sharedWithMe` |
| Meine Freigaben | `GET /graph/v1beta1/me/drive/sharedByMe` — synthetischer Bereich, kein oCIS-Drive |

Der virtuelle Shares-Drive (`driveType: "virtual"`) wird aus der Bereichsauswahl herausgefiltert.
„Meine Freigaben“ listet nur die **eigenen ausgehenden** Freigaben der angemeldeten Person
(`GET /api/files/shares`). Die Kennungen `outgoing` und `cases` dürfen nie an WebDAV oder den
Space-Wächter. Unternehmens-Routen weisen jeden Pfad `ERP` oder darunter mit `not_found` ab.

**Space-Wächter** (`src/lib/files/space-guard.ts`): Jede vom Browser gelieferte `driveId` wird gegen
die erlaubte Liste geprüft (`listMyDrives` ∪ `sharedWithMe`). Projekt-Spaces zusätzlich gegen
`files.tenant_spaces` des wirksamen Mandanten (`isTenantBoundDrive`) — sonst bliebe der
Unternehmens-Space von Mandant A nach Wechsel zu Mandant B lesbar. Fehlender Zugriff und fehlende
Existenz ergeben denselben Code (404, kein Datenabfluss).

### Dateioperationen (BFF)

Der Browser spricht **ausschließlich** `/api/files/*`. Keine `webDavUrl`, keine TUS-Location, kein
Token im Netzwerk-Protokoll.

| Route | Aktion |
|---|---|
| `GET /api/files/spaces` | Bereiche laden, Unternehmens-Space bereitstellen |
| `GET /api/files/list` | Ordnerinhalt (`PROPFIND`) |
| `GET /api/files/download` | Datei herunterladen (Stream, `Content-Disposition: attachment`). `?inline=1` nur für Bilder, PDF und Text — nie HTML |
| `POST /api/files/folder` | Ordner anlegen (`MKCOL`) |
| `PATCH /api/files/entry` | Umbenennen/Verschieben (`MOVE`) |
| `DELETE /api/files/entry` | Löschen (`DELETE` → Papierkorb in oCIS) |
| `POST /api/files/upload` | TUS-Sitzung anlegen. In der Oberfläche: Knopf oder Datei auf die Tabelle ziehen |
| `PATCH/GET /api/files/upload/[sessionId]` | Abschnitt senden / Offset abfragen |
| `GET/POST/DELETE /api/files/share` | Freigaben lesen, erteilen, entziehen |
| `GET /api/files/share/recipients` | Kolleginnen des Mandanten für den Dialog |
| `GET /api/files/shares` | Eigene ausgehende Freigaben (`sharedByMe`) — braucht `files.read` |
| `GET /api/files/cases` | Fallliste (ERP + Mapping) |
| `GET /api/files/cases/entries` | Inhalt eines Fallordners |
| `POST /api/files/cases/folder` | Ordner im Fall |
| `POST /api/files/cases/upload` | TUS-Sitzung im Fall |
| `GET /api/files/cases/download` | Datei aus dem Fall |
| `PATCH/DELETE /api/files/cases/entry` | Umbenennen / Löschen im Fall |

Atlas fragt dieselbe Liste über die Domäne `files` (nicht in der allgemeinen Übersicht),
z. B. „Was habe ich geteilt?“ oder „Wer sieht den Testordner?“.

Implementierung: `src/lib/files/ocis-graph.ts` (LibreGraph), `ocis-webdav.ts` (WebDAV),
`ocis-paths.ts` (Pfadkodierung: `$` und `!` genau einmal kodieren, `..`-Prüfung nach jeder
Dekodierungsrunde), `ocis-tus.ts` (Upload-Sitzungen im Arbeitsspeicher, Location bleibt intern).

Pfade sind **entkodiert**, solange sie durch unseren Code laufen; kodiert wird an der WebDAV-Grenze.

Freigaben: echte oCIS-Freigaben (`invite` / Berechtigung löschen). Rollen-Kennungen werden zur
Laufzeit aufgelöst (`resolveShareRoles`), getrennt für Ordner und Dateien. Zielperson muss dem
selben Mandanten angehören — serverseitig doppelt geprüft, nicht nur in der Auswahlliste.

### Rechte

Vier Schlüssel über `public.role_permission_matrix()`:

| Schlüssel | Bedeutung |
|---|---|
| `files.read` | Modul sehen, Dateien laden |
| `files.write` | hochladen, Ordner, umbenennen, löschen |
| `files.share` | Freigaben erteilen/entziehen (bewusst getrennt von `write`) |
| `files.manage` | Modulschalter (`/settings/modules/files`), Unternehmens-Space-Verwaltung |

Navigation: `getFilesSidebarVisible` (`src/lib/files/files-nav.ts`) — Modulschalter **und**
`files.read`. Route `/dashboard/files`, Eintrag unter Notizen vor Office.

Innerhalb eines Space entscheidet oCIS über Sichtbarkeit; ERP-Rechte entscheiden, ob jemand das
Modul überhaupt benutzen und welche Aktionen auslösbar sind.

### Oberfläche

Explorer: `src/app/(main)/dashboard/files/FilesClient.tsx` mit Komponenten unter
`src/components/files/`. Am Rechner Bereich links und Inhalt rechts; am Handy sequenziell mit
Zurück über den Shell-Header (`useIsMobile`) — nicht das feste Grid aus dem Notizen-Modul.

Upload-Fortschritt und Fortsetzen nach Abbruch: `src/lib/files/upload-client.ts` (Abschnittsgröße
8 MB). Fehlercodes → übersetzte Meldungen (`src/lib/files/error-messages.ts`). Bei
`ocis_unavailable` erscheint ein Banner statt einer leeren Tabelle.

Einstellungen: `/settings/modules/files` (Schalter, `files.manage`).

Systemstatus: `/settings/data-hosting/status/` — Zeile für oCIS, reine Erreichbarkeitsprüfung
(`src/lib/files/ocis-status.ts`, `GET /graph/v1.0/me` mit Verwaltungs-Token, keine URLs/Tokens in
der Antwort).

---

## Reverse-Proxy vor der App

Die BFF leitet TUS an oCIS weiter. Drei Punkte brechen Uploads sonst stillschweigend ab — auch
wenn kleine Dateien noch funktionieren:

1. **`/data`-Pfad durchlassen.** Schritt 1 des Uploads beginnt unter `/dav/…`, die TUS-Location
   aus Schritt 1 zeigt aber auf `/data/<jwt>`. Ein Proxy, der nur `/dav/` kennt, bricht jeden
   Upload nach dem ersten `POST` ab.
2. **Anfrage-Pufferung aus.** Für `PATCH`-Abschnitte muss der Body gestreamt werden
   (`proxy_request_buffering off` bei nginx o. Ä.) — sonst puffert der Proxy und bricht große oder
   langsame Übertragungen ab.
3. **Körpergrenze hoch.** `client_max_body_size` (nginx) bzw. das Äquivalent muss mindestens der
   größten erwarteten Datei entsprechen; die effektive Grenze setzt zusätzlich die Space-Quota in
   oCIS.

In der Docker-Sim spricht die App oCIS direkt im Netz `easyerp-net` — diese Regeln betreffen
Produktions-Setups mit externem Reverse-Proxy vor Next.js.

---

## Prüfen

- Einheitentests und Runtime:

  ```bash
  npx vitest run src/lib/files src/lib/runtime
  npx tsc --noEmit
  npx eslint src/lib/files src/app/api/files 'src/app/(main)/dashboard/files' src/components/files
  ```

- oCIS ohne Host-Port: `docker port easyerp-ocis` (leer in Prod/Sim).

- Erreichbarkeit intern: Container läuft im Netz `easyerp-net`, BFF nutzt `http://easyerp-ocis:9200`.

---

## Grenzen dieser Stufe

Bewusst nicht enthalten:

- **Öffentliche Links** und Freigaben an Externe.
- **Desktop- und Mobil-Clients** (bräuchten öffentlichen oCIS-Endpunkt plus vollständigen
  OIDC-Fluss mit `authorization_endpoint` / `token_endpoint`).
- **ownCloud-Web** als zweite Oberfläche.
- **Federation (OCM)** zwischen Installationen.
- **Öffnen von Office-Dateien** aus der Ablage — Klick zeigt eine Vorschau
  für Bilder, PDF und Text; Office bleibt Download. Hover nennt die Freigaben.
- **Migration** von Dokumenten-Hub, Office-Dateien oder Notiz-Anhängen.
- **Mehrere Unternehmens-Spaces** pro Mandant (`files.tenant_spaces` ist 1:1).
- **Volltextsuche** über Dateiinhalte.
- **Papierkorb-Oberfläche** — oCIS führt Papierkorb pro Space, Wiederherstellen über unsere UI fehlt.

Bewusst in Kauf genommen:

- **oCIS kennt keine Mandanten.** Trennung nur durch EasyERP (Freigaben auf Mandanten-Profile,
  `files.tenant_spaces`, Space-Wächter). Direkter oCIS-Zugriff sähe eine flache Nutzerliste.
- **Abmeldung wirkt nicht sofort** auf bereits ausgestellte Tokens — kurze `exp` ist die
  Gegenmaßnahme.
- **Gruppen werden nicht abgebildet** — Freigaben gehen an Personen, nicht an ERP-Rollen oder
  Abteilungen.
- **Init-Probe nutzt `/bin/sh`.** Die Leer-Prüfung des Config-Volumes läuft über einen
  Wegwerf-Container mit explizitem Shell-Entrypoint, nicht über den Standard-Entrypoint des
  oCIS-Images.
