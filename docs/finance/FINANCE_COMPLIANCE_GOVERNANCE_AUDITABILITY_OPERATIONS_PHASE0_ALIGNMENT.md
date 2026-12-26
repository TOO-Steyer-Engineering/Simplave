# Finance — Compliance / Governance / Auditability Operations — Phase-0-Alignment

**Version:** 2026-03-28 (Querverweis Closure Vendor Payment Runs)  
**JSON:** `finance_compliance_governance_auditability_operations_phase0_alignment.json` v1.0.0  
**Modus:** Nur Alignment — **keine** Implementierung eines neuen Compliance-/Governance-/Approval-Systems, **keine** Migrationen, **keine** globale GRC-/SoD-/universelle Approval-Plattform.

---

## 1. Zweck und Geltungsbereich

Dieses Dokument legt **vor** einer späteren Implementierung des großen Finance-Fachblocks **Compliance / Governance / Auditability Operations** fest:

- welche **Zuschnitte** (A/B/C) für eine **erste** Implementierungsstufe **in Betracht** kommen und welches Modell **bevorzugt** wird;
- welcher **repo-nahe Kern** für Phase 1 **zulässig** ist;
- welche Themen für die erste Stufe **ausdrücklich verboten** sind bzw. **bewusst später** gehören;
- welche **fachlichen Entscheidungen** für die spätere Umsetzung **noch offen** sind und **nicht** im Code geraten werden dürfen.

**Abgrenzung:** Keine KPI-/Trend-/Forecast-/Management-Gesamtwahrheit in diesen Block hineinziehen. Keine zweite globale „Audit-Wahrheit“ neben bestehenden Artefakten behaupten.

**Quellen (Ist-Stand):** `AP_DOMAIN_RULES.md`, `AP_LIABILITIES_STEERING_PHASE_1.md`, `DUNNING_RECEIVABLES_MAPPING.md`, `FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`, `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`.

---

## 2. Scope-Entscheidungstabelle (Zuschnitte des Compliance-/Governance-/Auditability-Blocks)

| Modell | Beschreibung | Bewertung | Disposition |
|--------|----------------|-----------|-------------|
| **A. Auditability & Nachvollziehbarkeit** | Lesende **Audit-Log**-Sichten (`finance-core-audit`, `core.audit_logs`), dokumentierte **Export-/Boundary**-Spiegel (`FINANCE_CSV_EXPORT_BOUNDARIES.md`, `docs/internal/exports_audit.md`), **Domänen-Governance** in Doku (AP, Dunning-Mapping). | **Solide** für Transparenz und Doku-Kohärenz; weniger **ein** gebündelter Code-Kern als bei B. | **Zurückgestellt** als **primärer** erster Block — kann **ergänzend** oder in **einer zweiten** Welle folgen. |
| **B. Freigabe- & Kontrollpfade (Vendor Payment Runs)** | **Kontrollierte Freigaben** und Policy-Logik: `vendor-payment-governance.ts`, `vendor-payment-governance-service`, UI `VendorPaymentRunGovernancePanel`, Run-Detail — **stärkster** im Repo **implementierter** Governance-Kern. | **Hoch** readiness, **klar** fachlich und technisch verankert. | **Bevorzugt** für die **spätere erste** Implementierungsstufe dieses Blocks (Scope-fixiert auf **diesen** Pfad). |
| **C. Governance-Operations-Hub** | Dünner **Navigations**-/Orientierungs-Einstieg (Links zu Audit, Runs, Steering) **ohne** neue Datenwahrheit. | **Risiko** IA-Duplikat zu bestehenden Hubs (`management-layer-phase-2`, Zentralsteuerung). | **Verworfen** als **Primärziel** der ersten Stufe; **höchstens** später und nur mit **eigenem** Scope-JSON. |

**Festlegung:** Für die **spätere erste produktive Implementierungsstufe** des Finance-Compliance-/Governance-/Auditability-Blocks gilt **Modell B** (Freigabe- & Kontrollpfade rund um **Vendor Payment Runs**) als **primäre Zielrichtung**. **Modell A** ist **sekundär / später** oder **parallel** in einem **engen** JSON möglich. **Modell C** ist für Phase 1 **nicht** Ziel.

**Repo-Stand (Vendor Payment Runs):** Unter **Modell B** ist die **run-scoped** Auditability (VPGA-01 — lesender Snapshot, keine zweite persistierte Wahrheit) in `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md` unter „Phase A“ beschrieben; globale Modell-A-Audit-Hubs bleiben davon getrennt.

---

## 3. Kern-Vertrag für die erste Stufe (repo-naher Kern)

| Regel | Inhalt |
|--------|--------|
| **Erlaubter Kern** | Erweiterung/Vertiefung auf Basis des **bestehenden** Vendor-Payment-Governance-Stacks (Policy, Freigaben, Rollen, Run-/Export-Kontext) **und** ergänzend **lesende** Auditability (bestehende Audit-Log-Oberfläche, **keine** neue globale Audit-Tabelle). |
| **Domänen-Governance (Doku)** | AP-Bestand vs. Prozess, Dunning-Brücken-Grenzen bleiben **referenziert** und **nicht** durch einen „Meta-Hub“ ersetzt — siehe `AP_DOMAIN_RULES.md`, `DUNNING_RECEIVABLES_MAPPING.md`, `AP_LIABILITIES_STEERING_PHASE_1.md`. |
| **Verbot** | Keine **stillschweigende** Ausdehnung auf eine **globale** Approval-, GRC-, SoD- oder ERP-Compliance-**Plattform**. |

---

## 4. No-Go- und Later-Scope-Regeln (erste Stufe)

