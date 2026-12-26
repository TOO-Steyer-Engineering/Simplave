# Finance Steering A1 — KPI-Katalog (Stufe 1)

Kanonischer, bewusst **kleiner** KPI-Katalog. Jede Kennzahl muss mit der **Quellenmatrix** konsistent sein. Erweiterungen nur per neue Zeile hier + Matrix.

Spalten: **Name** | **Definition** | **Quelle(n)** | **Zeitlogik** | **Filter** | **Währung** | **Nicht-Mischregeln** | **Grenzen**

---

## K1 — Offene Forderungen (Brutto, Open Items)

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | Offene Forderungen (Summe / Anzahl) |
| **fachliche Definition** | Summe der offenen Posten aus kanonischer Forderungs-/Open-Items-Liste zum Bewertungsstichtag; Anzahl offener Positionen. |
| **zugelassene Quelle(n)** | `listOpenItems` / Open-Items-Read-Model (gleicher Pfad wie Worklist). |
| **Zeitlogik** | Stichtag (`asOf` / Fälligkeitslogik wie im Service). |
| **Filterverhalten** | Kunde, Status (open/partial/overdue), ggf. weitere nur wenn in Open-Items-Semantik definiert. |
| **Währungslogik** | Zeilenweise `currency_code` wo vorhanden; **Summen über mehrere Währungen** nur mit expliziter Domänenregel (sonst Hinweis „gemischt“ / keine Summe). Präsentation: Tenant-Default für rein informative Aggregat-UI bis vollständige Multi-Currency-Spezifikation. |
| **Ausschlüsse / Nicht-Mischregeln** | Nicht mit AP-Verbindlichkeiten oder Zahlungsausgang netten. Nicht mit Mahnbetrag ohne Bridge-Spec vermischen. |
| **bekannte Grenzen** | Zentrale Steuerungs-KPIs, die Cents ohne Währungsspalte summieren, sind fachlich riskant — siehe Audit. |

## K2 — Überfällige Forderungen

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | Überfällige Forderungen (Summe / Anzahl) |
| **fachliche Definition** | Teilmenge K1 mit Überfälligkeitsflag / due_date &lt; asOf gemäß Open-Items-Regeln. |
| **zugelassene Quelle(n)** | dieselbe wie K1. |
| **Zeitlogik** | wie K1. |
| **Filterverhalten** | wie K1. |
| **Währungslogik** | wie K1. |
| **Ausschlüsse** | Keine Doppelzählung mit „due today“ außerhalb definierter Buckets. |
| **bekannte Grenzen** | wie K1. |

## K3 — Verbindlichkeiten AP (Bestand / Aging)

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | AP offen, nach Fälligkeit / Aging-Buckets |
| **fachliche Definition** | Restbeträge offener AP-Positionen; Aggregation nach Aging-Service. |
| **zugelassene Quelle(n)** | `loadApLiabilitiesSteeringData` / AP-Steering-Query-Pfad. |
| **Zeitlogik** | Prozessfenster + asOf je nach Modul (siehe AP-Query). |
| **Filterverhalten** | Lieferant, Gesellschaft, AP-Status wenn kanonisch. |
| **Währungslogik** | Währung aus AP-Daten (`currencyCode` je Teilsumme); gemischte Währungen nur mit UI-Hinweis (Outflow-Serien). |
| **Ausschlüsse** | Nicht mit AR oder Cash-In netten. |
| **bekannte Grenzen** | Gemischte Währungen in Summen — explizite Dominanz- oder Split-Logik in jeweiligen Loadern beachten. |

