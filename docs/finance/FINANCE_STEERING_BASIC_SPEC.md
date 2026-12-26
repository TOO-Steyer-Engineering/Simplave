# Finance Steering A1 — Basic Spec (Single-View)

**Status:** Konzeptionelle Grundlage (A1)  
**Bezug:** `finance_steering_a1_basic_spec_and_currency_audit_closure`  
**Abgrenzung:** PLCA1 / Planungskalender / Stunden-Monetarisierung gilt als abgeschlossen und wird hier nicht neu auditiert oder umgebaut.

## 1. Zielbild des Blocks

A1 definiert einen **zentralen Finance-Steuerungsblock**: eine einheitliche Analyseoberfläche mit gemeinsamer Filterlogik, Zeitachse und Vergleichslogik. Er baut **ausschließlich auf kanonischen Wahrheiten** auf (`project_id`, geplante/uncovered Stunden, `rate_per_hour_minor`, expliziter FX-/Währungsvertrag). Es werden **keine Parallelwahrheiten** für Steuerungs-KPIs eingeführt.

## 2. Single-View-Konzept statt Seitenzoo

- **Eine** primäre Steuerungsansicht (Executive / Management-Steering) mit **einem Hauptchart bzw. Haupttrendpanel** als visuellem Anker.
- **Globale Filterleiste** oberhalb aller Module derselben Ansicht.
- **Wenige** unterstützende Module (KPI-Leiste, Snapshots, Listen) **unterhalb** des Hauptpanels — **keine** Vervielfachung ähnlicher Trend-/Zeitreihen-Seiten mit jeweils eigener Sichtlogik.
- Navigation zu Detailseiten (Worklists, Beleg, Projekt) bleibt möglich; sie ersetzen **nicht** die gemeinsame Steuerungslogik durch Duplikate.

## 3. Leitplanken / Nicht-Ziele

- Keine heuristische Umdeutung von Tag, Tagessatz, Stunden oder Projektbezug.
- Keine verdeckte Vermischung von PCAF2, PCAF_HOURS_P4 und PCAF_HOURS_P6.
- Keine stille Währungsumrechnung: aktive **Anzeige-/Bewertungswährung** und, wo relevant, **FX-Basis** müssen erkennbar sein.
- Keine UI-first-Implementierung ohne fachliche Definitionsmatrix (KPI-Katalog + Quellenmatrix).
- FX ist **transparenter Layer** — keine stillen Wertänderungen durch Heuristiken.

**Nicht-Ziele A1 Basic:**

- Freier Dashboard-Baukasten.
- Viele separate Spezialcharts pro Unterthema.
- Saved-Views-/Preset-Explosion.
- Vollständige Budget-vs-Ist-/Multi-Szenario-Landschaft in A1.

## 4. Basic vs. Plus

| Aspekt | A1 Basic | Plus / spätere Stufen |
|--------|----------|------------------------|
| Steuerungs-Shell | Single-View mit globalem Filter + Haupttrend | Erweiterte Szenarien, zusätzliche Achsen nach Spec |
| KPI-Katalog | Kompakt, belastbar definiert | Erweiterung nur mit neuer Quellen-Zeile in Matrix |
| Vergleich | Kennzahl A vs. B, Bezug A vs. B (gleiche Seite) | Zeitraum A vs. B voll technisch, komplexere Achsen |
| Personalisierung | Minimal | Saved Views, Rollen-Dashboards (gesondert spezifizieren) |

## 5. Modulübersicht (A1 Basic — Kernmodule)

1. **Executive Overview / KPI-Leiste** — aggregierte Kennzahlen unter globalen Filtern.  
2. **Zentrales Trendpanel** — Cash-In-Bewegung, Outflow o. ä. nach kanonischen Loadern.  
3. **Open Receivables Snapshot** — Anbindung an Open-Items-/Forderungswahrheit.  
4. **Overdue / Dunning-orientierter Risikoblock** — konsistent mit Mahn-/Worklist-Semantik.  
5. **Inflow vs. Outflow Snapshot** — nur wo Paarung fachlich sauber (keine Netto-Mischung über verbotene Grenzen).  
6. **Project Finance / monetärer Stunden-Forecast Snapshot** — strikt getrennt von anderen PCAF-Pfaden, nur kanonische Read-Models.

## 6. Globale Filterlogik

- **Zeitraum** (von/bis, ggf. Presets).  
- **Zeitgranularität** (Tag / Woche / Monat / Jahr — soweit Datenlage und Performance erlauben).  
- **Firma/Gesellschaft**, sofern kanonisch im Tenant verfügbar.  
- **Projekt**, **Kunde**, **Status** nur mit klarer, kanonischer Semantik.  
- **Anzeigewährung / Bewertungswährung:** Default aus **Tenant-Regionalsettings** (`tenant_settings.default_currency` mit Fallback `tenants.default_currency_code`); optionale **explizite View-Override-Regel** nur nach späterer Spec, nicht still.

## 7. Vergleichslogik

- **Kennzahl A vs. Kennzahl B** innerhalb derselben Filter- und Zeitlogik.  
- **Bezug A vs. Bezug B** (z. B. Gesamt vs. Projekt) für dieselbe Kennzahl, ohne Seitenwechsel.  
- **Zeitraum A vs. Zeitraum B:** in A1 vorbereiten/andokumentieren, technisch vollständig optional später.  
- **Forecast vs. Ist** nur dort, wo dieselbe Wahrheit bzw. explizit erlaubte Quellen — keine Vermischung unvereinbarer Aggregationsebenen.

