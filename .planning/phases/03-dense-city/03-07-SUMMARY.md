---
phase: 03-dense-city
plan: 07
subsystem: physics
tags: [physics, active-set, performance, budget-test, reset]

requires:
  - phase: 03-dense-city
    provides: full 902-prop city, archetypes and placement rules (03-01 to 03-06)
provides:
  - activeSet.ts gate: per-frame physics loops skip sleeping rest props clear of the hole
  - Full-city headless budget test (awake, visited and step-time bounds)
  - Soundness tests for the skip and its edge cases
  - remaining() as a counter kept by markGone and resetProps
  - Play Again resets only touched bodies (propReset.ts, lastResetCount)
affects: [03-08, Phase 4]

estimate:
  tokens: 85000
  raw_tokens: 85000
  tasks: 3
  confidence: low
plan_head_before: 639b12fae9a9ba8822156b436d5039a718c2054a
plan_head_after: e27044c255bf54fe20a61adcc95b11551e8405dc
actuals:
  tokens: 7900
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A per-frame loop over every body guards with isIdleFar(pb, uid, view) before reading the engine; skipping reads only the pose buffer"
    - "Any code that changes a body (pose write, phase change, disable, kick, isolate, teleport) sets pb.touched[uid] = 1 so Play Again resets it"

key-files:
  created:
    - apps/client/src/physics/activeSet.ts
    - apps/client/src/physics/physicsStats.ts
    - apps/client/src/physics/propReset.ts
    - apps/client/src/__tests__/physicsBudget.test.ts
    - apps/client/src/__tests__/physicsActiveSet.test.ts
  modified:
    - apps/client/src/physics/propBodies.ts
    - apps/client/src/physics/pitControl.ts
    - apps/client/src/physics/world.ts
    - apps/client/src/physics/debug.ts
    - apps/client/src/physics/wobble.ts
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/__tests__/reset.test.ts

key-decisions:
  - "The retirement pass also requires the prop's committed clock to be 0 before skipping it (cheap extra guard beyond the plan's predicate)"
  - "The visit counter counts only updatePhases visits, so the switch-off case reads exactly one visit per live prop"
  - "resetPropBodies returns the uids it reset; settleSleep takes a uid list so boot sleeps all and Play Again sleeps only the reset ones"

requirements-completed: [PHY-03]

coverage:
  - id: D1
    description: "Per-frame phase and retirement loops skip props that provably cannot change"
    requirement: PHY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsActiveSet.test.ts#soundness"
        status: pass
    human_judgment: false
  - id: D2
    description: "Full-city headless budget: awake, visited and step-time bounds"
    requirement: PHY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsBudget.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "remaining() counter and dirty-only Play Again reset"
    requirement: PHY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/reset.test.ts#resets only the bodies a round touched"
        status: pass
    human_judgment: false
  - id: D4
    description: "Step time stays a small part of the 16.7 ms frame on a mid-range phone during a full round, and Play Again has no hitch"
    verification: []
    human_judgment: true
    rationale: "Needs the DEV readout on a real phone; the headless budget only proxies it"

duration: 5 min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 07: Active-set physics and dirty-only reset Summary

**Per-frame physics loops now skip sleeping rest props clear of the hole (4 to 24 props visited of 902 while sweeping a road), a full-city budget test guards it, remaining() is a counter, and Play Again resets only the bodies a round touched.**

## Performance

- **Duration:** about 5 min of agent time
- **Started:** 2026-12-15T04:11Z
- **Completed:** 2026-12-15T04:16Z
- **Tasks:** 3
- **Files modified:** 12 (5 new)

## Accomplishments

- `isIdleFar` gates `updatePhases` and `retireAll`: phase rest, awake flag 0, wobble clock 0 (and committed clock 0 in retirement), pose-buffer distance beyond opening radius + 0.5. No phase, wobble, carry or scoring rule changed.
- `physicsStats` body moved to `physicsStats.ts` (`statsOf`) and `retireAll` moved to `pitControl.ts`, freeing world.ts (now 174 lines); `physicsStats()` keeps its name, location and fields for the 03-08 readout.
- Budget test over the 902-prop city, three sweeps along z = 0 from x 0 to 50 (tiers 0, 2, 4). Measured on this machine:

| Tier (radius) | max awake | max visited | mean step | p95 step |
|---|---|---|---|---|
| 0 (1.5) | 3 | 4 | 0.82 ms | 1.20 ms |
| 2 (2.7) | 6 | 6 | 0.85 ms | 1.10 ms |
| 4 (5.2) | 22 | 24 | 1.19 ms | 1.62 ms |

  Engine init 109 ms. Bounds asserted: awake <= 150, visited <= 200 and < a quarter of the city (225), mean <= 4 ms, p95 <= 10 ms, init <= 1500 ms. No bound needed raising.
