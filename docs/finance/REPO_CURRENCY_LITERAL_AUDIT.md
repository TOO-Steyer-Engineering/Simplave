# Repo-weites Currency-Literal-Audit & Closure (RC)

**Bezug:** `repo_currency_literal_audit_and_closure` (v1.0.0)  
**Ziel:** Harte Währungscodes in **produktiven UI- und Format-Pfaden** auf den bestehenden Vertrag (`loadEffectiveRegionalSettings` → `defaultCurrencyCode`, `regionalFormatters` / `RegionalFormattersProvider`) umstellen; **Domain-Währungen** (Dokument-, Zeilen-, Loader-Felder) unverändert lassen.

## 1. Suchstrategie (RC-01)

Durchsucht wurden u. a. `src/` nach:

- ISO-Codes `EUR`, `USD`, `CHF`, … in TS/TSX
- Mustern `fmt.currency(..., "EUR")`, `currencyCode: "EUR"`, Formular-Defaults
- Loader-Fallbacks mit stillem `EUR`

**Priorisierung:** Produktive `page.tsx`, Komponenten, Finance-Loader vor Tests und Fixtures.

## 2. Klassifikation & Entscheidungen (Auszug produktiver Closure)

| Datei / Pfad | Literal / Muster | Klassifikation | Entscheidung | Zielmechanismus |
|--------------|------------------|----------------|--------------|-----------------|
| `finance-core-accounts-payable/page.tsx` | `fmt.currency(..., "EUR")` | Unzulässiger UI-Hardcode | **Ersetzt** | `regionalSettings.defaultCurrencyCode` |
| `ap-liabilities-steering/page.tsx` | dto. | dto. | **Ersetzt** | dto. |
| `receivables-vs-liabilities-phase-2/page.tsx` | dto. (AP-KPIs) | dto. | **Ersetzt** | dto. |
| `open-items/page.tsx` | dto. (Segment-Kacheln) | dto. | **Ersetzt** | dto. |
| `finance-plus-receivables-analytics/page.tsx` | dto. | dto. | **Ersetzt** | dto. |
| `FinanceSnapshotBundleSection.tsx` | AP-Open KPI mit `"EUR"` | dto. | **Ersetzt** | Prop `displayCurrencyCode` (bereits vom Layout) |
| `hr-core-assets/page.tsx` | Anschaffungspreis mit `"EUR"` | dto. | **Ersetzt** | `loadEffectiveRegionalSettings` |
| `hr-core-payroll/PayrollClient.tsx` | `fmt.currency(..., "EUR")` | dto. | **Ersetzt** | `useRegionalFormatters().settings.defaultCurrencyCode` |
| `finance-core-orders/.../OrderDetailClient.tsx` | `Intl` + Default `EUR` | Unzulässiger paralleler Formatter | **Ersetzt** | `useRegionalFormatters().currency` mit `order.currency_code` |
| `ap-liabilities-steering-service.ts` | Fehler-/Leer-Fallback `currencyCode: "EUR"` | Stiller Standard in Produktivloadern | **Ersetzt** | Parameter `defaultDisplayCurrencyCode` (vom Aufrufer aus Regionalsettings) |
| `finance-central-steering-service.ts` | indirekt über `loadApLiabilitiesSteeringData` | dto. | **Ersetzt** | zusätzlicher Parameter durchgereicht |
| `finance-expected-cash-flows-loader.ts` | Dominant-/Leer-Fallback `"EUR"` | dto. | **Ersetzt** | `tenantDefaultCurrencyCode` in `derive*` / Dominant-Hilfen |
| `finance-outflow-time-series-loader.ts` | `normalizeCurrency` / leere Serie `"EUR"` | dto. | **Ersetzt** | `defaultDisplayCurrencyCode` Parameter |
| `finance-trend-comparison-loader.ts`, `finance-snapshot-bundle-loader.ts`, `cash-in-vs-cash-out-phase-2-service.ts` | fehlende Tenant-Default-Durchreichung | Architektur-Lücke | **Geschlossen** | Parameter `defaultDisplayCurrencyCode` an untergeordnete Loader |

## 3. Bewusst erlaubte Hard-Codes (RC-04)

| Bereich | Begründung |
|---------|------------|
| `load-effective-regional-settings.ts` — finaler Fallback `"EUR"` wenn weder Tenant noch Settings gültig | Zentraler **letzter** ISO-Fallback der App, nicht UI-spezifisch |
| `regional/types.ts` — `FALLBACK_EFFECTIVE_REGIONAL` / Default-Typfelder | Definierte Fallback-Struktur für Provider |
| `getTenantCurrency.ts` — `?? "EUR"` bei fehlendem Tenant/User | Expliziter Notfall-Pfad (nicht Finance-UI) |
| Formular-`<select defaultValue="EUR">` / Optionslisten EUR, USD, CHF | **Beabsichtigte** Eingabeoptionen, keine Anzeige-Standardlogik |
| `plus-addons.ts` — `currency: "EUR"` | Produkt-/Preis-Katalog (bewusst) |
| `company/defaults.ts`, Seeds, **Tests**, **Mocks**, SEPA-/Bank-Fixtures | Test- oder Integrationsdaten mit fiktiver Währung |
| `receivables-vs-liabilities-foundation.ts` — Normalisierung leerer Codes zu `"EUR"` | **Manuell prüfen** bei nächster Multi-Currency-Erweiterung; derzeit Foundation für Cross-Domain-Evaluierung |
| `PayrollClient` — CSV-Zeile `total_amount_EUR` | DATEV-/Export-Feldbezeichnung, nicht UI-Formatierung |
| Domain-Felder `invoice.currency_code`, `row.currencyCode`, Loader `*.currencyCode` aus DB | **Domain-Vertrag** — nicht durch Tenant-Default ersetzen |

