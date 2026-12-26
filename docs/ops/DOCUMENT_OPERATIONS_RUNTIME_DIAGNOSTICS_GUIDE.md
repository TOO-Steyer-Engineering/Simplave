# Document Operations – Runtime Diagnostics and Observability Guide

## Overview

This guide describes runtime diagnostics, performance review, security/permission review, and observability for the Document Operations theme. Observability is additive and non-invasive; it does not change business behavior.

## Review Buckets

| Bucket | Description | Priority |
|--------|-------------|----------|
| Slow aggregation | Heavy DB aggregations, N+1 patterns | High |
| Repeated fetching | Redundant loads, cache opportunities | Medium |
| Heavy rendering | Large lists, expensive components | Medium |
| Exposed admin context | Admin-only data in operator views | High |
| External session safety | Collaboration, portal session handling | High |
| Portal safety | Portal access boundaries | High |
| Cross-module link safety | Cross-module summary exposure | Medium |

## Observability Goals for Critical Workflows

- **Bulk actions**: Trace batch size, success/failure counts, partial-failure visibility
- **Communications**: Trace send attempts, provider status, retry visibility
- **Certification**: Trace run scope, gate results, validity
- **Controls**: Trace surveillance runs, finding counts
- **Executive report generation**: Trace load time, snapshot scope

## Telemetry and Trace-Friendly Summaries

Use `document-operations-runtime-diagnostics.ts` helpers:

- `classifyTelemetrySeverity(eventType, payload)` – Classify event severity
- `buildRuntimeDiagnosticSummary(performanceFindings, securityFindings, markers)` – Build combined summary

Types in `document-operations-runtime-diagnostics-types.ts`:

- `PerformanceFinding` – Loader/render bottlenecks
- `SecurityFinding` – Permission and exposure issues
- `TelemetryMarker` – Runtime event markers
- `ObservabilitySummary` – Per-flow event summary

## Known External Issues

- **Supabase Realtime**: 8 test suites fail with `tslib_1.__importDefault is not a function` when importing Supabase Realtime. This is an external dependency issue. Document Operations logic and UI tests pass independently. Separate local code health from external dependency issues when diagnosing failures.