- Soundness test: across all three sweeps every skipped prop's `phaseDecision` is `rest` and not resisting (skipped count above 902 per sweep; zero wrong). Mutation check: removing the wobble-clock term from `isIdleFar` fails the resisting-prop test.
- `remaining()` is `placedProps.length - goneCount`; `markGone` counts once per prop, `resetProps` zeroes it.
- Dirty-only reset: a round that eats one isolated pebble resets 1 body (`lastResetCount()`), an immediate second reset resets 0, and every reset case still passes (snapshots identical, all bodies enabled, asleep, within 0.01 of seed).

## Task Commits

1. **Task 1: Active-set gate and full-city budget test** - `2da388a` (feat)
2. **Task 2: Soundness proof and counter-based remaining** - `35e27e6` (feat)
3. **Task 3: Dirty-only Play Again reset** - `e27044c` (feat)

**Plan metadata:** the docs(03-07) commit that follows this file.

## Files Created/Modified

- `apps/client/src/physics/activeSet.ts` - `ACTIVE_MARGIN`, `isIdleFar`, visit counter, test switch
- `apps/client/src/physics/physicsStats.ts` - `statsOf`, counts and drift outside world.ts
- `apps/client/src/physics/propReset.ts` - `resetPropBodies` (touched only), `lastResetCount`
- `apps/client/src/physics/propBodies.ts` - gate in `updatePhases`, `phaseDecision`, `touched` flags, `poseAt` exported
- `apps/client/src/physics/pitControl.ts` - gated `retireAll`, touched on retire
- `apps/client/src/physics/world.ts` - `beginVisits`, delegates stats, reset sleeps only reset bodies
- `apps/client/src/physics/debug.ts`, `wobble.ts` - `sleepBody` hook; touched flags on isolate, teleport and kick
- `apps/client/src/game/propsRuntime.ts` - `goneCount`
- `apps/client/src/__tests__/physicsBudget.test.ts`, `physicsActiveSet.test.ts`, `reset.test.ts`

## Decisions Made

Autopilot run, no decision checkpoints were reached. See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Touched flag also set in `kick` and `debugTeleport`**
- **Found during:** Task 3
- **Issue:** The plan lists pose write, phase change and disable; a body kicked or teleported by a hook and reset before the next sync would not be flagged.
- **Fix:** set `pb.touched[uid] = 1` in `kick` (wobble.ts) and `debugTeleport` (debug.ts).
- **Commit:** `e27044c`

**2. [Rule 1 - Lint] `resetPropBodies` exceeded the 15-statement limit**
- **Found during:** Task 3; fixed by extracting `restoreBody` before the commit. **Commit:** `e27044c`

**3. [Process] TDD red/green not split into separate commits**
- Tasks 1 to 3 carry `tdd="true"`, but each task's tests import symbols that do not exist before the implementation, so a standalone RED commit cannot compile or pass the commit hooks. Each task is one `feat` commit containing code and tests; the soundness test was mutation-checked to confirm it fails when the gate is weakened.

**4. [Test strengthening] Resisting-prop test**
- The first version passed even with the wobble-clock guard removed (the awake flag alone kept the crate visited). The test now holds the crate asleep under the hole for one frame so awake is 0 with a running clock, which does fail without the guard.

**Total deviations:** 4 (1 Rule 2, 1 Rule 1, 2 process/test notes). **Impact:** none on behaviour or scope.

## Issues Encountered

None. Mean step stays near 1 ms because `syncPoses`, `scoreFallen` and `controlPits` still make one cheap call per body; they are outside this plan's scope and well inside the budget.

## Manual-only (real phone)

- With the DEV build on a mid-range phone, play a full 60 s round on the full city and note the readout's step mean and max; confirm no visible stutter sweeping dense blocks at Abyss and no hitch on Play Again (03-08 adds live, awake and drawn counts to the readout).

## Known Stubs

None.

## Threat Flags

None. Threats T-03-14, T-03-15 and T-03-16 are mitigated by the soundness, budget and reset tests above.

## Verification

`pnpm lint`, `pnpm typecheck`, `pnpm test` (shared 224, client 226 = 450), `pnpm test:coverage` and `pnpm build` all exit 0.

## Next Phase Readiness

Ready for 03-08. `physicsStats()` and `physicsTiming()` are still exported from `physics/world.ts` with the same fields; `propPhases` and `poseState` behave as before.

## Self-Check: PASSED

Created files exist (activeSet.ts, physicsStats.ts, propReset.ts, physicsBudget.test.ts, physicsActiveSet.test.ts); commits 2da388a, 35e27e6 and e27044c are ancestors of HEAD; all five CI commands pass.
