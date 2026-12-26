# Document Operations – Module Coupling Decision Framework

**Version:** 2026-03-07

## Overview

This document defines when deeper coupling between Document Operations and other business modules (Projects, Personal/HR, Finance master) is justified. The current **light cross-module integration** (read-only summaries, link display) remains the safe default unless a validated business need exists.

## Decision Matrix

| Module | Current Integration | Deeper Coupling Justification |
|--------|---------------------|------------------------------|
| **Projects** | Read-only project context (projectId, code, title, status) | Repeated manual friction, measurable value, clear ownership |
| **Personal/HR** | Read-only HR context (resourceId, code, name, role) | Same criteria |
| **Finance master** | Read-only finance context (referenceId, code, type, summary) | Same criteria |

## Minimum Justification Criteria

Deeper coupling requires **all** of:

1. **Repeated manual friction:** Users repeatedly perform manual steps that could be automated.
2. **Measurable value:** Quantifiable benefit (time saved, error reduction).
3. **Clear ownership:** Defined owner for the integration and its maintenance.
4. **Safe access model:** Read-only preferred; write coupling only with strict guardrails.
5. **Acceptable maintenance cost:** Integration does not become a maintenance burden.

## Anti-Patterns

| Anti-Pattern | Description |
|--------------|-------------|
| **Duplicated source-of-truth** | Mirroring master data into Document Operations instead of reading from source |
| **Uncontrolled write coupling** | Writing to Projects/HR/Finance from Document Operations without approval gates |
| **Full module mirroring** | Replicating entire module behavior instead of bounded, purpose-specific integration |

## Candidate Bounded Patterns

| Pattern | Read/Write | Audit Needs | Rollback Strategy |
|---------|------------|-------------|-------------------|
| **Shared status summaries** | Read-only | Trace to source | Remove summary; no data migration |
| **Coordinated workflow checkpoints** | Read + optional write | Full audit trail | Disable checkpoint; no cascade |
| **Optional dependency hooks** | Read-only | Log hook invocation | Disable hook |
| **Synchronized read models** | Read-only | Event sourcing if used | Stop sync; read model stale but safe |

## Governance

- **Architectural review required** for any write-coupled integration.
- **Light integration** (current `operation_cross_module_links`, context DTOs) is the baseline.
- Future work starts from `src/lib/documents/document-operations-cross-module-*.ts`.

## Link to Current Implementation

- **Types:** `document-operations-cross-module-types.ts`
- **Engine:** `document-operations-cross-module-engine.ts`
- **View model:** `document-operations-cross-module-view-model.ts`
- **Actions:** `document-operations-cross-module.ts`
- **UI:** `DocumentOperationsCrossModulePanel`, `OperationCrossModuleLinkListPanel`
