# Finance Steering A1 — Währungsreaktivität (Audit & Closure)

**Ziel:** App-weite Nachvollziehbarkeit der **Standard-Anzeigewährung** (Tenant-Settings) und Reaktion auf Änderungen; keine stillen falschen Beträge bei FX-Lücken.

## 1. Inventar: Settings / Provider / Context

| Pfad | Rolle |
|------|--------|
| `tenant_settings.default_currency` | Primäre User-Einstellung (ISO 4217, Katalog `core.currencies`). |
| `tenants.default_currency_code` | Fallback, wenn Settings-Feld leer/ungültig. |
| `loadEffectiveRegionalSettings` | **Zentrale** Server-Leselogik: merged Locale + `defaultCurrencyCode` (ohne Session-Sprach-Override für Zahlenformat-Basis). |
| `regionalFormatters` / `formatCurrencyRegional` | Formatierung: optional `documentCurrencyCode`; fallback auf `rs.defaultCurrencyCode`. |
| `RegionalFormattersProvider` + `useRegionalFormatters` | **Client:** Formatierer aus Layout-Props, neu bei Layout-Revalidation. |
| `src/app/(main)/layout.tsx` | Lädt `regionalSettings` und umschließt die App mit `RegionalFormattersProvider`. |
| `saveRegionalFormatsAction` | Persistenz + `revalidatePath("/", "layout")` + `/dashboard`-Layout → **Server-UI aktualisiert nach Speichern**. |
| `getTenantCurrencyCode` | Direkter Tenant-Read (z. B. Marketplace/Addons); **parallel** zu `default_currency` in Settings — sollte konsistent bleiben (beide aus Tenant/Settings). |
| Redirect `/settings/app/currency` → `/settings/app/locale?section=regional-formats` | Keine verwaisten Currency-Seiten. |

## 2. Inventar: Finance / Projects / Commercials (währungsrelevant)

| Bereich | Anbindung Standardwährung | Bemerkung |
|---------|---------------------------|-----------|
| Finance Overview `page.tsx` | `loadEffectiveRegionalSettings` + `fmt` | Vor Fix: KPI nutzten teils hart `"EUR"` → **Closure: `defaultCurrencyCode`**. |
| Central Steering `central-steering/page.tsx` | lädt `regionalSettings` | Vor Fix: viele `"EUR"`-Literale → **Closure**. |
| `CentralSteeringExecutiveDashboard` | erhält `fmt` vom Server | Vor Fix: KPI + Cash-In-Summary `"EUR"` → **Closure: Prop `displayCurrencyCode`**. |
| Trend Comparison `trend-comparison/page.tsx` | lädt `regionalSettings` | Vor Fix: `FinancePrimaryCashInWindowSummary` mit `"EUR"` → **Closure**. |
| Receivables Reporting | lädt `regionalSettings` | Vor Fix: mehrere `"EUR"` → **Closure**. |
| `FinanceSteeringDetailModules` | nur `formatCurrency` Callback | Vor Fix: intern `"EUR"` → **Closure: `displayCurrencyCode` Prop**. |
| Expected cash flows / Snapshot bundle | `displayCurrencyCode={regionalSettings.defaultCurrencyCode}` | Bereits korrekt angebunden. |
| `FinanceOutflowExecutedSeriesSection` | `series.displayCurrencyCode` + mixed-Hinweis | Korrekt (Domain-Loader). |
| Open Items Zeilen | `currency_code` pro Zeile | Korrekt (Dokumentwährung). |
| Projekt Budget-Forecast / PCAR1 | Tenant-FX-Panels, Tarife | Eigener FX-Vertrag; nicht ersetzt durch globales Layout. |
| PDF/Export | Rechnungs-PDF: `formatCurrencyRegional` + `inv.currency_code`; Finance-CSVs: Zeilenwährung aus Domain | Detaillierte Klassifikation: **`REPO_CURRENCY_LITERAL_AUDIT.md` §7 (RCb)**; neue Exporte weiterhin Dokument vs. Tenant-Default klären. |

## 3. Analyse: Reaktivität bei Settings-Änderung

| Kategorie | Verhalten |
|-----------|-----------|
| **Korrekt reaktiv (Server + Layout)** | Seiten unter `(main)/layout.tsx`: nach `saveRegionalFormatsAction` Revalidation → neuer Server-Render mit neuem `defaultCurrencyCode`. |
| **Nur bei Reload/Navigation** | Gleiches wie oben für RSC; harte Client-only Seiten ohne Layout-Refresh wären betroffen — **Finance-Hauptpfade sind RSC**. |
| **Lokal übersteuert** | Explizite `documentCurrencyCode` / Loader-`currencyCode` (z. B. AP Outflow) — **beabsichtigt**. |
| **Nicht angebunden / Ad-hoc** | Entfernte Literale `"EUR"` in den Closure-Dateien (siehe unten). |
| **Fachlich bewusst nicht umrechenbar** | Multi-Currency-Summen ohne FX: Outflow-Serien zeigen „mixed“; KPIs die Cents ohne Währung summieren → **technische Schuld**, im KPI-Katalog und hier dokumentiert. |

