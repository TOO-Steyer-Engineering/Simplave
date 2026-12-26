# Document Operations – Integration Principles and Deep Coupling Framework

## Overview

This document describes the decision framework for deeper coupling between Document Operations and other business modules (Projects, Personal/HR, Finance master). Deeper coupling is only justified when a validated business need exists. The current light cross-module summaries remain the default.

## Decision Matrix

| Criterion | Minimum Requirement |
|-----------|---------------------|
| **Repeated manual friction** | Documented, measurable friction that occurs regularly |
| **Measurable value** | Clear value metric (time saved, error reduction, etc.) |
| **Clear ownership** | Single owner for the integration boundary |
| **Safe access model** | Read-only or bounded write; no uncontrolled write coupling |
| **Acceptable maintenance cost** | Integration can be maintained without destabilizing either module |

## Justification Criteria

Deeper coupling is justified when:

1. Repeated manual friction exists and cannot be solved by light summaries.
2. Value is measurable and significant.
3. Ownership is clear (Document Operations vs. source module).
4. Access model is safe (read-only preferred; write only with strict guardrails).
5. Maintenance cost is acceptable.

## Anti-Patterns

| Anti-Pattern | Description |
|--------------|-------------|
| **Duplicated source-of-truth** | Do not mirror core business data into Document Operations. Use references or summaries. |
| **Uncontrolled write coupling** | Do not allow Document Operations to write to Projects/HR/Finance without strict governance. |
| **Full module mirroring** | Do not mirror entire modules. Keep integration bounded. |

## Candidate Integration Patterns

| Pattern | Read/Write | Audit Needs | Rollback Strategy |
|---------|------------|-------------|-------------------|
| **Shared status summaries** | Read-only | Low | Remove summary; no source impact |
| **Coordinated workflow checkpoints** | Read + optional write | Medium | Disable checkpoint; fallback to manual |
| **Optional dependency hooks** | Read-only | Low | Disable hook; no source impact |
| **Synchronized read models** | Read-only | Low | Stop sync; use stale data |

## Current Baseline

The current cross-module integration (`operation_cross_module_links`, `operation_cross_module_events`) provides:

- Light summaries of project, HR, and finance context
- Read-only linkage
- No write coupling to source modules

**This remains the safe default.** Deeper coupling requires explicit architectural review and business case.

## Architecture Review

Deeper coupling requests require:

1. Business case document
2. Ownership assignment
3. Access model specification
4. Rollback/decoupling strategy
5. Maintenance cost estimate

## Link to Implementation

- **Current implementation**: `document-operations-cross-module-types.ts`, `document-operations-cross-module-engine.ts`, `document-operations-cross-module-view-model.ts`
- **UI**: `DocumentOperationsCrossModulePanel`, `OperationCrossModuleLinkListPanel`
- **Operations page**: Cross-module context section
