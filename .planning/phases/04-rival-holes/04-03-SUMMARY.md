---
phase: 04-rival-holes
plan: 03
subsystem: ai
tags: [rival-ai, seeded-rng, state-machine, spawn, chunks, vitest]

requires:
  - phase: 04-rival-holes
    provides: HoleCore, swallowGain, MAX_HOLES and sanitised rival config (04-01)
provides:
  - Pure seeded rival decision (seek, wander, flee, chase) in @gape/shared (AI-01)
  - 5 Hz staggered schedule, bounded sense radius and per-rival seeded streams (AI-04)
  - Goal geometry with the wall-trap turn (steerDir, wanderGoal, fleeGoal)
  - Quadrant spawn picking (pickSpawnPoints) and chunkSpan for the prop lookup
affects: [04-05, 04-06]

estimate:
  tokens: 60000
  raw_tokens: 60000
  tasks: 3
  confidence: low
plan_head_before: 5faeb8267018e5636cdf27255a8bf6cdbbfce981
plan_head_after: 4bf49793b3e711302a84a0c8ef4c5df56da3861a
actuals:
  tokens: 5050
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "Every rival random choice comes from an injected mulberry32 stream (RIVAL_SEED + id); no global random source, no clock"
    - "decide() is a flat priority list (flee, chase, seek, wander) over small module-private helpers"

key-files:
  created:
    - packages/shared/src/rivalAi.ts
    - packages/shared/src/rivalGoals.ts
    - packages/shared/src/rivalSpawn.ts
    - packages/shared/src/__tests__/rivalAi.test.ts
    - packages/shared/src/__tests__/rivalSpawn.test.ts
  modified:
    - packages/shared/src/city/chunks.ts
    - packages/shared/src/index.ts
    - packages/shared/src/__tests__/cityChunks.test.ts

key-decisions:
  - "Decision.target is the hole id as a string (HoleCore ids are strings), null when the decision is not about another hole"
  - "chunkSpan takes the circle centre as a Vec2 (grid, center, radius) to stay within max-params 3 and returns { colMin, colMax, rowMin, rowMax }"
  - "Prey is the nearest alive strictly smaller hole anywhere on the map (no sense-radius cap), as the plan wrote it; distance already discounts the pull"
  - "Spawn quadrant groups are sorted by distance from the origin (not from the avoid point), per the plan"

requirements-completed: [AI-01, AI-04]
status: complete
duration: 10min
completed: 2026-12-15
---

# Phase 4 Plan 03: Rival Brains Summary

**A rival's whole decision is a pure, seeded function in @gape/shared: flee a nearby larger hole (turning 90 degrees off a wall), hunt a smaller one linearly with aggression, otherwise seek the best prop per distance, otherwise wander, decided at 5 Hz staggered, with one-per-quadrant spawn picking and a chunk span for the prop lookup.**

## Accomplishments
- `rivalAi.ts`: `decide(input, rng)` with priority flee, chase, seek, wander; `propUtility` (points / (distance + 1), one jitter draw of 0.9 to 1.1), `chaseUtility` (aggression times `swallowGain`, so a rival values a victim exactly as the swallow rule pays it), `senseRadius` (10 + 3 x radius), `firstDecisionAt` (k / n of 0.2 s), `rivalRng(id)` (`mulberry32(4242 + id)`).
- `rivalGoals.ts`: `steerDir` (unit vector, zero within 0.25), `wanderGoal` (12 to 24 away, clamped), `fleeGoal` (16 ahead, rotated 90 degrees toward the map centre when the edge would clamp it; sitting on the threat runs to the centre, or along +x at the origin).
- `rivalSpawn.ts`: `pickSpawnPoints(candidates, count, avoid)` round-robin over quadrants (+x+z, -x+z, -x-z, +x-z), points on an axis or nearer than the minimum dropped, input untouched.
- `chunks.ts`: `chunkSpan(grid, center, radius)` clamped column and row range.
- Tests: 20 in `rivalAi.test.ts`, 5 in `rivalSpawn.test.ts`, 2 added to `cityChunks.test.ts`. Shared coverage 99.84 / 96.94 / 100 / 100 (rivalAi 100 / 91.3, rivalGoals and rivalSpawn 100).

## Task Commits
1. Task 1 (tracer): seek and wander on a seeded 5 Hz stagger - `956e059`
2. Task 2: flee with the wall-trap turn, chase linear in aggression - `eb55a51`
3. Task 3: quadrant spawn picking and `chunkSpan` - `4bf4979`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Type fit] Decision.target is a string or null, not a number or -1**
- **Found during:** Task 1
- **Issue:** the plan describes `target` as a hole id with -1 for none, but `HoleCore.id` (04-01) is a string.
- **Fix:** `target: string | null`.
- **Commit:** 956e059

**2. [Rule 3 - Lint] chunkSpan parameter count**
- **Found during:** Task 3
- **Issue:** `chunkSpan(grid, x, z, radius)` has four parameters; the lint gate allows three.
- **Fix:** `chunkSpan(grid, center, radius)` with `center: Vec2`; the result type `ChunkSpan` is exported. The plan's behaviour cases are unchanged apart from the call shape. 04-05 must call it with a Vec2.
- **Commit:** 4bf4979

None otherwise.

## Verification
`pnpm lint && pnpm typecheck && pnpm test`: see the final report for the full-run numbers.

## Known Stubs
None.

## Threat Flags
None: pure functions with no I/O; T-04-07 to T-04-09 mitigations are in place (injected seeded stream and no `Math.random`, bounded sense radius and clamped `chunkSpan`, distinct spawn points from the candidates only).

## Self-Check: PASSED
- Files found: rivalAi.ts, rivalGoals.ts, rivalSpawn.ts, rivalAi.test.ts, rivalSpawn.test.ts
- Commits found: 956e059, eb55a51, 4bf4979