## 8. Währungs-/FX-Vertrag (Kurzfassung)

- Settings-Währung = **Default-Anzeigewährung** der Steuerungsoberfläche (wenn nicht lokal bewusst überschrieben).  
- Änderung der Einstellung soll **per Layout-Revalidation** zu neu gerenderten Server-Ansichten führen; Client-Komponenten nutzen `RegionalFormattersProvider` aus dem Layout.  
- **Basiswerte** in der DB ändern sich nicht durch Anzeigewährung.  
- Wo **nur Summen ohne Zeilenwährung** existieren, ist die Darstellung als **Präsentationswährung** (Tenant-Default) zu kennzeichnen — echte Multi-Currency-Summen erfordern eigene Domänenlogik (siehe Audit-Dokument).  
- Fehlende FX-Abdeckung: **kein** stilles Falschen — Hinweis/Unvollständigkeit.

## 9. Rollen-/Scope-Grundsätze

- Sichtbarkeit der Steuerung richtet sich nach **Finance-/Projekt-Rechten** des Tenants (bestehende Permission-Pfade).  
- Keine KPI ohne klare Datenquelle und Leserecht auf diese Quelle.  
- Plus-Module nur bei aktivierten Addons (bestehende Flags).

## 10. Offene Grenzen / bewusste Nicht-Bestandteile der ersten Stufe

- Vollständige **Multi-Currency-Aggregation** mit FX für alle Steuerungs-KPIs (teilweise noch Domänen-Thema; siehe Audit).  
- **Echtzeit**-Updates ohne Navigation (WebSockets) — nicht Ziel von A1.  
- **Globale Suche** über alle Finanzobjekte in der Steuerungs-Shell.  
- Beliebige **Benutzer-Overrides** der Währung pro View ohne Spec — nicht Teil von A1.

## 11. A4 — Vergleich (Umsetzungsstand)

- **Kanonischer URL-Vertrag** (`finance-steering-single-view-query`): `compare_mode` `metric_vs_metric` | `period_vs_period` | `reference_a_vs_b` | `none`; Auflösung über `resolveFinanceSteeringSingleViewComparison` mit expliziten **blocked**-Message-Keys (keine stille Näherung). **`reference_a_vs_b`** bleibt nur aus **URL-/Legacy-Kompatibilität** im Resolver erkennbar; in der **UI** ist die Option aus dem Vergleichs-Dropdown entfernt. Alte Links mit `reference_a_vs_b` werden wie **`none`** behandelt und zeigen einen **Hinweis** (`compareReferencePairUnsupportedNote`), damit keine falsche Erwartung an zwei unabhängige Referenzobjekte entsteht.
- **period_vs_period:** Vorperiode = gleiche Kalenderlänge (inkl. Endpunkte), unmittelbar vor `dateFrom`; nur wenn Bucket-Anzahl mit aktuellem Fenster übereinstimmt. Cash-In: bei Multi-Currency in einem der Fenster **Zahlungsanzahl-Balken** für beide Perioden; bei unterschiedlicher Einzel-Dokumentwährung zwischen den Fenstern **blockiert**. Executed outflow: **blockiert**, wenn eines der Fenster gemischtwährig ist.
- **metric_vs_metric:** nur **cash_in** ↔ **cash_out_executed** im gleichen Fenster; **open_receivables** als Sekundärmetrik **blockiert**; bei multi-currency Cash-In-Fenster **blockiert**. Outflow primär + Cash-In sekundär: bei gemischtem Cash-In sekundär Zahlungsanzahl-Balken mit Fußnote zu gemischten Skalen.
- **reference_a_vs_b:** bewusst **nicht implementiert** (keine zweite Referenz in der URL); siehe ersten Bullet zu UI/Legacy-URLs.
- **Company / legal entity:** UUID liegt im Query und wird ins **AP-Fenster** (`legalEntityId`) serialisiert; die **Outflow-Zeitreihe** filtert `legalEntityId` derzeit **nicht** — Hinweis in UI/i18n; keine halbe Parallelsemantik als „voll gefiltert“.

## 12. A4b — Absicherung, Tests, Plus-Receivables

- **Trendpanel:** `FinanceSteeringTrendPanel` ist mit **Vitest** und serverseitigem Markup (`*.test.tsx`) abgedeckt (einzelne Metrik, Metrik vs. Metrik, Periode vs. Periode inkl. Fußnoten bei Zählbalken/Längen-Mismatch).
- **Finance Plus — Receivables Analytics:** Offene Summen und Tabellen nutzen bei **mehreren Dokumentwährungen** Aufsummierung **pro ISO-Code** ohne stillen FX; Hilfetexte und KPI weisen auf fehlende „eine“ Mandanten-Anzeigesumme hin (`kpiSumOpenMultiCurrencyHint` u. a.). Hilfsfunktionen `sumOpenAmountsByCurrency` / `formatPlusOpenAmountsByCurrencyLine` sind per Unit-Test abgesichert.
- **i18n:** Steuerungs-Single-View-Strings (`steeringSingleView`) inkl. Vergleichs- und Referenz-Hinweise sind in **en, de, es, fr, it, nl, pl, ru** nachgezogen, soweit für A4b relevant. **A4b i18n closure:** `modules`, `sources` und `footer` sind in allen acht Locales inhaltlich lokalisiert; `reasonKey` für das Projekt-PCAF-Modul nutzt die flachen Pfade `finance.steeringSingleView.modules.needProject` usw., passend zur Nachrichtenstruktur.