## 4. Priorisierte Lückenliste (vor Closure)

| Prio | Lücke | Risiko |
|------|-------|--------|
| 1 | Hartes `"EUR"` trotz vorhandener `regionalSettings` | Nutzer sieht falsches Währungssymbol nach Umstellung auf z. B. CHF/USD. |
| 2 | Cash-In Loader ohne `currency` im `PaymentRow` | **A3:** `currency_code` selektiert; Aggregation pro Währung / `mixed_without_total` — siehe `FINANCE_STEERING_MULTI_CURRENCY_AGGREGATION_SPEC.md`. |
| 3 | AR-Zentral-Snapshot summiert Cents ohne Währungssplit | **A3b geschlossen:** `computeArSnapshotFromItems` liefert pro Bucket `OpenAmountMinorByCurrencyAggregate` (`mixed_without_total` + `byCurrency` bei mehreren aktiven Währungen; `unifiedSumMinor` nur bei genau einer). |

## 5. Closure-Entscheidung je Lücke

| Lücke | Entscheidung | Umsetzung |
|-------|--------------|-----------|
| L1 | **Schließen** | `defaultCurrencyCode` aus `loadEffectiveRegionalSettings` durchreichen / verwenden in: `finance/page.tsx`, `central-steering/page.tsx`, `CentralSteeringExecutiveDashboard.tsx`, `trend-comparison/page.tsx`, `receivables-reporting/page.tsx`, `FinanceSteeringDetailModules.tsx`. |
| L2 | **Geschlossen (A3)** | `finance_payments.currency_code` im Steering-Loader; `PaymentInflowBucket.byCurrency`; Trend bei Mix: Zähler-Balken + pro-Währung-Beträge. |
| L3 | **Geschlossen (A3 + A3b)** | `OpenItemsAggregates` mit `byCurrency` und `sumOpenCents`/`sumOverdueCents` null bei Mix. **AR-Zentralsnapshot:** `computeArSnapshotFromItems` / `CentralSteeringArSnapshot` — gleicher Vertrag je Teilmenge (open, due today, overdue, not yet due, no due date). **Mahnfähige Summen:** `aggregateDunningEligibleFromItems` / `getDunningEligibleAggregatesForFilters` / `DunningEligibleSummary` nutzen `aggregateOpenAmountCentsByCurrency` (keine stille Einheitssumme bei Mix). |

## 6. FX-Hinweise & fehlende Abdeckung

- Bereits vorhanden: **mixed currency**-Texte bei Outflow-Serien; Phase-2-Hub mit eigener Spezifikation.  
- **Kein** stilles FX: Konvertierung nur mit künftigem FX-Layer + UI-Badge (Projekt-PCAR1 folgt eigener Doku).  
- Fehlende FX-Abdeckung in Summen ohne Währung → **mittelfristig** technischer Fix (L2/L3), nicht durch falsches EUR-Symbol maskieren.

## 7. Tests / Qualität

- `tsc`, `lint`, `build` nach Closure ausführen.  
- Unit: `src/lib/regional/__tests__/format-currency-regional.test.ts` (Fallback auf `defaultCurrencyCode`, explizite Dokumentwährung).  
- Manuelle Prüfung: unter **Einstellungen → App-Sprache & Formate → Währung** wechseln, speichern, Finance-Übersicht und Central Steering erneut laden → Symbole passen zu `defaultCurrencyCode`.

---

**Stand:** A1 L1 im Code; **A3** schließt L2/L3 für den Finance-Steering-Cash-In-Pfad und die Open-Items-KPI-Aggregate (`getOpenItemsAggregates*`). **A3b** schließt L3 für den AR-Zentralsnapshot (`computeArSnapshotFromItems`, UI Central Steering / Expected Cash Flows / Snapshot Bundle / RvL Phase 2) und mahnfähige Aggregationen (`DunningEligibleSummary`); siehe `FINANCE_STEERING_MULTI_CURRENCY_AGGREGATION_SPEC.md`. **A3c** gehärtet Aging-/Status-Buckets und Receivables-Visual-Charts: `AgingBucketSummary` / `ReceivablesStatusSummary` folgen `OpenAmountMinorByCurrencyAggregate` (`mixed_without_total` + `byCurrency`); Balken bleiben zählbasiert; Tooltips/Fußnoten bei Mix ohne stille Einheitssumme und ohne `fx_valued_total`. Unit: `finance-receivables-buckets-a3c.test.ts`.

### Bewusst offen (nach A3c)

- **Finance Plus Receivables Analytics** (Prioritätsbänder, Min-Betrags-Segmente u. ä.): nicht Gegenstand von A3c; bei Bedarf denselben Aggregationsvertrag wie bei Buckets prüfen und dokumentieren.

**Repo-weiter Abschluss (RC):** Harte Standardwährung in weiteren produktiven Finance-/HR-Oberflächen und untergeordneten Finance-Loadern — siehe `REPO_CURRENCY_LITERAL_AUDIT.md` und Guard-Test `repo-currency-literal-ui-guard.test.ts`.
