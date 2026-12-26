-- KI-Assistent (Atlas): Entwurfsmodus ist Systemstandard, kein Opt-in je Mandant
-- File: 20260726143000_ai_assist_default_enabled.sql
--
-- Ausgangslage: 20260522120000_ai_copilot_foundation.sql hat
-- tenant_settings.ai_assist_mode mit Default 'forbidden' angelegt (Opt-in je
-- Mandant). Dafuer gibt es im Produkt keinen Schreibpfad — kein Settings-Schalter,
-- keine Server-Action. Freischalten war nur per direktem SQL moeglich.
--
-- Wirkung des Fehlers: Atlas antwortete im Chat normal (/api/ai/chat prueft nur
-- den globalen Schalter), verweigerte aber jeden Entwurf mit
-- „Atlas ist fuer diese Firma nicht aktiviert." — inklusive der Aktion
-- „Zahlungserinnerung per Mail", die Atlas selbst angeboten hat.
--
-- Entscheidung: Atlas wird On-Premise pro Kunde mitinstalliert. Die Entscheidung
-- „KI ja/nein" faellt auf Instanz-Ebene (runtime-config.json → ai.enabled) und
-- ueber die Berechtigung `ai.assist`. Der Mandanten-Default ist damit 'draft'.
-- Die Spalte bleibt als *Abschalter* erhalten: 'forbidden' wird weiterhin
-- respektiert (siehe src/lib/ai/ai-assist-policy.ts).
--
-- Idempotent. Keine Daten verlassen die Infrastruktur.

begin;

alter table public.tenant_settings
  alter column ai_assist_mode set default 'draft';

-- Backfill: Jedes vorhandene 'forbidden' stammt aus dem alten Spalten-Default,
-- nicht aus einer bewussten Betreiber-Entscheidung — es gab keine Oberflaeche,
-- ueber die es haette gesetzt werden koennen. Deshalb ist das Nachziehen hier
-- korrekt und laeuft genau einmal (danach existiert kein 'forbidden' mehr,
-- ausser es wird kuenftig explizit gesetzt).
update public.tenant_settings
  set ai_assist_mode = 'draft'
  where ai_assist_mode = 'forbidden';

comment on column public.tenant_settings.ai_assist_mode is
  'KI-Copilot: draft (Entwuerfe, Mensch gibt frei — Default) | auto (reserviert, derzeit ungenutzt) | forbidden (Atlas fuer diesen Mandanten abgeschaltet)';

commit;
