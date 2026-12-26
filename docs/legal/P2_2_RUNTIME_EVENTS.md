# P2.2 Legal Runtime Events – Traceability

**Spec:** p2_2_tenant_role_guarding_runtime_notifications_adoption_monitoring

## Notification Events (hr_core_notifications.source_type)

| Event | Auslöser | Empfänger | Verwendung |
|-------|----------|-----------|------------|
| `LEGAL_RUNTIME_ADOPTION_MILESTONE_50_*` | User akzeptiert, Adoption ≥50% | Tenant-Admins (legal.admin) | Betrieblicher Hinweis: Adoption-Fortschritt |
| `LEGAL_RUNTIME_ADOPTION_MILESTONE_90_*` | User akzeptiert, Adoption ≥90% | Tenant-Admins | Betrieblicher Hinweis: Adoption nahezu vollständig |
| `LEGAL_RUNTIME_ADOPTION_MILESTONE_100_*` | User akzeptiert, Adoption 100% | Tenant-Admins | Betrieblicher Hinweis: Vollständige Adoption |
| `LEGAL_RUNTIME_HEALTH_WARNING` | Tenant Overview geladen, healthWarningsCount > 0 | Tenant-Admins | Betrieblicher Hinweis: Runtime-Health-Checks |
| `LEGAL_RUNTIME_PENDING_ACCEPTANCES` | Tenant Overview geladen, pending > 0 | Tenant-Admins | Betrieblicher Hinweis: Ausstehende Akzeptanzen |

Deduplication: Pro Event-Typ und Tenant nur eine Notification innerhalb von 24 Stunden.
