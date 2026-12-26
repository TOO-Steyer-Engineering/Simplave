# Document Operations – Troubleshooting Notes

## Overview

Common issues and resolutions for the Document Operations platform.

## Known Issues

### Supabase Realtime Test Failure

- **Symptom**: 8 test suites fail with `tslib_1.__importDefault is not a function`
- **Cause**: Existing Supabase Realtime dependency issue
- **Impact**: Document Operations logic tests pass; affected suites are company/document-flow, attachment-storage, etc.
- **Workaround**: Run Document Operations tests only: `npx vitest run src/lib/documents/__tests__/`

## Common Operator Issues

### Queue Empty

- **Check**: Saved view or triage preset may filter all items
- **Action**: Reset filters or switch to default view

### Approval Blocked

- **Check**: Governance-sensitive action requires approval
- **Action**: Review approval queue; approve or reject

### Send Failed

- **Check**: Provider status, email configuration
- **Action**: Retry; check provider logs if repeated

### Degraded State

- **Check**: Attention rail or panel for degraded notices
- **Action**: Follow fallback guidance; avoid critical writes until resolved

## Admin Issues

### Import Divergence

- **Check**: Baseline imports panel for divergence banner
- **Action**: Review compatibility; re-import or update local version

### Certification Failed

- **Check**: Gate results for failed rationale
- **Action**: Address failed gates; re-run certification

### Control Finding

- **Check**: Control findings panel
- **Action**: Acknowledge, dismiss, or remediate per policy
