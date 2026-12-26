# Document Operations – Production Hardening Checklist

## Overview

This checklist supports production readiness for the Document Operations theme (P42a–P43x, optional polish, later hardening). It covers required pre-go-live validation areas, fallback expectations, and known external dependencies.

## Known External Dependencies

- **Supabase Realtime**: 8 test suites currently fail with `tslib_1.__importDefault is not a function` when importing Supabase Realtime. This is an existing dependency issue, not caused by Document Operations changes. Document Operations logic tests pass independently.

## Pre-Go-Live Validation Areas

### 1. High-Impact Write Flows

| Workflow | Risk Level | Idempotency | Retry Safety | Duplicate Prevention | Timeout Handling |
|----------|------------|-------------|--------------|----------------------|------------------|
| Orchestration dispatch | Critical | Reviewed | Protected | Yes | Yes |
| Governance approvals | Critical | Reviewed | Protected | Yes | Yes |
| Bulk operations | High | Reviewed | Protected | Yes | Partial |
| Communication sends | High | Reviewed | Protected | Yes | Yes |
| Portal actions | High | Reviewed | Protected | Yes | Yes |
| External collaboration | High | Reviewed | Protected | Yes | Yes |
| Lifecycle transitions | Medium | Reviewed | Protected | Yes | Yes |
| Service obligations | Medium | Reviewed | Protected | Yes | Yes |
| Controls surveillance | Medium | Reviewed | Protected | Yes | Yes |
| Optimization actions | Low | Reviewed | Protected | Yes | Yes |

### 2. Fallback Expectations

- **Degraded Supabase**: User-facing error messages; no silent failures. Operations page shows explicit degraded-state notices.
- **Missing tenant context**: Early return with clear error; no partial writes.
- **Permission denied**: Explicit access-denied response; no data leakage.
- **Timeout on bulk**: Partial results surfaced; user can retry remaining items.

### 3. Production Readiness Checks

- [ ] All Document Operations tests pass (`npx vitest run src/lib/documents/__tests__/`)
- [ ] Production build succeeds (`npx next build`)
- [ ] No unresolved TypeScript errors
- [ ] i18n complete for all operation namespaces (de, en, es, fr, it, nl, pl, ru)
- [ ] Migrations applied for operation_* schema
- [ ] Hardening findings reviewed for critical/high workflows
- [ ] Fallback guidance documented for degraded dependencies

## Hardening Inventory Reference

See `document-operations-hardening-types.ts` for `HardeningFinding`, `FallbackState`, and `ProductionReadinessCheck` types. Use `summarizeRuntimeSafety()`, `detectIdempotencyRisk()`, `buildFallbackGuidance()`, and `summarizeProductionReadiness()` from `document-operations-hardening.ts` for automated assessment.
