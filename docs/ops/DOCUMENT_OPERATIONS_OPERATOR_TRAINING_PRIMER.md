# Document Operations – Operator Training Primer

## Overview

Quick primer for operators: common flows, blocked states, approvals, communication, and escalation handling.

## Common Flows

1. **Triage**: Open queue → Apply saved view or preset → Sort by urgency
2. **Assign**: Select items → Bulk assign or single assign
3. **Act**: Open document → Use workspace actions → Apply assist flow if applicable
4. **Approve**: If governance-sensitive → Review approval queue → Approve or reject

## Blocked States

| State | What it means | What to do |
|-------|---------------|------------|
| **SLA breach** | SLA exceeded | Prioritize first |
| **Approval blocked** | Pending approval | Review and approve |
| **Escalated** | Open escalation | Resolve escalation |
| **Unassigned** | No owner | Assign to self or team |

## Approvals

- Some actions require approval before they can run.
- Check the approval queue for pending requests.
- Approve or reject with a note when possible.

## Communication

- Send communications from document context.
- If send fails: Retry. Check provider status if repeated failures.
- Partial failures: Some items may succeed; others may need retry.

## Escalation Handling

- Escalated items appear in the attention rail and queue.
- Review escalation source and level.
- Resolve or escalate further as needed.

## Quick Reference

- **Queue**: Operations page → Queue section
- **Quick actions**: Operations page → Quick action strip
- **Approvals**: Governance/approval queue
- **Attention**: Red/amber indicators for urgent items
