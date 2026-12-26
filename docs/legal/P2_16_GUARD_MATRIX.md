# P2.16 Guard Matrix – Legal Runtime

## Entry Points und Guard-Anforderungen

| Entry Point | Guard | Beschreibung |
|-------------|-------|--------------|
| /settings/tenant/legal-runtime | requireLegalAdmin | Page-Loader |
| getTenantLegalRuntimeOverviewAction | legal.admin | Dashboard-Daten |
| getGovernanceReportingAndCapacityAction | legal.admin | Reporting |
| getLegalWorkQueuePagedAction | legal.admin | Queue |
| setLegalQueueAssignmentAction | legal.admin | Assignment |
| getWorkloadBalancingAndSuggestionsAction | legal.admin | P2.14 Suggestions |
| listLegalQueueSavedViewsAction | legal.admin | Saved Views |
| createLegalQueueSavedViewAction | legal.admin | Saved View CRUD |
| updateLegalQueueSavedViewAction | legal.admin | Saved View CRUD |
| deleteLegalQueueSavedViewAction | legal.admin | Saved View CRUD |
| getAssignmentAutomationPolicyAction | legal.admin | P2.15 Policy |
| updateAssignmentAutomationPolicyAction | legal.admin | P2.15 Policy |
| listRoutingPresetsAction | legal.admin | P2.15 Presets |
| createRoutingPresetAction | legal.admin | P2.15 Presets |
| applyRoutingPresetAction | legal.admin | P2.15 Preset Apply |
| listTriagePlaybooksAction | legal.admin | P2.15 Playbooks |
| getAutomationVisibilityMetricsAction | legal.admin | P2.15 Metrics |
| disableAutoClosureAction | legal.admin | Auto-Closure |

## Konsistenz
- UI-Schnellaktionen (Quick-Assign, Assign, Self-Assign) rufen setLegalQueueAssignmentAction auf → serverseitig legal.admin
- canQuickAssign/canApplyPreset steuern nur Sichtbarkeit; Actions bleiben guard-geschützt