---

*Verknüpfte Artefakte:* `FINANCE_STEERING_KPI_CATALOG.md`, `FINANCE_STEERING_SOURCE_AND_AGGREGATION_MATRIX.md`, `FINANCE_STEERING_CURRENCY_REACTIVITY_AUDIT.md`.

## 13. A5 — Saved Views, Presets, personalisierte Arbeitskontexte

- **Vertrag:** Persistenz nutzt ausschließlich das kanonische `FinanceSteeringSingleViewQuery`-Modell im JSON-Envelope `{ v: 1, query }` (`finance-steering-saved-views.ts`). Keine zweite Query-Semantik. Nicht gespeichert werden u. a. Snapshot-/KPI-Ergebnisse, aufgelöste Regionaldefaults, Modul-Sichtbarkeit (nicht Teil des A2-URL-Vertrags).
- **Arten:** Persönliche Views pro Benutzer/Tenant in `finance_steering_saved_views` (RLS: `has_finance_role`, nur Eigentümer). **System-/Starter-Presets** statisch im Code (`finance-steering-saved-view-presets.ts`). **Organisatorische Presets** (A6) in `finance_steering_org_presets` mit `scope` `tenant` | `team`, getrennt von persönlichen Views; gleicher JSON-Envelope `{ v: 1, query }`.
- **UI:** Kompakte Zone in der bestehenden Single-View-Filterleiste (`FinanceSteeringSingleViewFiltersSection`): Presets anwenden, persönliche Views speichern/überschreiben/umbenennen/löschen, Entwurf vs. URL, Blocked-Vergleich (A4-Message-Key), Hinweis bei `display_currency_mode=document`.
- **Deep Links:** Weiterhin reine URL-Query; nach Anwendung einer View/Preset kann ein kurzlebiger SessionStorage-Hinweis „Angewendet …“ angezeigt werden (kein Ersatz der URL-Wahrheit).
- **Rechte:** Server Actions prüfen `finance.read` / `finance.write` / `finance.manage` analog zur Seite; Schreiboperationen auf die eigene Zeilenmenge über RLS.

## 14. A5b — Saved Views: Dialoge, Vertrauen/Drift, Produktionsreife

- **Keine Browser-`prompt`/`confirm`/`alert` für Kernflows:** Umbenennen, Löschen und Überschreiben laufen über **Radix-Dialoge**; Erfolg und Fehler über ein **dismissbares Feedback-Banner**.
- **Query-Signatur:** Jede geladene persönliche Zeile enthält `querySignature` (kanonische Signatur über `financeSteeringSingleViewQuerySignature`); leer, wenn der gespeicherte Payload nicht parsebar ist.
- **Transparenz:** Kurz erklärt, dass die **URL nach „Anwenden“** maßgeblich ist; bei angewendeter persönlicher View werden **URL-Signatur vs. gespeicherte Signatur** angezeigt (exakt, Drift, ungültiger Payload).
- **Status-Legende:** Badges für Preset, persönliche View, nur URL, geänderter Entwurf, blockierter Vergleich, partiell/Drift, Übereinstimmung mit gespeichertem Query.
- **Apply-Feedback:** Kurzer Ladezustand beim Anwenden einer gespeicherten View (Navigation/Transition); SessionStorage-Hinweis „Angewendet …“ unverändert laut A5.
- **i18n:** Alle neuen UI-Strings unter `finance.steeringSingleView.savedViews.*` in **en, de, es, fr, it, nl, pl, ru**.
- **Bewusst später (nicht A5b):** — erledigt in A6 für organisatorische Presets; siehe Abschnitt 16.

## 15. A5c — Saved Views: UI-Testabschluss

- **Ort:** `src/components/finance/__tests__/FinanceSteeringSingleViewFiltersSection.a5c.test.tsx` (jsdom, RTL) und `finance-steering-single-view-filters-test-harness.ts` (typisierte Test-Fixtures).
- **Abdeckung:** Kernflows Save, Apply (inkl. kanonischer `serialize`/`push`), Rename, Delete, Overwrite; disabled/Loading-Zustände; Radix-Dialoge und Feedback-Banner; Trust/Drift/invalid payload/exakte Signatur; `comparisonBlockedReasonKey` + Document-Mode-Hinweis; Preset- vs. URL- vs. Modified-Status; SessionStorage-Apply-Rehydration.
- **Regional/Currency:** Keine Änderung an Produktions-Regional- oder Währungslogik; Mocks nur für `next/navigation`, `useT`, Server Actions und `next/link`.
- **Bewusst offen:** Kein E2E gegen echte Supabase-RLS; volle Formular-/Datumskombinatorik der gesamten Filterzeile nur über bestehende Lib-Tests; Radix-Portale werden über `role="dialog"` bzw. Textassertions abgefragt.

## 16. A6 — Organisatorische Presets (Tenant / Team)

### 16.1 Governance und Scopes