| Thema | Für die erste Compliance-/Governance-/Auditability-Stufe | Bemerkung |
|--------|----------------------------------------------------------|-----------|
| **Globale Approval-Plattform** | **Ausgeschlossen** | Nur **belegte** Pfade (v. a. Vendor Runs). |
| **Universelle SoD-Matrix** | **Ausgeschlossen** | Nicht im Repo als Querschnitt belegt. |
| **Globale Reconciliation-Wahrheit** | **Ausgeschlossen** | Bestand/Run/Export-Grenzen bleiben **domänenspezifisch** dokumentiert. |
| **KPI-/Trend-/Forecast-/Management-Vermischung** | **Ausgeschlossen** | Strikte Abgrenzung; vgl. `FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`. |
| **Generischer Compliance-Hub ohne Kern** | **Ausgeschlossen** | Kein „leerer“ Hub; Kern bleibt **B** (und optional **A** separat scoped). |
| **Zweite globale Audit-Wahrheit** | **Ausgeschlossen** | Bestehende `audit_logs`/Artefakte **nicht** ersetzen oder überlagern. |

---

## 5. Scope-Vertrag für die spätere erste Implementierungsstufe

**Diese erste Stufe darf (Minimalumfang, orientiert am Audit):**

- den **Vendor-Payment-Governance-/Freigabe-Pfad** vertiefen oder ergänzen, **ohne** globale Plattform;
- **lesende** Auditability (z. B. Verweise, Filter, Doku-Kohärenz zur bestehenden `finance-core-audit`) **ohne** neue persistierte „Compliance-Entität“ als Ersatz für bestehende Logs.

**Diese erste Stufe darf nicht:**

- eine **globale** GRC-, SoD- oder **universelle** Approval-**Wahrheit** einführen;
- KPI-/Trend-/Forecast-/Management-Inhalte in diesen Block **verlagern** oder **vermischen**;
- einen **Governance-Operations-Hub** als **Ersatz** für bestehende Navigation etablieren (**Modell C** nicht als Primärziel).

**Hinweis strategische Priorisierung:** `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` kann **andere** nächste Großblöcke (z. B. Trend/Outflow) priorisieren — dieser Scope-Vertrag betrifft **diesen** Governance-/Auditability-Block **unabhängig**.

---

## 6. Bewusst offene Entscheidungen (nicht im Code raten)

1. **Ob** nach Phase 1 ein **separater**, eng scoped JSON-Strang für **reine** Auditability/Doku (**Modell A**) folgt, **bevor** Modell B erweitert wird.
2. **Ob** dokumentbezogene Compliance-/Trace-Patterns (z. B. weitere Dokumenttypen) **explizit** in einen **Folge-JSON**-Scope aufgenommen werden.
3. **Schnittstelle** zu **nicht-Finance**-Governance (z. B. Legal) — nur mit **eigenem** Produkt-JSON.

---

## 7. Nächster Schritt nach Alignment

- Die **erste** repo-nahe Umsetzung zu **Modell B** (Vendor Payment Runs) ist in `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md` dokumentiert und dort per **Closure** (`finance_governance_vendor_payment_closure_phase.json`) als **abgeschlossen** für den vorgesehenen engen Scope markiert — **kein** ausstehender „Governance-Mega-Block“ als direkte Fortsetzung.
- Weitere **große** Finance-Schritte: `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` (strategische Priorisierung), **nicht** die Wiedereröffnung dieses Strangs als offenes Großprojekt.
- Wenn zentrale Produktfragen aus §6 offen bleiben (z. B. separates Modell-A-Bundle): **kleineres Entscheidungs-JSON** nur für diese offenen Fragen.

---

## 8. Quellenverzeichnis (kanonisch für dieses Alignment)

| Dokument | Rolle |
|----------|--------|
| `AP_DOMAIN_RULES.md` | AR/AP/Run-Abgrenzung |
| `AP_LIABILITIES_STEERING_PHASE_1.md` | Steering Phase 1, Grenzen |
| `DUNNING_RECEIVABLES_MAPPING.md` | Traceability Receivables ↔ Legacy-Dunning |
| `FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md` | KPI-Block-Abschluss, kein Mischen |
| `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` | Strategische Block-Priorisierung (Kontext) |

---

## 9. Typ-/Code-Vertrag (vorbereitend)

Rein vorbereitende **Typen** ohne Laufzeitlogik: `src/lib/finance/finance-compliance-governance-scope-contract.ts`.

---

## 10. Phase-1-Implementierung (Modell B)

Umgesetztes Bundle (Vendor Payment Runs — Freigabe-/Kontrollpfade): `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md`.

---

## 11. Closure-Stand (Vendor Payment Runs, Modell B)

**Lesart für Repo und Audit:** Der **schmale** Implementierungsstrang **Vendor Payment Runs** (Phase 1 + Phase A Auditability + Phase B2 Polish, Tests) ist **intentional abgeschlossen** — siehe Abschnitt **VPGC** in `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md`. Es war **keine Migration** erforderlich; **keine** zweite persistierte Governance-Wahrheit neben Run/Export/Approvals.

**Nicht** suggerieren: dass ein **globaler** Governance-/Compliance-**Hub** oder eine **universelle** Approval-**Plattform** der nächste logische Repo-Schritt aus diesem Alignment sei — der **nächste große Finance-Block** wird separat priorisiert (`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`). Dieses Alignment-Dokument bleibt **Grenz- und Vertragsreferenz**; Modell A (breitere Auditability) oder andere Zuschnitte bleiben **optional** und nur mit **eigenem** JSON.
