# Finance + Projects — Bedingungen vor ehrlichem „Grün“-Gesamtabschluss

**Quelle:** `finance_projects_master_completion_audit_sharp_v2.json` (MSA-05)  
**Bezug Ampel-Regeln:** Grün nur mit **fachlich + UI + Datenquelle + rechte_rls** belastbar positiv und ohne schwere Go-Live-Lücke.

---

## Must-fix (ohne diese kein Sharp-Grün für den Gesamtblock)

1. **RLS-/Policy-Matrix** für alle Finance- und Projects-CRUD-/Read-Surfaces, die personen- oder mandantenbezogene Daten zeigen — **Evidence:** Migrationen existieren (`supabase/migrations/`, 318 Dateien), **Nachweis Mapping** fehlt.  
2. **Steering External Delivery Go-Live** — **Evidence:** `FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`, API `external-delivery/outbox` + `digest`. **Fehlt:** Remote-Migrationsabgleich, Cron mit Secret, Mail-Provider/From nach Vorgabe.  
3. **Kill-List Hochpriorität entscheiden** — mindestens `page 2.tsx` und **Abnahmen**-Platzhalter (`FINANCE_PROJECTS_MASTER_KILL_LIST.md`).  
4. **Smoke-/Ops-Nachweis** für exportkritische und reportkritische Routen (Finance CSV/PDF, Projects Reports/CSV) — derzeit **kein** flächendeckender Nachweis im Repo.

---

## Later (blockiert ehrlichen Abschluss nicht, wenn explizit ausgeschlossen)

1. **Push-Provider** (Steering) — stubbed, **grau** halten.  
2. **Finance Partners-Stubseite** — IA-Entscheid (Ausbau vs. Redirect).  
3. **E2E-Regression** gesamter Finance+Projects — optional nach Must-fix.  
4. **Vereinheitlichung mehrerer Analyse-Hubs** — Produkt/IA, kein technischer Kill ohne Entscheid.

---

## Konsequenz

Solange **Must-fix 1–2** offen sind, ist ein **modulweises Ampel-Grün** nach JSON-Definition **nicht** begründbar — unabhängig von Lib-Testgrün.