| Art | Speicherort | Sichtbarkeit (Lesen) | Anlegen / Archiv / Empfehlung |
|-----|-------------|----------------------|--------------------------------|
| **System / Starter** | Code (`finance-steering-saved-view-presets.ts`) | Alle mit Finance-Steering-Zugang | nicht editierbar |
| **Persönlich** | `finance_steering_saved_views` | nur Eigentümer | Eigentümer (`has_finance_role`) |
| **Organisatorisch tenant** | `finance_steering_org_presets` (`scope = tenant`) | alle `has_finance_role` im Tenant (aktive Zeilen; archivierte nur für berechtigte siehe RLS) | `finance.manage` |
| **Organisatorisch team** | `finance_steering_org_presets` (`scope = team`) | alle `has_finance_role` im Tenant (aktiv) | `finance.write` oder `finance.manage` (Update/Delete team: Eigentümer mit `finance.write` oder `finance.manage`; `finance.manage` kann zusätzlich archivierte team-Zeilen des Tenants sehen gemäß RLS) |

**Empfohlen-Flag** (`is_recommended`): setzen/entfernen nur über UI/Actions mit `finance.manage` (Server-seitig abgesichert).

### 16.2 Persistenz und RLS

- Tabelle `finance_steering_org_presets`: `tenant_id`, `scope`, `name`, `query_payload` (Envelope wie A5), `is_archived`, `is_recommended`, `created_by`, Timestamps.
- Eindeutiger Name pro aktivem (`NOT is_archived`) Eintrag: `(tenant_id, scope, lower(name))`.
- RLS orientiert an `current_tenant_id()`, `has_finance_role()`, `has_permission('finance.write'|'finance.manage')` je nach Operation und `scope`.

### 16.3 Actions und Anwenden

- Server Actions in `finance-steering-org-presets.ts` (list, create, update, archive, unarchive, set recommended, install templates, resolve URL).
- **Anwenden:** wie A5 über `serializeFinanceSteeringSingleViewQuery` / Router-Navigation; SessionStorage-Hinweis mit `kind: org`.
- **Blockierte Queries:** Speichern/Update verweigert, wenn `resolveFinanceSteeringSingleViewComparison` einen Block auslöst (`blocked_query`).

### 16.4 UI

- `FinanceSteeringSingleViewFiltersSection`: Reihenfolge Starter → organisatorisch (Tenant/Team, Badges, kompakte Verwaltung) → persönlich.
- Vertrauen: Hinweise zu geteilten Presets, Rollen, Drift/Signatur wie bei persönlichen Views.

### 16.5 Kuratierte Templates

- `finance-steering-org-preset-templates.ts`: kleiner Satz zulässiger Queries; Installation durch `finance.manage` (idempotent nach Name).

### 16.6 i18n / Tests

- Strings unter `finance.steeringSingleView.savedViews.*` (inkl. `org*`) in **en, de, es, fr, it, nl, pl, ru**.
- Lib-Tests: `finance-steering-org-preset-templates.test.ts`, `finance-steering-org-presets.test.ts`; UI-Harness für A5c um org-Props ergänzt.

## 17. A7 — Verteilung, Adoption, Defaulting

### 17.1 Priorität: explizite URL vor Server-Defaulting

- **Explizit:** Sobald mindestens ein kanonischer Single-View-Suchparameter gesetzt ist (`from`, `to`, `preset`, `grain`, `company`, `project`, `customer`, `status`, `primary_metric`, `secondary_metric`, `compare_mode`, `compare_reference`, `display_currency_mode`), greift **kein** serverseitiger Redirect auf ein empfohlenes Organisations-Preset.
- **Implizit:** Nur bei **vollständig leerem** kanonischen Query (keine der genannten Keys mit Wert) darf die Steering-Seite einen **Redirect** ausführen: erster **empfohlener**, nicht archivierter Organisations-Preset mit A4-tauglicher Query → serialisierte URL inkl. `a7_entry=org_recommended`.

### 17.2 Nicht-Vertrags-Parameter `a7_entry`

- `a7_entry` ist ein **reiner Hinweis** in der URL (Einstiegssignal), **kein** Bestandteil des A2-Parse-Vertrags (`parseFinanceSteeringSingleViewQuery` ignoriert ihn).
- Erlaubte Werte (Konstanten): `org_recommended`, `dashboard_context`.
- Nach Redirect bzw. nach Navigation ist die **serialisierte kanonische Query** die fachliche Wahrheit; `a7_entry` dient nur Trust-/Copy in der UI.

### 17.3 Dashboard → Steering (Handoff)

- Die Finance-Overview baut einen Link mit kanonischer Query, abgeleitet aus dem **Finance-Steering-Query** der Overview (Bewegungsfenster, Granularität, Kunde, Receivables-Status), gemappt auf Single-View mit **Primary `cash_in`**, **kein Compare**, plus `a7_entry=dashboard_context` (`buildSteeringSingleViewHandoffHref` / `financeSteeringQueryToSingleViewQuery`).

### 17.4 Client: „Zuletzt angewendet“ (SessionStorage)

- Schlüssel `financeSteeringSingleView:lastApplied`, Schema `v: 1`: gespeichert werden `searchString` **ohne** `a7_entry`, Signatur, Label, `kind`, Zeitstempel.
- **Resume / Forget** in der Filterleiste; autoritativ bleibt die **aktuelle URL** — SessionStorage ersetzt keine Serverwahrheit.

### 17.5 UI / Trust

