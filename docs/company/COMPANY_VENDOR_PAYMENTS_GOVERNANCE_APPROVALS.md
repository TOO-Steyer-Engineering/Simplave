# COMPANY_VENDOR_PAYMENTS_GOVERNANCE_APPROVALS

**Spec:** company_vendor_payments_governance_approval_hardening_v1  
**Ziel:** Technische Vier-Augen-Freigaben, revisionssichere Sign-off-Logik und Rollentrennung für Vendor Payments vor externer Bank-Produktivschaltung.

## Freigabestufen

| Stufe | Bereich | Erforderlich | Beschreibung |
|-------|---------|--------------|--------------|
| first | export_approval | Bei SEPA immer | Erste Freigabe des SEPA-Exports |
| second | export_approval | Dual-Approval (Vier-Augen) | Zweite Freigabe – muss von anderer Person |
| (nach Release) | submission | Single-Approval | Submission (manuell eingereicht) nach Release des Exports |

## Wann Dual-Approval greift

- **SEPA pain.001 Export:** Immer Dual-Approval (Vier-Augen-Prinzip).
- **Submission:** Einzel-Freigabe genügt, sofern Export bereits freigegeben und released ist.

## Rollen und Berechtigungen

| Rolle | Approval/Release | Submission (nach Release) |
|-------|------------------|----------------------------|
| admin | ✓ | ✓ |
| gf | ✓ | ✓ |
| finance_manage | ✓ | ✓ |
| finance_write | — | ✓ |
| office | — | ✓ |

## Technisch blockierte Aktionen

- Dieselbe `actor_user_id` darf nicht beide Freigabestufen (first + second) für denselben Export-Scope erfüllen.
- Release des Exports nur bei vollständiger Approval-Kette (first + second bei Dual).
- Submit nur nach Release des Exports.
- Kontoänderungen (Update, Delete, Deactivate) werden blockiert bei:
  - Runs mit approved/submitted Status
  - Runs mit offener Governance-Freigabe (approval_status=pending)
  - Runs mit Reconciliation-Events
  - Runs mit failed/returned Items

## Bewusste Grenzen

- **Kein echter Bank-API-Upload:** Die Anwendung unterstützt nur die Vorbereitung von SEPA pain.001-Dateien. Manueller Bank-Upload außerhalb der App.
- **Kein externer Workflow-Engine:** Freigabe-Logik ist im Vendor-Payment-Block implementiert.
- **Kein Parallelmodell:** Bestehende vendor_payment_runs, vendor_payment_run_exports und neue vendor_payment_run_approvals werden verwendet.

## Zentrale Module

- `src/lib/company/vendor-payment-governance.ts` – Policy-Logik
- `src/lib/company/vendor-payment-governance-service.ts` – Persistenz, Actor-Auflösung
- `supabase/migrations/20260408120000_vendor_payment_governance_approvals.sql` – Approval-Tabelle