## K4 — Cash-In (bewegt, Zahlungseingänge)

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | Zahlungseingänge im Fenster (Summe / Anzahl) |
| **fachliche Definition** | Aggregation aus `finance_payments` nach `paid_at` und Filter (Status, Kunde über Rechnung). |
| **zugelassene Quelle(n)** | `getPaymentPeriodTotals`, `getPaymentInflowBuckets` / `finance-steering`. |
| **Zeitlogik** | Fenster `from`–`to`; Buckets Woche/Monat UTC nach Service. |
| **Filterverhalten** | Kunde, Zahlungsstatus, Forderungsstatus (wenn in Query verdrahtet). |
| **Währungslogik** | Loader summiert aktuell **ohne** Währungsspalte im PaymentRow — Darstellung nutzt **Tenant-Default als Präsentationswährung** (siehe Audit); echte Multi-Currency erfordert Erweiterung des Datenpfads. |
| **Ausschlüsse** | Nicht als „erkanntes Cash“ ohne Zahlungsstatus-Regeln verwenden. |
| **bekannte Grenzen** | Multi-Currency-Zahlungen im gleichen Fenster können falsch summiert sein — fachlich kennzeichnen oder Loader erweitern. |

## K5 — Ausgeführter Auszahlungs-Outflow (AP/Runs/Spesen je nach Scope)

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | Executed Outflow (Zeitreihe / Fenstersumme) |
| **fachliche Definition** | Kanonischer Outflow nach `finance-outflow-time-series-loader` inkl. Scope- und Foundation-Reasons. |
| **zugelassene Quelle(n)** | `loadExecutedOutflowTimeSeriesForTrend` und verbundene Services. |
| **Zeitlogik** | Anker (executed_at / created_at / expense_date) je nach Teilserie — **nicht** mischen. |
| **Filterverhalten** | Wie Trend-/Steering-Query (Kunde, AP, Zeitraum). |
| **Währungslogik** | `displayCurrencyCode` aus Loader/Dominanz; **mixed currency** → UI-String „mixedCurrency“. |
| **Ausschlüsse** | Keine Kombination mit Cash-In zu einem „Netto-Cash“ in A1 ohne eigene Spec. |
| **bekannte Grenzen** | Scope-Gaps (Foundation-Reason) sind sichtbar zu machen. |

## K6 — Mahnfähig / Dunning-eligible (falls im Steuerungskontext)

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | Mahnfähige Beträge / Anzahl |
| **fachliche Definition** | Gemäß Dunning-/Bridge-Read-Model zum Tenant. |
| **zugelassene Quelle(n)** | `getDunningEligibleSummary` / Aggregates-For-Filters. |
| **Zeitlogik** | Stichtag / Tenant-Regeln wie im Service. |
| **Filterverhalten** | Kunde wenn unterstützt. |
| **Währungslogik** | Tenant-Default für Summen ohne einheitliche Zeilenwährung; sonst Zeilenwährung. |
| **Ausschlüsse** | Nicht gleichsetzen mit „überfällig“ ohne Bridge-Definition. |
| **bekannte Grenzen** | Abhängig von Legacy-Bridge-Konfiguration. |

## K7 — Project Finance / monetärer Stunden-Forecast (Snapshot)

| Feld | Inhalt |
|------|--------|
| **KPI-Name** | Monetarisierter Forecast (Projekt) |
| **fachliche Definition** | Aus PCAR1-/Kostenforecast-Read-Model: Stunden × Tarife inkl. explizitem FX-Vertrag wo vorgesehen. |
| **zugelassene Quelle(n)** | `project-cost-forecast-*` Read-Models; keine alternativen Excel-Pfade. |
| **Zeitlogik** | Planungsfenster des Forecasts (nicht mit Ist-Zahlungsdatum tauschen). |
| **Filterverhalten** | Projekt-Scope. |
| **Währungslogik** | Dokumenten-/Tarifwährung + FX-Layer wie in Projekt-UI dokumentiert. |
| **Ausschlüsse** | Strikte Trennung PCAF2 / P4 / P6 — keine Vermischung in einer KPI-Zahl. |
| **bekannte Grenzen** | Ohne vollständige FX-Matrix: Hinweise aus Projekt-Spec. |

---

*Pflege:* Bei neuen KPIs Matrix-Datei und dieses Dokument gemeinsam aktualisieren.
