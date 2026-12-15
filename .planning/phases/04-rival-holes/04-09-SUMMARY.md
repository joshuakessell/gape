---
phase: 04-rival-holes
plan: 09
subsystem: performance
tags: [budget, timing, vitest, readout, ai]
status: complete

requires:
  - phase: 04-rival-holes
    provides: rival system, holes swallowing holes (04-07), rings pool (04-05)
provides:
  - aiTiming.ts (recordAi, readAiTiming, resetAiTiming) and the timed stepRivals wrapper
  - rivalBudget.test.ts: 900 real stepGame frames with 3 and 6 rivals
  - physicsBudget.test.ts rival views (parked and moving) for 3 and 6
  - 'ai N.N ms' on the DEV readout
affects: []

estimate:
  tokens: 70000
  raw_tokens: 70000
  tasks: 3
  confidence: low
plan_head_before: 4c969bde502104bdaa574449fcd51120792eb41e
plan_head_after: 93d113599db289407bb336129c8e2e1e2fe416d1
actuals:
  tokens: 2500
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "AI timing mirrors physicsTiming: a 60-sample Float32Array ring, with frames counting all samples since reset"
    - "Budget test run helper returns a result record so the 3 and 6 rival cases share it via it.each"

key-files:
  created:
    - apps/client/src/game/aiTiming.ts
    - apps/client/src/__tests__/rivalBudget.test.ts
  modified:
    - apps/client/src/game/rivalSystem.ts
    - apps/client/src/__tests__/physicsBudget.test.ts
    - apps/client/src/ui/readoutText.ts
    - apps/client/src/ui/PhysicsReadout.tsx
    - apps/client/src/__tests__/readoutText.test.ts

key-decisions:
  - "stepRivals is a thin timing wrapper around the private runRivals; the body is unchanged"
  - "Budget time ceilings kept at the plan's values (physics 4 ms, AI 1 ms, frame 6 ms); measurements are 2 to 100 times under them"

requirements-completed: [AI-04]

duration: 15min
completed: 2026-12-15
---

# Phase 4 Plan 09: Rival budget Summary

**Per-frame rival AI timing hook, stepGame-driven budget tests with 3 and 6 rivals, parked and moving rival views in the direct physics budget, and AI time on the DEV readout.**

## Accomplishments

- Task 1 (tracer): `aiTiming.ts`, `stepRivals` timing its whole body once per call (paused and title frames record nothing), and the 3-rival budget run through real `stepGame` frames (60 warm-up, 900 measured, restart on swallow).
- Task 2: the same run with 6 rivals (`it.each([3, 6])`), and a direct `stepPhysics` budget with player plus 3 or 6 rival views (odd ids parked, even ids moving along x, tier 2 radius 2.7).
- Task 3: `formatReadout` gained `aiMeanMs` (`... ms · ai 0.3 ms · init ...`), non-finite prints 0.0; `PhysicsReadout` feeds `readAiTiming().meanMs`. The DEV gate in App.tsx is untouched.

## Measured on this container (desktop-class, not a phone)

| Case | frame mean | physics mean | AI mean | max awake | max visited |
|------|-----------|--------------|---------|-----------|-------------|
| stepGame, 3 rivals (3 runs) | 1.58 to 1.81 ms | 1.49 to 1.72 ms | 0.023 to 0.028 ms | 36 | 36 |
| stepGame, 6 rivals (3 runs) | 2.01 to 2.26 ms | 1.92 to 2.17 ms | 0.029 to 0.031 ms | 51 | 53 |
| direct physics, 3 rival views | mean 2.02 ms, p95 3.68 ms | | | 20 | 20 |
| direct physics, 6 rival views | mean 2.06 ms, p95 2.48 ms | | | 20 | 21 |

Ceilings are the plan's (physics 4 ms, AI 1 ms, frame 6 ms, p95 10 ms); none were loosened. The tightest margin is the physics mean (about 2x), as with Phase 3. The player was never swallowed in the measured runs, so no restart happened.

## Deviations from Plan

None - plan executed as written. The plan-head ledger was set from the parent of the first commit (4c969bd) after task 1 committed, since it was not created beforehand; the base is the same.

## Known Stubs

None.

## Threat Flags

None. T-04-22 is covered by the budget tests; T-04-23 by the unchanged DEV gate (grep guard passes).

## Manual checks outstanding (backstop truth)

- Smooth frame rate with 3 rivals, and with `?rivals=6`, on a real mid-range phone using the DEV readout (physics and ai numbers).

## Self-Check: PASSED

- Created files exist; commits b1e6611, bae4fc3, 93d1135 are ancestors of HEAD.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` pass.
