# Company Vendor Payments – Go-Live-Checkliste

**Für Admin und Finance vor echtem Einsatz.**

---

## 1. Company Banking / Primärkonten / Capabilities / Exportprofile

- [ ] **Technisch:** Mindestens ein aktives Firmenkonto vorhanden (`/company/banking`)
- [ ] **Technisch:** Primärkonto für tenant/legal_entity/location gesetzt
- [ ] **Technisch:** Konto hat `can_use_for_vendor_payments` aktiv
- [ ] **Technisch:** Exportprofil (z. B. SEPA-Kreditüberweisung) gepflegt
- [ ] **Technisch:** Readiness-Badges auf Banking-Seite geprüft (Vendor, Export – auch „prepared_only“ akzeptabel)
- [ ] **Organisatorisch:** Verantwortliche für Kontenpflege benannt

---

## 2. Vendor Payment Runs / Export / Submission / Execution / Reconciliation / Finalization

- [ ] **Technisch:** Erster Test-Run durchgespielt (Draft → Validated → Export → Mark exported)
- [ ] **Technisch:** Export-Artefakt erstellt und „Als exportiert markieren“ funktioniert
- [ ] **Technisch:** Approval-Flow (approve/reject) bei pain.001 getestet
- [ ] **Technisch:** „Als manuell bei der Bank eingereicht markieren“ getestet (Submission)
- [ ] **Technisch:** Execution-Tracking (executed/failed/reversed) getestet
- [ ] **Technisch:** Reconciliation-Events (submitted_confirmation, booking_confirmed/…) getestet
- [ ] **Technisch:** Manual Close und Finalization getestet
- [ ] **Organisatorisch:** Vier-Augen-Prinzip für Freigabe definiert
- [ ] **Organisatorisch:** Verantwortliche für Submission-/Reconciliation-Erfassung benannt

---

## 3. Reporting / Operations / Monitoring

- [ ] **Technisch:** Reporting-Seite `/dashboard/finance/finance-core-vendor-payment-reporting` geprüft
- [ ] **Technisch:** Rollout-/Readiness-Panel auf Banking oder Reporting sichtbar
- [ ] **Technisch:** KPIs (validated_not_exported, exported_not_submitted, reconciled_not_finalized, …) verstanden
- [ ] **Organisatorisch:** Regelmäßige Prüfung offener Gaps geplant

---

## 4. Berechtigungen / organisatorische Freigaben

- [ ] **Technisch:** Berechtigungen für Finance/Banking-Routen geprüft
- [ ] **Organisatorisch:** Freigabe-Prozesse dokumentiert (ohne technische Vollautomatisierung)
- [ ] **Organisatorisch:** Handover an Betrieb abgeschlossen

---

**Legende:**  
- **Technisch** = prüfbar über UI/Audit  
- **Organisatorisch** = Team-/Prozessentscheidung