- Bei `org_recommended` bzw. `dashboard_context` zeigt die Trust-Liste den passenden A7-Hinweis; bei blockiertem Vergleich und gesetztem A7-Signal kann der Wortlaut gegenüber dem generischen Blocked-Hinweis abweichen (`recommendedCompareBlocked`).
- Empfohlene Org-Presets: kompakte Schnell-Apply-Zeile in der Filtersektion.

### 17.6 i18n / Tests / Dateien

- Neue Strings: `finance.steeringSingleView.a7.*` und `finance.overview.ia.*` (Handoff-CTAs, KPI-Links) in **en, de, es, fr, it, nl, pl, ru**.
- Lib: `finance-steering-single-view-defaulting.ts`; Tests: `finance-steering-single-view-defaulting.test.ts`; UI-Harness (`a7`-Label-Block), A5c-Test mit `a7EntrySignal=""`.

### 17.7 A7b — Handoff- und Empfehlungs-Polish (Abschluss)

- **Copy:** A7-Trust-Texte, Overview-Handoff-CTAs und Blocked-Hinweis bei Einstiegssignal wurden sprachlich gestrafft; `Clear hint` / `Restore` usw. klarer zur SessionStorage-Hilfe.
- **Zonen:** Kurze Unterzeilen unter Starter (`starterSectionHint`), empfohlene Org-Presets (`orgRecommendedSubline` in eigener, leicht hervorgehobener Kachel) und persönliche Views (`personalSectionHint`) zur Abgrenzung.
- **Resume / Forget:** Zusatzzeile `lastUsedSessionHint`, `aria-label` auf den Buttons, Resume deaktiviert ohne `searchString`; Forget entfernt nur den SessionStorage-Eintrag, keine URL-Änderung.
- **Tests:** `FinanceSteeringSingleViewFiltersSection.a7b.test.tsx` (RTL): `org_recommended`, `dashboard_context`, Blocked+A7, empfohlene Preset-Zeile, Resume/Forget, Sektions-Labels.
- **i18n:** Ergänzte Keys `finance.steeringSingleView.a7.orgRecommendedSubline`, `lastUsedSessionHint`, `lastUsedResumeAria`, `lastUsedForgetAria` sowie `finance.steeringSingleView.savedViews.starterSectionHint`, `personalSectionHint` in allen acht Locales.

## 18. A8 — Observability, Nutzungs-Aggregate, Governance / Cleanup

### 18.1 Modell

- **Org-Presets** (`finance_steering_org_presets`): mandantenweite Felder `usage_apply_count`, `usage_last_applied_at`, `is_archive_candidate`, `archive_candidate_marked_at` (Migration + RLS unverändert zu Spec).
- **Persönliche Saved Views** (`finance_steering_saved_views`): `usage_apply_count`, `usage_last_applied_at` — rein informativ, **keine** zweite Query-Wahrheit.
- **Rollups** (`finance_steering_usage_rollups`): aggregierte Ereignisse (z. B. Dashboard-Handoff, Session Resume/Forget, Starter-Apply) für Reporting — getrennt von den Zeilenzählern pro Preset/View.

### 18.2 Persistenz & Server Actions

- Apply-Events werden bei Starter-Preset, Org-Preset-Apply und Saved-View-Apply sowie bei Session Resume/Forget bzw. Dashboard-Handoff ausgelöst (siehe `finance-steering-usage-events`, zugehörige Actions).
- **Governance:** `setFinanceSteeringOrgPresetArchiveCandidate` setzt/löscht explizit `is_archive_candidate` und Zeitstempel; **Unarchive** setzt Kandidaten-Flags zurück (kein automatisches Löschen von Zeilen).

### 18.3 Defaulting / Sortierung (empfohlene Org-Presets)

- Server-Redirect bei leerem kanonischen Query: `pickApplicableRecommendedOrgQuery` sortiert empfohlene, nicht archivierte Zeilen nach **`usage_last_applied_at` (neueste zuerst)**, dann **`usage_apply_count`**, dann Aktualität — dokumentiert, ohne ML.
- UI-Schnellzeile für empfohlene Presets folgt derselben Sortlogik (`sortFinanceSteeringOrgPresetRows`).

### 18.4 UI

- Dezenter Hinweis **A8** (`finance.steeringSingleView.a8.recommendedOrderHint`), wenn **mehr als ein** aktives empfohlenes Preset existiert.
- Für `finance.manage`: ausklappbares **Governance-Panel** mit abgeleitetem Status (`deriveFinanceSteeringOrgPresetGovernanceState`), letzter Nutzung, Apply-Count, Aktionen Mark/Clear Archive Candidate + `router.refresh()`.
- Persönliche Views: bei `usageApplyCount > 0` dezenter Hinweis (`finance.steeringSingleView.governance.personalApplyCountHint`).

### 18.5 Nicht-Ziele

- **Kein** automatisches Löschen oder Archivieren von Presets allein aufgrund von Nutzungsmetriken.
- Metriken ersetzen **nicht** den A2/A4-URL-Vertrag.

### 18.6 i18n / Tests / Dateien