## 4. Manuell prüfen / technische Schuld

| Thema | Notiz |
|-------|--------|
| AP-Aging-Zeilen ohne `currencyCode` in KPI nur mit `sumRemainingMinor` | Weiterhin Formatierung mit **Tenant-Default**; echte Multi-Currency-Buckets wären eigener A3-ähnlicher Vertrag |
| `budget-vs-actual-service`, `finance-overview-aggregates`, `open-items-service`, FEPR-Read-Model u. a. | Rohzeilen: **`normalizeFinanceCurrencyCode`** (`finance-currency-aggregation.ts`) — technischer ISO-Platzhalter bei leerer DB, **kein** Tenant-Default; siehe RCb §7 |
| PDF/CSV-Exporte | RCb: klassifizierte Pfade in §7; neue Exporte weiterhin Dokumentwährung vs. Tenant-Default prüfen |
| `finance/invoices/actions.ts` — `currency_code: … ?? "EUR"` | **manual_review** / Legacy-Anlagepfad; nicht RCb-Export-Scope |
| `employee-payment-runs/actions.ts`, `plan-budget/actions.ts` — Formular-Fallback `"EUR"` | Explizite Eingabe-Defaults; kein stilles Export-Formatting |

## 5. Tests & Guard Rails (RC-05)

- Angepasst: `finance-expected-cash-flows-loader.test.ts`, `finance-outflow-time-series-loader.test.ts`
- Neu: `src/lib/regional/__tests__/repo-currency-literal-ui-guard.test.ts` — verhindert erneutes `fmt.currency(..., "EUR")` auf gelisteten Finance-Flächen; **RCb:** erweitert um zentrale Finance-Export-/PDF-Routen + Invariante Rechnungs-PDF (`formatCurrencyRegional` + `inv.currency_code`)

## 6. Validierung

Siehe Projekt-Skripte: `npx tsc --noEmit`, `npm run lint`, `npm test -- --run src/lib/finance/__tests__/`, `npm test -- --run src/lib/regional/__tests__/`, `npm run build`.

---

**Stand:** Umsetzung RC-02–RC-05 im Code; vollständige Zeilenliste aller EUR-Vorkommen im Repo ist bewusst **nicht** statisch (zu volatil); diese Datei dokumentiert **Entscheidungen** und **Ausnahmen**. Für Steering-spezifische Pfadlogik siehe weiter `FINANCE_STEERING_CURRENCY_REACTIVITY_AUDIT.md`.

## 7. RCb — Export / PDF / CSV / Service-Fallbacks (`repo_currency_literal_rcb_export_pdf_service_currency_clarification`)

**Ziel:** Offene Export-, PDF-, CSV- und Rohdaten-Service-Pfade klassifizieren; keine stillen **Anzeige**-EUR-Fallbacks in produktiven Exportpfaden; Dokumentwährung vs. Tenant-Default trennen.

### 7.1 Klassifikation: Export-, PDF- und CSV-Routen (Finance)

| Datei | Klassifikation | Entscheidung / Begründung |
|-------|----------------|---------------------------|
| `finance/invoices/[invoiceId]/export.pdf/route.ts` | **Dokumentwährung** | `loadEffectiveRegionalSettings` + `formatCurrencyRegional(regional, minor, inv.currency_code)` — Symbol/Locale aus Tenant, Betrag in **Rechnungswährung** |
| `finance/invoices/export.csv/route.ts` | **Dokumentwährung (Zeile)** | Spalte `currency` = `finance_invoices.currency_code`; Beträge als Roh-Cents ohne Formatter |
| `finance/open-items/export.csv/route.ts` | **Dokumentwährung (Zeile)** | Zeilen-/Positionswährung aus Domainfeldern (kein `fmt.currency`/`EUR`-Literal im Route-Code) |
| `finance/finance-core-accounts-payable/export.csv/route.ts` | **Dokumentwährung (Zeile)** | dto. |
| `finance/payments/export.csv/route.ts` | **Dokumentwährung (Zeile)** | dto. |
| `finance/finance-plus-receivables-analytics/export.csv/route.ts` | **Dokumentwährung / analytisch** | CSV aus analytischen Zeilen mit `currency_code`; kein Tenant-Default statt Zeilenwährung |
| `finance/customers/export.csv/route.ts` | **Domain / kein Währungsformat** | Stammdaten-Export ohne Betragsformatierung |

### 7.2 Service- und Rohdaten-Fallbacks (RCb-Scope)

- Offene `?? "EUR"` / `String(… ?? "EUR")` in produktiven Finance-Services (Budget/Ist, Overview, Open Items, AP, FEPR-Reporting, RvL Phase 2, Employee-Payment-Run-Read-Model u. a.) sind auf **`normalizeFinanceCurrencyCode`** umgestellt oder bereits damit konsistent dokumentiert: **Bucket-/Schema-Fallback**, nicht `defaultCurrencyCode` des Tenants.
- **`ISO_FALLBACK` = `"EUR"`** in `normalizeFinanceCurrencyCode`: bewusst **technischer** Platzhalter bei fehlendem ISO-Feld (siehe Kommentar in `finance-currency-aggregation.ts`); keine Ersetzung durch `loadEffectiveRegionalSettings` in reinen Aggregations-/CSV-Zeilenpfaden.

### 7.3 Bewusst offen (nach RCb)

- Gemischte Semantik in künftigen Exporten (Management-Gesamtsicht vs. Belegzeilen) → Fall-für-Fall **manual_review** wie in RC §4.
- `receivables-vs-liabilities-foundation.ts` — weiterhin **technische Schuld** / Multi-Currency-Erweiterung (RC §3).
