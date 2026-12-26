# Legal Runtime – P2.Final Handover-Paket

## 1. Themenblock von P2.1 bis P2.16 + P2.Final

Der Legal-Runtime-Block deckt u. a. ab: Enforcement, Tenant-Overview, Publisher/Content-Pack, Review/QA, Konsistenz, Pre-Legal-Freeze, Handover, Signoffs, Residual Risks, External Review, Counsel Feedback, Post-Review-Revisions, Decision Log, Counsel Closure, Release Control, Runtime-Aktivierung, Acceptance-Backlog, Reminder/Escalation, SLA/Governance, Work-Queue inkl. Paging/Filter/Saved Views, Assignment & Workload, Routing Presets & Triage Playbooks, Compliance Evidence Snapshots & Audit Delivery, Runtime Health.

**P2.Final** bündelt: Release-Readiness-Doku, **Operations & Diagnostics**-UI, UX-Polish (Queue-Metriken, Leerzustände, Schnellfilter, Export-Hinweis), Export-Dateinamen, Tests, Abschlussdoku.

## 2. Systemgrenzen

- Kein Ersatz für externes Ticketing, BI-Suite oder Messaging; Fokus bleibt Legal Runtime innerhalb der App.
- Diagnose-UI zeigt **keine** Endnutzer-PII in der Aktivierungs-Timeline (`performed_by` wird nicht angezeigt).
- Queue-Logik wird nicht dupliziert; Schnellfilter nutzen bestehende `LegalWorkQueueFilter`-Semantik.

## 3. Betriebsannahmen

- Supabase-Projekt aktiv, Schema `legal` vollständig migriert.
- Tenant-Kontext für Tenant-Admins über `profiles.tenant_id`.
- Berechtigung `legal.admin` für Admin-/Support-Ansichten.

## 4. Support-Hinweise

- **Health:** `/settings/legal/admin/runtime-health`
- **Aggregierte Diagnose:** `/settings/legal/admin/operations-diagnostics` (Health-Summary, Queue-Totals, Reporting-Kurzset, Automation/Presets/Playbooks/Saved Views, 7-Tage-Zähler Aktivierungs-Audit, Blocker-Hinweise, letzte Audit-Zeilen).
- **Tenant-Betrieb:** `/settings/tenant/legal-runtime` (Queue, Snapshots, Policy, SLA).

## 5. Folgeoptionen (optional)

- Tieferes query-seitiges Pushdown für sehr große Tenants (siehe Performance-Dokument).
- Vereinheitlichte Trace-Sicht über alle Event-Tabellen (derzeit Schwerpunkt Aktivierungs-Audit + bestehende Module).

## 6. Themenblock abgeschlossen / optionale Restpunkte

- **Abgeschlossen:** Must-haves aus P2.Final inkl. Checkliste, Handover, Diagnose-UI, Guard-konforme Aggregationen, Export-Filename-Veredelung, Finalisierungs-Tests, dokumentierte Performance-Entscheidung.
- **Optional / bewusst begrenzt:** siehe `LEGAL_RUNTIME_P2_FINAL_DEFERRED.md`.
