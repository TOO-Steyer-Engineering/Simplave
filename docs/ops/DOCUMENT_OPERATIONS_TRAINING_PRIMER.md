# Document Operations – Training Primer

**Version:** 2026-03-07

## Operator Training

### Common Flows

| Flow | Steps | Blocked States |
|------|-------|----------------|
| Queue triage | Open queue → filter/sort → act on items | SLA breach, approval pending |
| Bulk assign | Select items → bulk assign → confirm | Governance-sensitive templates |
| Approval | Open approval queue → review → approve/reject | None |
| Communication | Select document → send → monitor status | Missing recipient, provider failure |

### Blocked States

- **SLA breach:** Urgent; resolve before other work.
- **Pending approval:** Cannot proceed until approval granted.
- **Open escalation:** Blocked until escalation resolved.
- **Unassigned:** Recommended for assignment.

### Approvals

- Approval requests appear in governance/approval queue.
- Governance-sensitive assist flows require approval before apply.

### Communication

- Transient failures: retry available.
- Permanent failures: correct recipient data, then resend.

### Escalation Handling

- Escalated items in attention rail; review escalation source before resolving.

## Admin Training

### Baselines

- Import from published standards; monitor divergence.
- Status: draft, published, imported, diverged, incompatible.

### Controls

- Run surveillance; review findings; acknowledge or dismiss.

### Certification

- Create profile; define gates; run certification; review results.

### Change Management

- Create release packages; track release history.

### Benchmarking

- Configure profiles; view maturity assessments.
