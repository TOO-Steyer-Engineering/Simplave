# Document Operations – Operator Guide

## Overview

This guide covers operator workflows for the Document Operations platform: queue triage, approvals, communication, escalation handling, and common blocked states.

## Target Audience

- Document operators
- Queue triage agents
- Approval reviewers

## Operator Workflows

### Queue Triage

- **Queue**: View work items by attention bucket (breached, approval_blocked, escalated, unassigned, normal).
- **Saved views**: Use saved filters for quick access.
- **Triage presets**: Apply presets (e.g. breached first, approval blocked first).
- **Location**: Operations page → Queue section.

### Quick Actions

- **Triage**: Reach queue triage quickly.
- **Bulk assign**: Assign multiple items.
- **Approvals pending**: Review pending approvals.
- **Escalation review**: Review escalated items.
- **Location**: Operations page → Quick action strip.

### Blocked States

| State | Meaning | Action |
|-------|---------|--------|
| SLA breach | Breached SLA | Prioritize |
| Approval blocked | Pending approval | Review and approve |
| Escalated | Open escalation | Resolve escalation |
| Unassigned | No owner | Assign |

### Approvals

- **Approval queue**: Approve or reject requests. Gate-sensitive actions require approval.
- **Governance**: Approval gates are configured in rules.

### Communication

- **Sends**: Send communications from document context. Retry on failure.
- **Location**: Document detail or workspace.

### Escalation

- **Escalation review**: Review open escalations. Resolve or escalate further.
- **Location**: Operations page → Quick action strip, queue.

## Training Primer

- **Common flows**: Triage → Assign → Act → Approve (if needed).
- **Blocked states**: Check attention rail for urgency. Resolve blockers before proceeding.
- **Approvals**: Governance-sensitive actions block until approved.
- **Communication**: Retry on transient failure; check provider status.
