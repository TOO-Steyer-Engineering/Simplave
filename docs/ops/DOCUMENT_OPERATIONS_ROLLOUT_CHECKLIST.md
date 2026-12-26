# Document Operations – Rollout Checklist

## Overview

This checklist supports first tenant activation and early support period for the Document Operations platform.

## Pre-Go-Live

- [ ] Tenant created and configured
- [ ] Finance read permission granted to target roles
- [ ] Baselines imported (if using standards)
- [ ] Certification profiles configured (if required)
- [ ] Control profiles configured (if required)
- [ ] Service profiles configured (if required)
- [ ] Production build succeeds (`npx next build`)
- [ ] Document Operations tests pass (`npx vitest run src/lib/documents/__tests__/`)

## First Tenant Activation

- [ ] Admin completes guided setup flow
- [ ] Starter packages reviewed (if applicable)
- [ ] Queue and capacity visible
- [ ] Executive summary loads
- [ ] No console errors on operations page load

## Early Support Period

- [ ] Training materials delivered to operators and admins
- [ ] Troubleshooting notes available
- [ ] Known issues documented (e.g. Supabase Realtime test-suite issue)
- [ ] Feedback channel established for friction points

## Training Delivery

- [ ] Admin guide reviewed
- [ ] Operator guide reviewed
- [ ] Operator training primer delivered
- [ ] Role-based quick-start available

## Post-Go-Live Review

- [ ] Usage patterns observed
- [ ] Friction points captured
- [ ] Defaults and complexity assessed
- [ ] Decision log updated for future improvements