- Neue Keys: `finance.steeringSingleView.a8.*`, `finance.steeringSingleView.governance.*` in **en, de, es, fr, it, nl, pl, ru**.
- Lib-Tests: `finance-steering-org-preset-governance.test.ts`, Erweiterung `finance-steering-single-view-defaulting.test.ts` (Priorität bei mehreren empfohlenen Presets), `finance-steering-org-presets.test.ts` (DB-Mapping-Felder).
- UI: Harness um `a8`/`governance`-Labels; `FinanceSteeringSingleViewFiltersSection.a8.test.tsx`; A5c/A7b mit `showOrgGovernancePanel`.

## 19. A9 — Alerts, Watchlists & proaktives Steering

### 19.1 Modell (fachlich)

- **Alerts** sind abgeleitete **Signale** aus bestehenden Steering-Quellen (Open Items, Cash-In-Fenster, ausgeführter Outflow, Dunning-Eligibility, Single-View-Snapshot inkl. A4-Blocked und A3-Währungsmodus). Keine zweite KPI-Wahrheit, kein stilles FX.
- **Watchlists** sind **persistierte Beobachtungssichten**: derselbe kanonische Query-Envelope wie Saved Views (`{ v:1, query }`), mit **Scope** personal / tenant / team und RLS gemäß `finance_steering_watchlists`.
- **Benachrichtigungen** (E-Mail, Push) sind **nicht** Teil dieses Blocks — nur UI-Signale und gespeicherte Sichten.

### 19.2 Regelvertrag

- Regel-Ids stabil in `FINANCE_STEERING_ALERT_RULE_IDS` (`finance-steering-alert-rules.ts`); Auswertung rein funktional: `evaluateFinanceSteeringAlertsForOverview`, `evaluateFinanceSteeringAlertsForSnapshot`.
- **Severity:** `critical` | `attention` | `info` — keine alarmistische Semantik ohne Steuerungsbezug.
- **Trust-Zeilen:** jeder Alert referenziert dokumentierte Regel- und Quellen-Keys (i18n unter `finance.steeringA9.trust.*` und ggf. bestehende `finance.steeringSingleView.*`).

### 19.3 Persistenz & Governance

- Tabelle `finance_steering_watchlists` (Migration `20260420120000_finance_steering_a9_watchlists.sql`): Ownership personal (Ersteller), tenant (`finance.manage`), team (`finance.write`/`manage` + Ersteller); Archiv-Flag `is_archived`.
- Server Actions: `listFinanceSteeringWatchlists`, `createFinanceSteeringWatchlist`, `setFinanceSteeringWatchlistArchived`, `deleteFinanceSteeringWatchlist`.

### 19.4 UI

- **Finance-Übersicht:** `FinanceSteeringProactiveZone` (Dashboard-Variante) unterhalb des A7-IA-Streifens — Alerts aus Overview-Input + Links auf Steering / Worklists.
- **Steering Single-View:** dieselbe Zone (Steering-Variante) unter der Filtersektion + `FinanceSteeringWatchlistQuickAdd` für „aktuelle URL als Watchlist“.
- **A9b (Hardening):** Lade-/Fehlerzustand für Watchlist-Listen (`watchlistsLoadError`), getrennte Leer- und Hinweistexte für Dashboard vs. Steering (`emptySignals*`, `emptyWatchlists*`), Severity-Tooltips (`severity*Hint`), `aria-busy` / Erfolg- und Fehlerfeedback beim Quick Add. Auf der Steering-Seite: `FinanceSteeringWatchlistManage` im `footerSlot` der Zone — Archivieren vs. Löschen mit Bestätigung beim Delete, keine doppelte Chip-Zeile (Hinweis „managed below“).
- Detailanalyse bleibt auf der Single-View; die Übersicht verdichtet nur.

### 19.5 Starter-Regeln (kuratiert)

- Überfällige Forderungen (`overdueCount > 0`), gemischte Währungen Open AR / Cash-In, Dunning-Queue, Outflow vs. Cash-In **nur bei einheitlicher ISO-Währung und unified Totals**, A4-Vergleich geblockt, Document-Display-Mode, Forecast-Modul limited/unavailable, Outflow-Serie mixed — siehe `docs/finance/FINANCE_STEERING_A9_ALERTS.md`.

### 19.6 i18n / Tests

- Alle Locales: `finance.steeringA9.*` (inkl. `watchlistManage.*`, Quick-Add-Fehlercodes, getrennte Empty-Strings Dashboard/Steering).
- Tests: `finance-steering-alert-rules.test.ts`, `finance-steering-watchlists.test.ts`, `finance-steering-alert-rules-contract.test.ts` (A9b: Regel-IDs, Overview-i18n-Namespace), UI-nah: `FinanceSteeringProactiveZone.test.tsx`, `FinanceSteeringWatchlistQuickAdd.test.tsx`, `FinanceSteeringWatchlistManage.test.tsx`.

## 20. A10 — Notifications, Eskalation & Action Routing

### 20.1 Modell

- Baut **ausschließlich** auf A9-Signalen und -Regel-IDs auf; keine zweite Alert-Wahrheit.
- In-App-Arten: `info`, `reminder`, `escalation`, `action_required` (siehe `FINANCE_STEERING_A10_NOTIFICATIONS.md`).
- **critical** → Eskalation an alle `finance.manage`-Nutzer im Mandanten plus Auslöser; **attention** / **info** → nur aktueller Nutzer (kein Massenversand).

### 20.2 Persistenz & Suppression

