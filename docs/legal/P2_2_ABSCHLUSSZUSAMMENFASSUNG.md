# P2.2 – Tenant Role Guarding, Runtime Notifications & Adoption Monitoring

**Abschlusszusammenfassung** | Spec: `p2_2_tenant_role_guarding_runtime_notifications_adoption_monitoring.json`

---

## Umgesetzte Arbeitspakete

| ID | Titel | Status |
|----|-------|--------|
| P2.2-01 | Tenant Role Guarding | ✅ |
| P2.2-02 | Runtime Notifications | ✅ |
| P2.2-03 | Adoption Monitoring Foundations | ✅ |
| P2.2-04 | Tenant Adoption Monitoring UI | ✅ |
| P2.2-05 | Auditability & Operational Traceability | ✅ |
| P2.2-06 | i18n, Tests, Build & Abschluss | ✅ |

---

## Dateiliste

### Neu
- `supabase/migrations/20260319170002_legal_admin_permission.sql`
- `src/lib/legal/notifications.ts`
- `src/lib/legal/__tests__/legal-p22-tenant-guarding-notifications.test.ts`
- `docs/legal/P2_2_RUNTIME_EVENTS.md`
- `docs/legal/P2_2_ABSCHLUSSZUSAMMENFASSUNG.md`

### Geändert
- `src/lib/permissions/requirePermission.ts` – `LEGAL_ADMIN`, `requireLegalAdmin()`
- `src/app/(main)/settings/tenant/legal-runtime/page.tsx` – `requireLegalAdmin()` vor Zugriff
- `src/lib/legal/actions.ts` – Guard in `getTenantLegalRuntimeOverviewAction`, Adoption-Milestone-Notifications in `acceptActiveRuntimeLegalDocument`, Health/Pending-Notifications
- `src/lib/legal/resolvers.ts` – `TenantRuntimeOverviewItem` um Adoption-Metriken erweitert, `getTenantLegalRuntimeOverview` berechnet `eligibleUsers`, `adoptionRateTerms`, etc.
- `src/components/legal/TenantLegalRuntimeOverviewCard.tsx` – Adoption-Monitoring-Bereich
- `src/i18n/messages/*.ts` (de, en, es, fr, it, nl, pl, ru) – neue Keys

---

## Neue/angepasste Resolver

- `getTenantLegalRuntimeOverview` – erweitert um:
  - `eligibleUsers`, `acceptedTermsUsers`, `acceptedPrivacyUsers`
  - `blockedUsers` (0, Hard-Block-Berechnung optional)
  - `adoptionRateTerms`, `adoptionRatePrivacy`
  - `lastAcceptanceActivity`, `activeDocumentCoverage`

---

## Neue/angepasste Actions

- `getTenantLegalRuntimeOverviewAction` – erfordert `legal.admin`, erstellt Notifications bei Health-Warnings/Pending
- `acceptActiveRuntimeLegalDocument` – erstellt Adoption-Milestone-Notifications (50%, 90%, 100%)

---

## Neue/angepasste UI-Komponenten

- `TenantLegalRuntimeOverviewCard` – Adoption-Monitoring-Bereich mit KPIs

---

## Migrationen

- `20260319170002_legal_admin_permission.sql` – Permission `legal.admin`, Zuweisung an admin, gf, it_admin

---

## i18n-Keys

- `legal.settings.adoptionMonitoring`
- `legal.settings.eligibleUsers`
- `legal.settings.acceptedTermsUsers`
- `legal.settings.acceptedPrivacyUsers`
- `legal.settings.adoptionRateTerms`
- `legal.settings.adoptionRatePrivacy`
- `legal.settings.lastAcceptanceActivity`

---

## Tests

- `legal-p22-tenant-guarding-notifications.test.ts` – Notifications, `getTenantLegalAdminUserIds`, `hasRecentLegalRuntimeNotification`, `createLegalRuntimeNotifications`, `getTenantLegalRuntimeOverviewAction` (Guard)
- `legal-p21-user-facing-enforcement.test.ts` – angepasst (Order-Mock für getActiveTenantJurisdiction)

---

## Build-Status

✅ Build erfolgreich

---

## Offene Hinweise

1. **Tenant Legal Runtime Link**: Der Link zur Seite erscheint nur, wenn er in der Navigation eingebunden ist. Aktuell ist keine explizite Nav-Eintragung für `/settings/tenant/legal-runtime` sichtbar – Zugriff erfolgt über direkte URL oder Verlinkung aus Settings.
2. **Blocked Users**: `blockedUsers` bleibt 0; eine Berechnung würde pro-user Enforcement-Evaluation erfordern.
3. **Legal Admin Pages**: Die Legal-Admin-Seiten (`/settings/legal/admin/*`) haben weiterhin keinen separaten Permission-Check; sie sind über die Navigation zugänglich. Die Spec fokussiert auf Tenant-Legal-Runtime.
