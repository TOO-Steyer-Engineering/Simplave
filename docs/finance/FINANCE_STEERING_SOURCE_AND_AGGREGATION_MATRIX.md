# Finance Steering A1 — Quellen- und Aggregationsmatrix

Verbindliche Zuordnung **KPI/Modul → Quelle → erlaubte Aggregation → erlaubte Vergleichsachsen → verbotene Mischungen**.  
Ergänzung zu: `FINANCE_STEERING_KPI_CATALOG.md`, `FINANCE_STEERING_BASIC_SPEC.md`.

| KPI/Modul | Primary source of truth | Erlaubte Join-/Aggregationsebene | Erlaubte Vergleichsachsen | Verbotene Mischungen | Hinweise project_id / Stunden / FX |
|-----------|-------------------------|-------------------------------------|---------------------------|----------------------|-------------------------------------|
| Open Receivables (Open Items) | `listOpenItems` / gleicher Pfad wie Worklist | Pro offener Position; Summen **pro Währung** oder mit explizitem Mixed-Handling | Kunde, Status-Bucket, Fälligkeitssegment | AR + AP in einer „Netto“-KPI; AR + Cash ohne klare Definition | project_id nur wenn Open-Item-/Rechnungsmodell Konsistenz herstellt |
| AP Bestand / Aging | `loadApLiabilitiesSteeringData` | Pro Verbindlichkeit / Bucket-Aggregation wie Service | Lieferant, Gesellschaft, Aging-Bucket, Status | AP-Bestand + Zahlungseingang in einer Zahl | Währung je Position; gemischte Summen nur mit Dominanz/Hinweis |
| Cash-In Trend | `getPaymentInflowBuckets` / `finance_payments` | Pro Zahlung → Bucket nach `paid_at` | Zeit (Woche/Monat), Kunde (über Invoice-IDs), Zahlungsstatus | Cash-In + geplanter Outflow als eine Serie | **Kein** `project_id` im aktuellen PaymentRow-Pfad; Erweiterung nur mit Schema/Spec |
| Cash-In Fenstersumme | `getPaymentPeriodTotals` | Gleiche Payments wie Trend | Zeitfenster, Filter wie Query | Mit AP „geplant“ vergleichen ohne Zeit-/Anker-Ausgleich | Währung: aktuell keine Zeilenwährung im Loader — Präsentation nur mit Audit-Hinweis |
| Executed Outflow Serie | `loadExecutedOutflowTimeSeriesForTrend` | Serien gemäß Foundation-Scope | Zeit, Teilquelle (Runs/Reporting/Spesen) je nach Serie | Serien mit unterschiedlichem Anker ohne Umschalt-UI | FX: `displayCurrencyCode` / mixed laut Loader |
| Phase-2 Cash Hub | `loadCashInVsCashOutPhase2Data` | Wie Phase-2-Service spezifiziert | Zentrale Steuerungs-Query | Paarung nur wenn `evaluateComparisonPair` erlaubt | Strikte Einhaltung Phase-2-Grenzen |
| Dunning eligible | Dunning-/Bridge-Services | Wie `getDunningEligible*` definiert | Kunde, Tenant-Regeln | „Eligible“ = „überfällig“ ohne Definition | — |
| Projekt Forecast monetär | `project-cost-forecast-read-model` / PCAR1-Pfade | Pro Zuordnung/Forecast-Zeile wie Read-Model | Projekt, Version (wenn vorhanden) | PCAF2-Daten mit P4/P6-Summen **nicht** in einer Kennzahl | `rate_per_hour_minor`, FX explizit; keine stillen Kursannahmen |
| Budget vs. Actual (bestehend) | `budget-vs-actual-service` | Wie FB*-Docs | Modus (Cash/AP/EPR/…) getrennt | Modi ohne expliziten Moduswechsel mischen | project_id je nach Modus (FPCF1) |
| Employee Payment Run Reporting | `employee-payment-run-reporting` | Run- und Zeilenaggregation wie Service | Run, Status | Lohnsteuerliche Felder mit AR-Forderungen mischen | Währung Run/Policy wie Domain |

## Verbotene Mischungen (global)

1. **PCAF2 ≠ PCAF_HOURS_P4 ≠ PCAF_HOURS_P6** in einer aggregierten KPI ohne Trennlabel.  
2. **Stichtagsbestand (AR/AP)** mit **Bewegungsfenster (Cash)** in derselben Zahl ohne Zeitkorrektur.  
3. **Geplanter** Outflow mit **ausgeführtem** Outflow ohne klare Dual-Spur oder Modus.  
4. **FX-konvertierte** Werte mit **Originalwährung** ohne UI-Kennzeichnung.

## project_id-, Stunden- und FX-Vertrag (Kurz)

- **project_id:** Nur verwenden, wenn die Quelltabelle ihn trägt und die Join-Kette dokumentiert ist (FPCF1 / Zuordnungsmigrationen).  
- **Stunden:** Immer `planned_hours` / Default / uncovered laut PLCA1 — keine Umdeutung.  
- **FX:** Nur über dokumentierte Kursquellen und Stichtage; fehlende Abdeckung → sichtbarer Status, keine gerundete Fiktion.

---

*Review-Zyklus:* Bei neuen Finance-Layern (neue Migration / neuer Loader) diese Matrix vor Merge prüfen.
