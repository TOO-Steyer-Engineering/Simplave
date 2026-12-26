# P2.13 – Assignment, Ownership & Team Triage

## Ziel
P2.13 erweitert die Governance-Work-Queue um personelle Verantwortlichkeit, klare Ownership-Zustaende und teambezogene Triage.

## Umgesetzt
- Assignment-Modell mit `legal.legal_queue_assignments` (tenant-sicher, unassigned explizit).
- Auditability ueber `legal.legal_queue_assignment_events`.
- Zentrale Assignment-Policy in `assignment-ownership-policy.ts`.
- Guard-geschuetzte Actions fuer Assignment und Self-Assign.
- Queue-Integration fuer Ownership-Daten, Ownership-Filter und Team-Filter.
- Saved-Views kompatibel zu neuen Assignment-/Ownership-Feldern.
- Ownership/Workload-Metriken fuer unassigned backlog, assigned-to-me, assigned-to-others und kritische unassigned Faelle.
- UI-Erweiterung fuer Assignment-Spalten, Ownership-Filter und Schnellaktionen.

## Hinweise
- Ownership bleibt fachlich getrennt von Resolution-/Closure-Status.
- Team-Triage bleibt eine operative Sicht (`team_key`) ohne neues globales Rollenmodell.

