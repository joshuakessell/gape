---
phase: 04-rival-holes
plan: 02
subsystem: physics
tags: [physics, rapier, multi-hole, ring-pool, active-set, vitest]

requires:
  - phase: 03-physics
    provides: kinematic rim ring, pit control, idle-far active set, prop phases
provides:
  - Multi-hole physics world: stepPhysics(views) returns points per hole id (AI-02)
  - Ring pool indexed by hole id with place, enable and disable (stable engine handles)
  - propOwners: which hole each pit prop belongs to
  - One-pass any-hole capture (nearest hole, lower id on a tie) in capture.ts
  - Owner-aware pit control, retire backstops and an any-hole active set
affects: [04-03, 04-04, 04-05, 04-06, 04-07, 04-08, 04-09]

estimate:
  tokens: 100000
  raw_tokens: 100000
  tasks: 3
  confidence: low
plan_head_before: 27c6d931c5902c2dd10c2947b7182cfc75f7fff2
plan_head_after: 974864d34105c5d1ae9e945c3fb6a891fb84fe33
actuals:
  tokens: 9200
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "HoleView carries an id; physics results are arrays indexed by hole id (one reused array per frame)"
    - "One prop pass over all holes, never a pass per hole (a per-hole pass would erase wobble clocks)"
    - "Ring slots are created on first use and then only enabled or disabled; placement is never a sweep"

key-files:
  created:
    - apps/client/src/physics/capture.ts
    - apps/client/src/physics/rings.ts
    - apps/client/src/__tests__/rivalCompete.test.ts
  modified:
    - apps/client/src/physics/propBodies.ts
    - apps/client/src/physics/world.ts
    - apps/client/src/physics/pitControl.ts
    - apps/client/src/physics/activeSet.ts
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/__tests__/physicsKit.ts
    - apps/client/src/__tests__/physicsBudget.test.ts
    - apps/client/src/__tests__/physicsActiveSet.test.ts
    - apps/client/src/__tests__/physicsHole.test.ts
    - apps/client/src/__tests__/reset.test.ts

key-decisions:
  - "A rest prop goes to the nearest taking hole by centre distance; an exact tie goes to the lower id regardless of view order"
  - "A pit prop is decided against its owner only; with no owner view this frame it is left as is and the retire backstops end it"
  - "Points are credited through creditOwner(uid, amount, points): an owner id outside the frame's array scores nothing"
  - "physicsStats() gains rings (enabled ring count) and keeps every existing field"

requirements-completed: [AI-02]
status: complete
duration: 12min
completed: 2026-12-15
---

# Phase 4 Plan 02: Multi-Hole Physics Summary

**Any number of holes share one physics world: each has its own kinematic rim ring, props go to exactly one hole (nearest, lower id on a tie), points land on that hole's id, and pit control, backstops and the active set follow the owner or any hole.**

## Accomplishments
- `HoleView.id`; `stepPhysics(views)` returns points by hole id (one reused array, zero-filled each frame); the player is view id 0 in `gameLoop.ts`, so the player-only game plays as before.
- `capture.ts` holds `phaseDecision`, `capturingView`, `ownerView`, `resistsUnderAny`; `propBodies.updatePhases` is a single pass and re-exports `phaseDecision`.
- `rings.ts` pools rings by hole id (`initRings`, `syncRings`, `stepRings`, `settleRings`, `setHoleRings`, `disableHoleRing`, `ringSlot`, `enabledRingCount`, `freeRings`); handles stay the same across rounds.
- `pitControl.ts`: `holeVelocities` per id, `controlPits` uses the owner's velocity, `retireAll` credits the owner and skips only props idle-far from every hole (`isIdleFarAll`).
- Tests: `rivalCompete.test.ts` (contest, tie, ownership, velocity, carry, backstop credit), multi-hole soundness sweep and near-only-hole-1 visits in `physicsActiveSet.test.ts`, ring pool and Play Again cases in `physicsHole.test.ts` and `reset.test.ts`. A mutation check (isIdleFarAll reading only the first view) fails 8 tests, so the sweep does catch an unsound skip.

## Task Commits
1. Task 1 (tracer): multi-hole world, ring pool, ownership, one capture pass - `6d50928`
2. Task 2: owner-aware pit control, any-hole active set - `51119c3`
3. Task 3: ring pool lifecycle tests, `rings` in physics stats - `974864d`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] setHoleRings and owner crediting landed in Task 1**
- **Found during:** Task 1
- **Issue:** `resetPhysics` needed a correct place-and-disable path as soon as the ring state left `world.ts`, and a throwaway `disableAllBut` helper would have been deleted one task later; `retireAll` had to credit owners for the Task 1 tests to pass.
- **Fix:** `setHoleRings` is implemented in Task 1 (Task 3 added its tests, the stats field and the stability cases); `retireAll` credits through `creditOwner` in Task 1 while still reading the first view for gating, and Task 2 made it all-holes.
- **Files modified:** apps/client/src/physics/rings.ts, apps/client/src/physics/world.ts, apps/client/src/physics/pitControl.ts
- **Commit:** 6d50928

**2. [Rule 1 - Lint] Parameter limit**
- **Issue:** `setPhase(pb, uid, next, owner)` and `retireLost(pb, uid, dt, points)` exceeded max-params 3.
- **Fix:** ownership is written by the callers (`stepRest`, `stepPit`) and `retireLost` keeps returning the points while `retireAll` calls `creditOwner(uid, amount, points)`.
- **Commit:** 6d50928

None otherwise: the plan executed as written, including the lint warning-free bar (`pnpm lint` prints no problems).

## Verification
`pnpm lint && pnpm typecheck && pnpm test`: lint clean, typecheck 4/4, shared 252 tests, client 309 tests (36 files).

## Known Stubs
None.

## Threat Flags
None: no new endpoints, auth paths or trust boundaries; the owner array and ring pool are in-process state covered by T-04-04 to T-04-06.

## Self-Check: PASSED
- Files found: capture.ts, rings.ts, rivalCompete.test.ts
- Commits found: 6d50928, 51119c3, 974864d