- Migration `20260421120000_finance_steering_a10_notifications.sql`: `hr_core_notifications.payload` (JSON), `finance_steering_notification_suppression`.
- Cooldowns pro Severity; **Dismiss** in `FinanceSteeringAttentionStrip` archiviert den Eintrag und setzt 7-Tage-Suppression für `(rule_id, context_key)`.
- Zustellung an andere Nutzer nur serverseitig mit **Service Role** nach fester Empfängerlogik.

### 20.3 UI

- `FinanceSteeringAttentionStrip` unter der A9-Proactive-Zone (Dashboard + Steering); Deep Links identisch zu A9.
- `finance.steeringA10.*` in allen Locales; Trust-Zeilen in Delivery-Body und Strip.

### 20.4 Nicht-Ziele (A10-Kern v1)

- A10-Kern: kein E-Mail/Push in der ersten In-App-Implementierung. **A11a** erweitert kontrolliert um optionalen E-Mail-Kanal (siehe Abschnitt 21); keine projektweite Aufgabenplattform außerhalb Finance-Steering.

### 20.5 A10b — Benennung und Referenz-Abschluss

- **A9b** (Abschnitt 19) = Hardening/Productization von **Alerts & Watchlists** nur im A9-Kontext.
- **A10b** = Hardening/Productization des **In-App-Notification-/Eskalations**-Folgeblocks zu A10 (`FinanceSteeringAttentionStrip`, Delivery, Suppression, `finance.steeringA10.*`). Extern wurde dieser Block zeitweise irrtümlich „A9b“ genannt; kanonisch ist **A10b**.
- Kanonische Spezifikation/Metadaten: `docs/finance/finance_steering_a10b_notifications_escalation_hardening_productization.json`.

### 20.6 Folgeplanung A11a / A11b / A11c

- **A11a** (externe Kanäle, Digest, Delivery): siehe `docs/finance/FINANCE_STEERING_A11A_EXTERNAL_DELIVERY.md` und `finance.steeringA11a.*` in den Locales.
- **A11b** (Tasking, Acknowledgement, Workflow): siehe `docs/finance/FINANCE_STEERING_A11B_WORKFLOW.md` und `finance.steeringA11b.*` in den Locales; Migration `20260422130000_finance_steering_a11b_workflow.sql`.
- **A11c** (Cross-Scope, Ops, Diagnostics): siehe Abschnitt 23 sowie `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md` und `docs/finance/FINANCE_STEERING_A11C_OPS_RUNBOOK.md`.
- **A12a** (Jobs/Cron/Delivery): `docs/finance/FINANCE_STEERING_A12A_OPERATIONS.md`.
- **A12c** (zusätzliche Kanäle, Push, Mehrkanal-Governance): `docs/finance/FINANCE_STEERING_A12C_CHANNELS.md`; `finance.steeringA12c.*`; Migration `20260503100000_finance_steering_a12c_channels.sql`.
- **A12b** (Assignment/Routing/Ownership): `docs/finance/FINANCE_STEERING_A12B_ASSIGNMENT_ROUTING.md`; `finance.steeringA12b.*`; Migration `20260502120000_finance_steering_a12b_workflow_audit_reassign.sql`.
- **A12d** (Final Hardening, Go-Live, Abschluss): Abschnitt 24; `docs/finance/FINANCE_STEERING_A12D_CROSS_SCOPE_RELEASE.md`, `FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`, `FINANCE_STEERING_A12D_HANDOVER.md`; `finance.steeringA12d.*` (Steering-Ops).

## 21. A11a — Externe Zustellung (E-Mail), Präferenzen und Digest-Ledger

### 21.1 Modell

- Baut auf **A9-Signalen** und **A10-In-App-Delivery** auf; keine neue Alert- oder Währungssemantik.
- **Opt-in** pro Nutzer (`finance_steering_external_delivery_preferences`); **Tenant-Governance** über `tenant_settings.finance_steering_external_email_allowed` und `finance_steering_external_push_allowed` (A12c).
- **Frequenz E-Mail:** `off` | `immediate` | `digest_daily` | `digest_weekly` — `info` nicht als Sofortmail (nur Digest-Pfade).
- **Push (A12c):** `push_frequency` ∈ {`off`,`immediate`}; nur `escalation` und `action_required`; bei konkurrierender Sofort-Spiegelung wird Push gegenüber E-Mail bevorzugt (ein Kanal pro Zustellung).

### 21.2 Outbox und Worker

- Sofort-E-Mails und **Push** (A12c): `finance_steering_external_delivery_outbox` mit `channel` ∈ {`email`,`push`}, Status `pending` → `processFinanceSteeringExternalDeliveryOutbox` (E-Mail: Resend, `ERP_FINANCE_STEERING_MAIL_FROM`; Push: `ERP_FINANCE_STEERING_PUSH_ENABLED`, bis Provider fertig sichtbarer Stub). Ohne Konfiguration `stubbed` / `failed` je nach Kanal.
- Digest: Akkumulation in `finance_steering_external_digest_ledger`; gebündelter Versand: **A12a** (`FINANCE_STEERING_A12A_OPERATIONS.md`) — nur E-Mail, kein Push-Digest.

### 21.3 UI und i18n

- Einstellungen: `/settings/app/notifications` für Nutzer mit Finance-Berechtigung.
- Alle Locales: `finance.steeringA11a.*`.

## 22. A11b — Tasking, Acknowledgement & Workflow (Finance Steering)

