# P2.6 – Effectiveness Analytics, Tenant Health Trends & Compliance Reporting

**Abschlusszusammenfassung** | Spec: `p2_6_effectiveness_analytics_tenant_health_trends_compliance_reporting.json`

---

## Umgesetzte Arbeitspakete

| ID | Titel | Status |
|----|-------|--------|
| P2.6-01 | Effectiveness Metrics Foundations | ✅ |
| P2.6-02 | Tenant Health Trend Model | ✅ |
| P2.6-03 | Compliance Reporting Foundations | ✅ |
| P2.6-04 | Analytics & Trend Resolver Layer | ✅ |
| P2.6-05 | Admin Reporting UI | ✅ |
| P2.6-06 | Interpretation Safeguards & Reporting Semantics | ✅ |
| P2.6-07 | Documentation & Reporting Guide | ✅ |
| P2.6-08 | i18n, Tests, Build & Abschluss | ✅ |

---

## Dateiliste

### Neu
- `src/lib/legal/effectiveness-analytics.ts`
- `src/lib/legal/tenant-health-trends.ts`
- `src/lib/legal/compliance-reporting.ts`
- `src/components/legal/LegalAnalyticsComplianceCard.tsx`
- `src/lib/legal/__tests__/legal-p26-analytics-compliance.test.ts`
- `docs/legal/P2_6_ANALYTICS_COMPLIANCE_REPORTING.md`
- `docs/legal/P2_6_ABSCHLUSSZUSAMMENFASSUNG.md`

### Geändert
- `src/lib/legal/actions.ts` – getEffectivenessMetricsAction, getTenantHealthTrendsAction, getComplianceReportAction
- `src/app/(main)/settings/tenant/legal-runtime/page.tsx` – LegalAnalyticsComplianceCard integriert
- `src/i18n/messages/*.ts` (8 Sprachen) – Analytics-/Compliance-Keys

---

## Effectiveness Analytics

- remindersSent, remindersFollowedByAcceptance, acceptanceAfterReminderRate
- Zeitfenster: 7, 30, 90 Tage
- Hinweis: Korrelation, keine Kausalität; insufficient history

---

## Tenant Health Trends

- acceptancesInWindow, remindersSentInWindow, runsInWindow
- currentAdoptionRate, currentPending
- Zeitfenster: 7, 30, 90 Tage

---

## Compliance Reporting

- eligibleUsers, acceptedUsers, pendingUsers, blockedUsers
- activeRuntimeDocuments, acceptanceCoverage, criticalComplianceFlags

---

## Reporting-Semantik und Safeguards

- correlationNotCausation-Hinweis in der UI
- insufficientHistory bei kleinen Zeitfenstern
- criticalComplianceFlags für betriebliche Hinweise

---

## i18n-Keys

- effectivenessAnalytics, insufficientHistory, remindersSent, remindersFollowedByAcceptance
- acceptanceAfterReminderRate, correlationNotCausation, pendingUsers
- healthTrends, trendWindowLabel, acceptancesInWindow, remindersSentInWindow
- currentAdoptionRate, currentPending
- complianceReport, criticalComplianceFlags, acceptedUsers, acceptanceCoverage, activeRuntimeDocuments

---

## Tests

- `legal-p26-analytics-compliance.test.ts`

---

## Build-Status

✅ Tests erfolgreich (Build-Fehler pg-Modul unabhängig von P2.6)

---

## Offene Hinweise

1. **Historische Snapshots:** Trends basieren auf Event-Historie; keine dedizierten Snapshot-Tabellen.
2. **acceptedUsers:** Konservativ als min(acceptedTerms, acceptedPrivacy) – Nutzer mit vollständiger Akzeptanz.
