---
phase: 05-real-assets-phone-hardening
plan: 02
subsystem: shared-rules
tags: [shared, model-fit, variants, vitest]
status: complete

requires:
  - phase: 05-real-assets-phone-hardening
    provides: plan 01 asset pipeline (unit-footprint models, modelIndex)
provides:
  - "modelFit.ts: BoxSize, FitMode, isFitMode, hullSize, fitScale, fillRatio exported from @gape/shared"
  - "PropDef.variants and variantRange: one seeded draw per prop picks tint and model"
affects: [05-04, 05-05, 05-07, 05-08]

actuals:
  tokens: 9000
  tasks: 2
  commits: 2
plan_head_before: 626143c09bae1dab552cb892a34c6fc4df8ecb25
plan_head_after: dbdb3cb9169cf1becfe219d2d211e087b294bba9

tech-stack:
  added: []
  patterns:
    - "Degenerate sizes give 0 rather than NaN or Infinity"
    - "One rng draw per prop in uid order is kept, so the stream never depends on which archetypes have variants"

key-files:
  created:
    - packages/shared/src/modelFit.ts
    - packages/shared/src/__tests__/modelFit.test.ts
  modified:
    - packages/shared/src/index.ts
    - packages/shared/src/manifest.ts
    - packages/shared/src/city/variants.ts
    - packages/shared/src/city/types.ts
    - packages/shared/src/__tests__/cityPlacement.test.ts

key-decisions:
  - "BoxSize (w, h, d) is the exported box type, as the plan names it (RESEARCH sketch called it Box3Size)"
  - "variantRange is floor(variants) for a finite value of at least 1, else the tint count (0 without tints)"

patterns-established:
  - "Tint index is variant mod tints; model index is floor(variant / max(1, tints)) mod models"

requirements-completed: [CITY-04]
---

# Phase 5 Plan 02: Fit Maths and Variant Range Summary

**Pure `hullSize`/`fitScale`/`fillRatio` in `@gape/shared` (uniform contain fit plus the slender-prop height exception, 0 for broken sizes) and an optional `PropDef.variants` so one seeded draw per prop picks both tint and model without moving any prop.**

## Accomplishments

- `modelFit.ts`: hull box from a def (2 x footprint radius, height, 2 x hull half depth), uniform `contain` scale, `height` mode for slender props, fill ratio as the minimum over three axes, `isFitMode` guard. No three, React or DOM imports.
- `variantRange(def)` in `city/variants.ts`; `assignVariants` still takes exactly one rng draw per prop, so positions, yaws, zones, chunks and uids are identical with or without `variants`.
- The real city is unchanged while no client def sets `variants` (propTint, cityContent and stageTuning client tests pass).

## Task Commits

1. Task 1 (tracer): shared model fit maths and tests - `157cb67`
2. Task 2: `PropDef.variants`, `variantRange`, placement tests - `dbdb3cb`

## Verification

- `pnpm --filter @gape/shared test:coverage`: statements 99.84%, branches 97.4%, functions 100%, lines 100%.
- modelFit tests: 19 pass; cityPlacement + modelFit: 91 pass.
- Client propTint, cityContent, stageTuning: 35 pass. `pnpm build`, `pnpm typecheck`, `pnpm lint` clean.

## Deviations from Plan

None - plan executed exactly as written.

## Threat Flags

None. T-05-04 and T-05-05 mitigations are implemented and tested.

## Known Stubs

None.

## Self-Check: PASSED
