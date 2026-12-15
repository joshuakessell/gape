---
phase: 04-rival-holes
plan: 01
subsystem: shared-rules
tags: [shared, holes, rivals, round, pure-rules, vitest]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: fitsInHole, GrowthState and applyEaten, stage thresholds
provides:
  - Hole-vs-hole swallow rule, gain and order-independent resolution in @gape/shared (AI-03)
  - Rival tuning config with defaults 3 / 0.5 / 0.85, validation and a never-throwing sanitiser (AI-04)
  - Final-place standings with shared ties
  - 'swallowed' round end reason
affects: [04-02, 04-03, 04-04, 04-05, 04-06, 04-07, 04-08, 04-09]

estimate:
  tokens: 45000
  raw_tokens: 45000
  tasks: 3
  confidence: low
plan_head_before: 3bff33d958d3a02246a253aa4ec2513d77d6bcaf
plan_head_after: c59170a3cf02d10a28faf317161ed9409c4216b8
actuals:
  tokens: 9000
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "Hole rules take a HoleCore (id, pos, growth, alive) so player and rivals share one model"
    - "Untrusted tuning goes through sanitize (clamp, never throw); code config through assert (throw)"

key-files:
  created:
    - packages/shared/src/holes.ts
    - packages/shared/src/rivals.ts
    - packages/shared/src/__tests__/holes.test.ts
    - packages/shared/src/__tests__/rivals.test.ts
  modified:
    - packages/shared/src/round.ts
    - packages/shared/src/index.ts
    - packages/shared/src/__tests__/round.test.ts

key-decisions:
  - "HOLE_SWALLOW_BONUS is 10, a third of the first benchmark, so a fresh rival is a handful of props, never a shortcut"
  - "MAX_RIVALS 7, MAX_HOLES 8, rival speed in 0.1..1.25 of the player's speed"
  - "Hole resolution: smallest victim first into the smallest strictly larger containing hole, with running scores so chains pass shares upward"

requirements-completed: [AI-03, AI-04]
status: complete
duration: 10min
completed: 2026-12-15
---

# Phase 4 Plan 01: Shared Hole Rules Summary

**Pure hole-vs-hole swallow rule with half-score-plus-10 gain and order-independent resolution, a validated rival tuning config (count 3, aggression 0.5, speed 0.85, max 7 rivals), final-place ranking, and a 'swallowed' round end, all in @gape/shared.**

## Accomplishments
- `swallowsHole` requires a strictly larger radius plus `fitsInHole` containment; equal holes never swallow each other; dead holes take no part.
- `resolveHoleSwallows` is pure and input-order independent; a nested chain (1.5 into 2.7 into 5.2) yields gains 12 then 41; a gain flows through `applyEaten` and can raise the swallower's stage.
- `assertRivalConfig` throws a field-named error for bad code config; `sanitizeRivalConfig` clamps untrusted values field by field and never throws.
- `placeOf` ranks by score with ties sharing the better place, frozen scores counting.
- `RoundEndReason` gained `'swallowed'`; `endRound` needed no logic change.

## Task Commits
1. Task 1 (tracer): hole-vs-hole rule, gain, ordered resolution - `a220431`
2. Task 2: rival tuning config - `d0a6fb4`
3. Task 3: placeOf and 'swallowed' end reason - `c59170a`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] max-params lint error in sanitiser helper**
- **Found during:** Task 2
- **Issue:** `pick(raw, fallback, lo, hi)` had 4 parameters, over the ESLint limit of 3.
- **Fix:** Pass the bounds as a `[lo, hi]` tuple.
- **Files modified:** packages/shared/src/rivals.ts
- **Commit:** d0a6fb4 (fixed before commit)

Otherwise: plan executed as written.

## Verification
- `pnpm --filter @gape/shared test`: 18 files, 252 tests pass.
- `pnpm --filter @gape/shared test:coverage`: passes the 80% gates (all files 99.81 lines, 97.04 branches; holes.ts 97.61 lines).
- `pnpm typecheck` and `pnpm lint` clean.

## Known Stubs
None.

## Threat Flags
None. T-04-01..03 mitigations are in place and tested (NaN/Infinity/huge/negative inputs, count above 7 throws, shuffled input gives identical events).

## Self-Check: PASSED
- Files holes.ts, rivals.ts, both test files present; commits a220431, d0a6fb4, c59170a in history.
