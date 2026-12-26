# Finance + Projects — Master Completion Matrix

**Audit:** `finance_projects_master_completion_audit.json` (MPA-02)  
**Stand Repo:** 2026-04-13 (Messung: `page.tsx` Finance **82**, Projects **55**; Lib-Tests Finance **85**, Projects **17**)  
**Status-Vokabular:** abgeschlossen · weitgehend abgeschlossen · teilweise abgeschlossen · technisch vorhanden aber nicht sauber integriert · nur lokal bestätigt · go-live-offen · bewusst später

Legende **Tests:** U = Unit/Lib-Tests vorhanden (Stichprobe), UI = React-Komponententests, E2E = End-to-End (im Repo nicht als durchgängiger Finance/Projects-E2E-Katalog nachgewiesen).

| Bereich / Modul | Fachlich | UI / Routing | Grafik / KPI | Rechte / RLS | Schnittstellen | Tests | Go-Live | Offen / später |
|-----------------|----------|--------------|--------------|--------------|----------------|-------|---------|----------------|
| Finance Steering A1–A12d | weitgehend abgeschlossen | abgeschlossen (`steering`, `FinanceSectionTree`, `finance-core-nav`) | abgeschlossen (Single-View, Trends, Phase-2-Hubs) | nur lokal bestätigt (Code: `finance.read` / `finance.manage`; volle RLS nur via Migrationen/Runtime) | weitgehend (Outbox/Digest API, steering-ops) | U stark (~85 Dateien) + UI Steering | go-live-offen (Cron/Resend/Remote-Migrations; s. Go-Live-Dokus) | Push Provider bewusst später |
| Finance Overview / KPI-Strip | weitgehend | abgeschlossen | weitgehend | wie oben | eingebettete Module | U teilweise | go-live-offen | — |
| Central Steering / Trend / Phase-2-Vergleiche | weitgehend | abgeschlossen | weitgehend | wie oben | kanonische Loader dokumentiert in Specs | U stark | go-live-offen | — |
| Receivables / Open Items / Dunning | weitgehend | abgeschlossen | teilweise (Reporting-Visuals) | wie oben | Brücken zu Dunning | U mehrfach | go-live-offen | Collections-Tiefe fachlich abhängig |
| AP / Vendor Runs / Liabilities Steering | weitgehend | abgeschlossen | weitgehend | wie oben | Export route.ts | U mehrfach | go-live-offen | — |
| Payments / Confirmations / FEPR | weitgehend | abgeschlossen | teilweise | wie oben | Exporte, Workflow | U mehrfach | go-live-offen | — |
| Expense / Documents / Registry | teilweise bis weitgehend | abgeschlossen | teilweise | wie oben | Dokumentketten | U lückenhafter als Steering | go-live-offen | Viewer/PDF punktuell je Route |
| Plan-Budget / BvA / Actual Families | weitgehend (Foundation-Dokus) | abgeschlossen | weitgehend | wie oben | FPBF1/FBAS1/FCMB1 Pfade | U mehrfach | go-live-offen | Projekt-Allokation siehe separate FP*-Docs |
| Projects Hub / Reports / Portfolio | teilweise bis weitgehend | abgeschlossen | teilweise | `requireProjectsRead` + RLS nicht im Einzelnen verifiziert | KPI: `projects-dashboard-hub-kpis` | U wenig (Hub) / Reports variabel | go-live-offen | Viele Reports ohne gleich tiefe Testdichte wie Finance-Lib |
| Projekt Commercials + Finance Read Model | weitgehend | abgeschlossen | weitgehend (Tracking + monetärer Stunden-Forecast) | Projektzugriff | `finance_invoices` + Freigaben + Forecast-Read-Models | U (Read-Model + Forecast) | go-live-offen | EUR-Fallback nur Anzeige bei leerer Liste (s. Hauptaudit) |
| Stunden-Forecast / Budget-Forecast / Plan Forecast | weitgehend | abgeschlossen | weitgehend | wie oben | PCAF/PCAR kanonisch laut Tests | U stark im `project-cost-forecast`-Block | go-live-offen | Ist-Stunden vs Forecast: gekoppelt über **projectId** + getrennte Read-Models — keine zweite KPI-Wahrheit behauptet, Vergleichsfähigkeit fachlich zu validieren |
| Exports PDF/CSV (Finance/Projekt) | weitgehend | Deep-Links | — | wie oben | 16× `route.ts` unter `dashboard/finance` + Projekt-CSV | punktuell | go-live-offen | — |
| Workflow / Notifications / Delivery / Ops | weitgehend (Steering-Block) | steering-ops Settings | Diagnostics UI | `finance.manage` | Cron-auth, Outbox | U stark (A11/A12) | go-live-offen | Produktions-Cron/Secrets |

**Befund Navigation:** Duplikat-Datei `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx` — **technisch vorhanden aber nicht sauber integriert** (Next.js nutzt üblicherweise nur `page.tsx`); bereinigen oder dokumentieren, nicht als zweite Route behandeln.

**Hinweis:** „Abgeschlossen“ für Rechte/RLS ist hier **nicht** behauptet: vollständiger Policy-Nachweis erfordert gezieltes SQL/Migrations-Review pro Tabelle — im Audit nicht durchgeführt.
