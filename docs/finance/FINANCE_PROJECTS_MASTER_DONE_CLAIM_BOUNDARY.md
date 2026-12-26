# Finance + Projects — Done-Claim-Grenze (Ultra v3)

**Quelle:** `finance_projects_master_completion_audit_ultra_v3.json` (MUA-04)  
**Zweck:** Exakt festlegen, **was** nach diesem Audit unter „**fertig**“ (Done-Claim) **mitzählen darf** und **was nicht**.

---

## 1. Definition „fertig“ (Ultra)

Ein Bereich **zählt** für einen ehrlichen **Done-Claim** **nur**, wenn **gleichzeitig** gilt:

1. **Fachlich** für den definierten Umfang vollständig (kein nur-Platzhalter in produktiver Navigation).  
2. **UI/Route** sichtbar angebunden (nicht nur Datei im Repo).  
3. **Kanonische Datenquelle** für die Hauptdarstellung benannt und im Code nachvollziehbar.  
4. **Rechte/RLS** für diesen Surface-Typ **belastbar nachgewiesen** (Matrix oder gleichwertiger Audit, nicht nur `requirePermission` im Page-Header).  
5. **Qualitätsnachweis:** relevante **Lib-Tests und/oder dokumentierte Smoke-/E2E-Läufe** für die Kernpfade — **fehlender Nachweis** = **kein Done**.  
6. **Go-Live** (wo relevant): **Remote/Betrieb** für Delivery/Cron/Secrets **erfüllt** oder der Done-Claim **beschränkt** sich explizit auf „nur In-App ohne Mail“ o. ä. **schriftlich**.

---

## 2. Was **darf** ab jetzt als „fertig“ gezählt werden?

**Antwort für Modul-Buckets (Finance + Projects gesamt):** **Nichts** im Sinne von **`close_now`** aus der Close-or-Cut-Matrix — **`done_claim_zaehlt_mit` = 0** für alle **14** Zeilen in `FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md`.

**Erlaubt sind** nur **teilweise** Formulierungen, die **nicht** „vollständig fertig“ behaupten, z. B.:

- „**Finance Steering** ist im **Repository** auf hohem Reifegrad (Loader, Tests, UI), **ohne** behaupteten produktiven Mail/Digest-Betrieb.“  
- „**Projekt-Commercials** zeigt **Forecast und Finanz-Read-Model** mit **requireProjectsRead**, **ohne** abgeschlossene mandantenweite RLS-Zertifizierung.“

Diese Formulierungen sind **kein** globaler Done-Claim.

---

## 3. Was **darf nicht** als „fertig“ mitgezählt werden?

Alles mit `close_or_cut` ≠ `close_now`, insbesondere:

| Kategorie | Beispiele |
|-----------|-----------|
| **close_after_fix** | Gesamter operativer Finance-Block, Projects-Reports, Exports ohne Smoke, Steering-Delivery ohne Betrieb |
| **needs_product_decision** | Bucket „Ist-Stunden / Abrechnung / Forecast-vs-Ist“ bis Produktklärung |
| **cut_or_merge / exclude** | Kill-List: Abnahmen-Platzhalter, `page 2.tsx`, irreführende Stubs — aus Done-Claim **herausrechnen** |
| **defer_explicitly** | Push-Kanal — **explizit** ausgenommen |

---

## 4. Konsequenz für Kommunikation

- **Verboten:** „Finance und Projects sind **vollständig** abgeschlossen.“  
- **Zulässig:** „Steering-Core ist **repo-reif**; **Go-Live und Sicherheitsmatrix** sind **offen**; mehrere Workspace-Teile sind **Platzhalter** oder **ohne Smoke**.“

---

## 5. Verweise

- `FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md`  
- `FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md`  
- `src/lib/finance/finance-projects-master-audit-ultra-scope.ts`
