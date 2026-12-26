# P2.14 – Workload Balancing, Assignment Suggestions & Escalation Routing

## Ziel
P2.14 erweitert den Legal-Runtime-Stand um belastbare Workload-Balancing-Mechaniken, Assignment-Vorschlaege und gezieltes Escalation Routing.

## Workload Balancing
- Schwellwerte: OVERLOAD_THRESHOLD=15, UNDERLOAD_THRESHOLD=3
- Metriken: assignedOpenCount, assignedCriticalCount, overdueAssignedCount, backlogShare
- Heuristik: isOverloaded, isUnderloaded pro Assignee
- Library: `src/lib/legal/workload-balancing-suggestions.ts`

## Assignment Suggestions
- Vorschlaege fuer unassigned Faelle (max. 5 pro Fall)
- Gruende: lower_workload, team_match, escalated_unassigned, underloaded, last_known_team
- Sortierung nach Score (unterlastete bevorzugt)
- Explizit Empfehlung, keine Auto-Zuweisung

## Escalation Routing
- Typen: escalated_unassigned, critical_unassigned, overdue_unassigned
- Routing-Hinweise nur fuer unassigned Faelle
- Fallback-Team-Key bei Bedarf
- Semantisch getrennt von finaler Zuweisung

## Actions & Auditability
- `setLegalQueueAssignmentAction` mit sourceHint: "suggestion" | "routing"
- Event-Typen: suggestion_assign, routing_assign in legal_queue_assignment_events
- Guard: legal.admin fuer getWorkloadBalancingAndSuggestionsAction

## Visibility Metrics
- overloadedAssignees, unassignedCriticalWithSuggestion
- routedEscalationsCount, suggestionCoverage

## Queue UI
- Workload-Balancing-Section mit Metriken
- Quick-Assign-Buttons fuer Suggestions (erste 2 pro Row)
- Erklaerbare Gruende (reasonLabel) im UI