### 22.1 Modell

- Baut auf **A9-Signalen** und **A10-In-App-Notifications** auf; Verknüpfung über `rule_id`, `context_key`, `notification_context` (`overview` | `steering`).
- **Acknowledge**, **Assign**, **Unassign**, **Complete** und **Dismiss** (Workflow) sind getrennte Bedeutungen; **Dismiss** in A10 archiviert weiterhin die Notification und setzt Suppression (7 Tage), ergänzend wird der Workflow-Status **`dismissed`** gesetzt (best effort).

### 22.2 Persistenz und Ownership

- Tabellen `finance_steering_workflow_items` und `finance_steering_workflow_audit` mit RLS: Inhaber der Notification (`user_id`), **Assignee** oder `finance.manage` für Sicht/Änderung entsprechend Policy.
- Audit-Einträge zu `acknowledge`, `assign`, **`reassign`** (A12b), `unassign`, `complete`, `dismiss`, `create` (soweit ausgelöst).

### 22.3 UI und Routing

- Kompakte Aktionen im **`FinanceSteeringAttentionStrip`** (Finance-Übersicht + Steering Single-View); Deep Links unverändert aus A9/A10.
- Status und Zuständigkeit werden am Eintrag angezeigt; **keine** zweite große Workflow-IA.

### 22.4 Regional- und Währungslogik

- Zeit-/Datumsdarstellung über **`useRegionalFormatters`** im Strip; keine neuen Währungsaggregationen oder stillen FX-Pfade in A11b.

### 22.5 A12b — Erweiterte Zuweisung und Routing

- Modell, Rollen (`finance.manage`, `finance.write`, Owner/Assignee) und begrenztes Critical-Routing: **`docs/finance/FINANCE_STEERING_A12B_ASSIGNMENT_ROUTING.md`**.
- UI: Zuweisungsauswahl im Attention Strip für berechtigte Nutzer; Trust-Hinweise je Notification-Kind; strukturierte Fehlertexte `finance.steeringA12b.workflowError.*`.

## 23. A11c — Cross-Scope-Hardening, Ops & Release-Readiness

### 23.1 Cross-Scope-Konsistenz

- Prüfung und Dokumentation der Kette **A9 → A10 → A11a → A11b** mit kanonischen Schlüsseln (`ruleId`, `contextKey`, `context`, `kind`, Links): siehe `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md`.
- **A11c-Guard:** In-App-Delivery entfällt zusätzlich, wenn für den Empfänger bereits ein A11b-Workflow-Status **`dismissed`** zu derselben `(rule_id, context_key)` existiert (Lesepfad mit Service Role).

### 23.2 Ops und Runbook

- Migrationen, Env-Variablen, Service Role, typische Fehlerbilder, Tenant-/Nutzer-Switches, Worker/Cron-Lücken: `docs/finance/FINANCE_STEERING_A11C_OPS_RUNBOOK.md`.

### 23.3 Diagnostics

- Kompakte Sicht für **`finance.manage`:** `/dashboard/settings/finance/steering-ops` (Outbox-Stichproben, Workflow-Zähler, Digest-Ledger-Umfang, aktive Suppressions, Mail-Voraussetzungen). Keine zweite Arbeitsfläche.

### 23.4 i18n und Tests

- `finance.steeringA11c.*` in allen Locales; Cross-Scope-Contract- und Guard-Tests unter `src/lib/finance/__tests__/finance-steering-a11c-cross-scope.test.ts`.

### 23.5 Bewusst nächste Stufen

- **Push** (A12c) ist im Delivery-Stack angelegt (`FINANCE_STEERING_A12C_CHANNELS.md`); produktive Geräte-Anbindung (Web Push / FCM o. ä.) kann folgen, ohne die Outbox-Semantik zu sprengen.
- Weitergehende Vertretungs- und Team-Routing-Modelle über A12b hinaus — siehe Runbook und A11a/A12a/A12b/A12c-Dokumente.

## 24. A12d — Final Hardening, Go-Live & Produktionsabschluss

### 24.1 Zweck

- Abschluss-, Hardening- und Release-Block ohne neue KPI-, Alert-, Workflow- oder Währungssemantik.
- Pflicht vs. optional für Go-Live; Stub- und Degradationsmodi ausdrücklich benannt.

### 24.2 Dokumente

- Cross-Scope- und Restpunktklassifikation: **`docs/finance/FINANCE_STEERING_A12D_CROSS_SCOPE_RELEASE.md`**
- Go-Live-Checkliste (Dev/Staging/Production): **`docs/finance/FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`**
- Handover: **`docs/finance/FINANCE_STEERING_A12D_HANDOVER.md`**
- Option A — echter Remote-/Go-Live-Abgleich (Migrations-, Env-, Ops-, Smoke-, Tri-State): **`docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md`**, **`docs/finance/FINANCE_STEERING_GO_LIVE_RUNBOOK.md`**, **`docs/finance/FINANCE_STEERING_RELEASE_READINESS_REMOTE.md`**

### 24.3 UI

- Release-Readiness-Hinweis auf **`/dashboard/settings/finance/steering-ops`** (`finance.steeringA12d.ops.*`).
- Outbox-Stub-/Fehlerkatalog in Tests an `processFinanceSteeringExternalDeliveryOutbox` gekoppelt (`finance-steering-a12d-release-readiness.ts`).
