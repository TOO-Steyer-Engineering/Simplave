# Open Source: Stand

Ziel: Ein einziges, öffentliches Repo mit der blanken Software. Alles, was zu einer Firma
gehört (Domain, Server, Schlüssel, Briefkopf, Logo, Vorlagen, Bankdaten), liegt nur auf dem
jeweiligen Server: in der Env-Datei, der Datenbank und dem Dateispeicher.

## Erledigt

1. **Bezahlte Teile entfernt**
   - Kostenpflichtige Duotone-Icons → Lucide (`src/components/icons/duotone.ts` hält die alten Namen).
   - Alle Zusatzmodule frei (Migration `20261225100000_all_addons_free.sql`); Marktplatz,
     Checkout, Lizenzen, Zahlungs-Webhook und Hersteller-Hub entfernt.
2. **Firmendaten aus dem Code**
   - Namen, Adressen, Telefonnummer, BIN, Domains und Server-IP durch neutrale Beispiele ersetzt
     (Tests, Seeds, Schema-Baseline, Rechtstexte, Doku).
   - Deploy-Skripte lesen die Domain aus der Server-Env-Datei (`scripts/prod/lib/domain.sh`:
     `DOMAIN` → `EASYERP_PUBLIC_APP_URL` → `LIVEKIT_WS_URL`); LiveKit-Vorlage mit Platzhalter
     `__SIMPLAVE_DOMAIN__`; LiveKit-URL wird nicht mehr gegen eine feste Domain geprüft.
   - Dev-Seed-Passwort ersetzt.
3. **Aufgeräumt**: interne Pläne, Berichte, QA-Material, Einmal-Skripte für Kundendaten,
   eingecheckte `node_modules`, Datei mit Supabase-Schlüssel.
4. **Deploy ohne IP im Code**: Server-IP und Domain kommen aus den Repository-Variablen
   `DEPLOY_HOST_IP` und `DEPLOY_DOMAIN`.
6. **README** mit Screenshots, Zielgruppe, Wunschliste und Aufruf zur Mitarbeit; Lizenz AGPL-3.0 (`LICENSE`).
5. **Wächter**: `.github/workflows/secret-scan.yml` prüft jeden Push und Pull Request mit
   gitleaks (Ausnahmen in `.gitleaks.toml`).

## Offen

- **Altes Supabase-Cloud-Projekt löschen** (wird nicht mehr genutzt; sein Schlüssel steht in der alten Git-Historie).
- **Marketing-Website** (`marketing-site/`) und **Betriebsdoku** (`docs/ops/`) vor dem Umzug in
  ein eigenes privates Repo verschieben oder weglassen.
- **Rechtstexte** in der Schema-Baseline sind für ein kommerzielles Produkt geschrieben
  (Hersteller, Lizenzgeber) und gehören für Open Source neu gefasst.
- `CONTRIBUTING.md` und Sicherheits-Kontakt (`SECURITY.md`) anlegen.
- **Urheberrecht** klären (Beiträge aus der Easy_ERP-Zeit).
- **Organisation** anlegen, neues Repo mit einem sauberen ersten Commit, Deploy umstellen,
  altes Repo archivieren.
