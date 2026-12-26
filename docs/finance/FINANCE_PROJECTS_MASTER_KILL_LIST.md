# Finance + Projects — Master Kill-List (Sharp v2)

**Quelle:** `finance_projects_master_completion_audit_sharp_v2.json` (MSA-03)  
**Modus:** Nur Audit — keine Bereinigung durchgeführt.  
**Klassifikation:** `delete_candidate` | `merge_candidate` | `repair_before_close` | `keep_but_later` | `needs_decision`

---

## Pflichtfelder je Eintrag

| item | pfad | typ | problem | warum_problematisch | einstufung | empfohlene_folgeaktion |
|------|------|-----|---------|---------------------|------------|-------------------------|
| Duplikat-Page-Datei Abnahmen | `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx` | route_file_duplicate | Kein gültiger `page.tsx`-Entry; nahezu identisch zu `page.tsx` | Repo-Hygiene, Review-Lärm, falsche Annahme „zwei Implementierungen“ | **delete_candidate** | Diff gegen `page.tsx`; bei Gleichheit löschen (Implementierung außerhalb Audit). |
| Abnahmen-Oberfläche nur „Coming soon“ | `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx` | half_finished_ui | Nur `common.comingSoon`, keine Fachdaten | Aus Navigation erreichbar ohne belastbare Funktion — trifft Regel „halbfertige UI ohne saubere Datenquelle“ | **repair_before_close** | Fachscope definieren (Ist-Stunden/Abnahmeobjekte) + Datenquelle + Rechte **oder** bis dahin nicht als fertiger Workspace-Pfad ausweisen. |
| Finance „Partners“-Stubseite | `src/app/(main)/dashboard/finance/partners/page.tsx` | thin_surface | Fast nur Gruppenbeschreibungstext | Technisch erreichbar; Nutzen vs. Tree-Einstieg (Kunden/Lieferanten direkt) unklar — IA-Duplikat-Risiko | **needs_decision** | Entweder zu echtem Hub ausbauen oder auf Redirect/Remove nach IA-Entscheid prüfen (s. `FINANCE_PROJECTS_IA_DASHBOARD_CONSOLIDATION.md`). |
| Push-Kanal (Steering External Delivery) | `src/lib/finance/` + Doku `docs/finance/FINANCE_STEERING_A12C_CHANNELS.md` (stichwort Push) | stubbed_channel | Kein produktiver Provider | Falsche Go-Live-Erwartung wenn als „fertiger Kanal“ kommuniziert | **keep_but_later** | Explizit als grau/stub in Release und Ops-Runbooks führen. |
| Projektreports ohne gleichwertige Testtiefe | `src/app/(main)/dashboard/projects/reports/**` | coverage_gap | Viele `page.tsx`, wenige gezielte Tests im Repo sichtbar | „Export/Report produktiv nutzbar“ nicht belegbar ohne Smoke/E2E | **repair_before_close** | Mindestkatalog Smoke-Tests oder manuelle Freigabenliste pro Report-Route dokumentieren. |
| Gesamter RLS-/Policy-Nachweis | `supabase/migrations/*.sql` (gesamt 318 Dateien) | verification_debt | Keine Matrix „Surface → Policy → Rolle“ in diesem Audit | Unter Sharp-Regeln blockiert **Grün** für Sicherheitsdimension | **repair_before_close** | Matrix erstellen (Stichprobe reicht nicht für Gesamtabschluss). |
| Steering-Delivery Betriebsnachweis | `docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md` + API `external-delivery/*` | ops_gap | Cron/Secrets/Remote-DB nicht im Repo belegt | Ohne Betrieb kein belastbares Go-Live für Mail/Digest | **repair_before_close** | Remote-Migrationsliste + Cron + Resend/From wie Go-Live-Dokus — kein Code-Kill, aber **Close-Blocker** bis entschieden. |

---

## Nicht Kill-List (bewusst)

- **Mehrere** Finance-Analyse-Hubs (`steering`, `central-steering`, `trend-comparison`, …): fachlich dokumentiert, **keine** automatische „merge_candidate“ ohne Produktentscheid — **needs_decision** nur auf IA-Ebene, nicht auf dieser Liste als Löschkandidat.

---

## Priorität hoch (vor sauberem Close mindestens entscheiden)

1. `page 2.tsx` (delete/merge).  
2. RLS-Matrix vs. Sharp-Grün-Kriterien.  
3. Steering-Delivery Ops (Cron/Remote).  
4. Abnahmen-Route: reparieren oder Scope zurückstufen.
