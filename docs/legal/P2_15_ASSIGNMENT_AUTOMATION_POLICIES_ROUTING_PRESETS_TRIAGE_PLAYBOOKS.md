# P2.15 – Assignment Automation Policies, Routing Presets & Triage Playbooks

## Ziel
P2.15 erweitert den Legal-Runtime-Stand um steuerbare Assignment-Automation-Policies, wiederverwendbare Routing-Presets und operative Triage-Playbooks.

## Assignment Automation Policy
- Automationsstufen: suggestion_only, allow_quick_assign, allow_preset_routing, auto_assign_disabled
- Tenant-scoped (1 Zeile pro Tenant in legal.assignment_automation_policy)
- Steuert, wann Quick-Assign und Preset-Routing erlaubt sind

## Routing Presets
- Wiederverwendbare Routing-Voreinstellungen
- Config: caseTypes, governanceState, dueBucket, teamPreference, assigneePreference, fallbackTeamKey
- Sichtbarkeit: personal | tenant
- Tabelle: legal.legal_queue_routing_presets

## Triage Playbooks
- Operative Handlungsempfehlungen für wiederkehrende Lagen
- Config: applicabilityConditions, recommendedActions, recommendedFilter, recommendedSort, priorityHint
- Tabelle: legal.legal_triage_playbooks

## Resolution Layer
- getEffectiveAssignmentAutomationPolicy
- listRoutingPresets, listTriagePlaybooks
- resolveApplicablePreset, resolveApplicablePlaybook
- canQuickAssign, canApplyPreset

## Actions & Auditability
- getAssignmentAutomationPolicyAction, updateAssignmentAutomationPolicyAction
- listRoutingPresetsAction, createRoutingPresetAction, updateRoutingPresetAction, deleteRoutingPresetAction
- listTriagePlaybooksAction, createTriagePlaybookAction, updateTriagePlaybookAction, deleteTriagePlaybookAction
- applyRoutingPresetAction (mit recordAutomationEvent)
- getAutomationVisibilityMetricsAction
- Audit: legal.legal_automation_events (preset_apply, playbook_apply)

## Visibility Metrics
- presetUsageCount, playbookUsageCount
- quickAssignAllowedCases, routedByPresetCount, blockedByPolicyCount

## Queue UI
- Quick-Assign-Buttons nur sichtbar wenn canQuickAssign(policy, item)
- Policy wird aus loadGovernanceOperationsDashboard geladen
