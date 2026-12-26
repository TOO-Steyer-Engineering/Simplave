# Company Vendor Payments – Rollout Guide

**Stand:** VPRH Handover

## Zielbild und Umfang

Der Vendor-Payment-/Company-Banking-Block ermöglicht die interne Vorbereitung, Validierung, Export und Nachverfolgung von Lieferantenzahlungen auf Basis von Firmenkonten. Er umfasst:

- Firmenkonten-Verwaltung (`/company/banking`)
- Vendor Payment Runs (Erstellung, Validierung, Export, Execution-Tracking, Reconciliation, Finalization)
- Operations-Reporting und Lifecycle-Übersichten
- Keine echte Bank-API, kein EBICS/SWIFT, kein automatischer Upload

## Nutzungsbereiche nach Reife

| Bereich | Status | Nutzbarkeit |
|---------|--------|-------------|
| Company Banking / Kontenpflege | Intern produktiv | Primärkonten, Capabilities, Exportprofile – voll nutzbar |
| Vendor Payment Runs (Draft → Validated) | Intern produktiv | Erstellung, Item-Komposition, Validierung – voll nutzbar |
| Export-Artefakte (internal_json, pain.001) | Intern produktiv | Export erstellen, als exportiert markieren, Download – nutzbar |
| Approval / Freigabe (approve/reject) | Intern produktiv | SEPA pain.001 Freigabe-Gate – nutzbar |
| Submission („manuell eingereicht“) | Intern produktiv | Manuelle Einreichungsmarkierung – nutzbar |
| Execution-Tracking | Intern produktiv | Item/Run-Ergebnisse (executed/failed/reversed) – nutzbar |
| Reconciliation (Events, Manual Close) | Intern produktiv | Events erfassen, Manual Close – nutzbar |
| Finalization | Intern produktiv | Finalize/Reopen – nutzbar |
| pain.001-XML-Download | Vorbereitet | Nur prepared/released – **nicht bankproduktiv**, kein echter Bank-Upload |
| Bank-Feedback-Import (JSON) | Vorbereitet | Interner JSON-Import – kein produktiver MT940/CAMT-Kanal |
| Echter Bank-Upload / EBICS / SWIFT | Nicht vorhanden | Wird nicht bereitgestellt |

## Empfohlene Reihenfolge für Einführung

1. **Company Banking einrichten:** Mindestens ein aktives Firmenkonto mit `can_use_for_vendor_payments`
2. **Exportprofil pflegen:** SEPA-Kreditüberweisung, optional SEPA-Lastschrift – Readiness zeigt `prepared_only` bis bankproduktiver Kanal
3. **Ersten Vendor Payment Run durchspielen:** Draft → Validated → Export → Mark exported → Submit (manuell) → Execution/Reconciliation → Finalize
4. **Operations-Reporting prüfen:** `/dashboard/finance/finance-core-vendor-payment-reporting` – Gaps, Finalisierungslücken sichtbar machen
5. **Betriebsregeln festlegen:** Vier-Augen-Prinzip, Freigaben, Dokumentation – organisatorisch, nicht technisch

## Typische Rollen

| Rolle | Verantwortung |
|-------|---------------|
| Finance Admin | Kontenpflege, Exportprofile, Runs erstellen/validieren |
| Ops / Backoffice | Export-Download, manuelle Submission-Markierung, Execution-Tracking, Reconciliation-Events |
| GF / Leitung | Freigabe (organisatorisch), Abschlussentscheidungen |
| IT Admin | Berechtigungen, Rollout-Checkliste |

## Stammdaten vor Nutzung

Vor produktiver Nutzung müssen vollständig sein:

- Mindestens ein Firmenkonto (`/company/banking`) mit IBAN/BIC
- Konto-Capability `can_use_for_vendor_payments` aktiv
- Exportprofil (z. B. SEPA-Kreditüberweisung) gepflegt – auch bei `prepared_only`
- Lieferanten mit Bankverbindung für Zahlungsempfänger

## Grenzen (explizit)

- **Kein echter Bank-Upload:** pain.001-Download erfolgt nur zur manuellen Weitergabe; keine API-Anbindung
- **Kein produktiver MT940/CAMT-Import:** Bank-Feedback wird manuell oder über internen JSON-Import erfasst
- **Organisatorische Freigaben:** Vier-Augen-Prinzip, Freigabe-Workflows sind dokumentarisch, nicht vollautomatisiert
