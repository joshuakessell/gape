---
phase: 03-dense-city
plan: 04
subsystem: runtime-city
tags: [city, props-runtime, physics-tests, isolate, stage-tuning, instancing]

requires:
  - phase: 03-dense-city
    provides: CITY.props with uid equals index and 64 half-block chunks (03-03)
provides:
  - The round runs on CITY.props: placedProps is the city's 524 props, so lamps and bins stand on sidewalks, cars park on roads, trees grow in parks, crates and kiosks sit on plazas
  - Each archetype's InstancedMesh is sized from its placed list, not a declared maximum
  - Test-only isolate hook in physics/debug.ts and AWAY / isolated helpers in the physics kit; the Phase 2 physics suite passes on the dense city
  - Stage tuning and prop supply computed from placed counts per archetype; spawnCount and maxInstances optional
affects: [03-05, 03-06, 03-08, Phase 4]

estimate:
  tokens: 75000
  raw_tokens: 75000
  tasks: 2
  confidence: low
plan_head_before: 055196fe0898d369c34e4004ea05025255eb7b95
plan_head_after: 56e529961b228c91a242d7d8edc147b1d17244b0
actuals:
  tokens: 7350
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Physics tests hold one subject alone: isolated(defId, rank) disables and marks gone every prop within 6 units, resetGame restores them"
    - "AWAY (origin, radius 1.5, tier 0) is the park spot for the hole: placement keeps the start point clear"
    - "Instance capacity comes from the placed list length, so adding archetypes needs no declared maximum"

key-files:
  created: []
  modified:
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/scene/Props.tsx
    - apps/client/src/physics/debug.ts
    - apps/client/src/__tests__/physicsKit.ts
    - apps/client/src/__tests__/physicsHole.test.ts
    - apps/client/src/__tests__/physicsRest.test.ts
    - apps/client/src/__tests__/physicsGating.test.ts
    - apps/client/src/__tests__/physicsCarry.test.ts
    - apps/client/src/__tests__/physicsShapes.test.ts
    - apps/client/src/__tests__/reset.test.ts
    - apps/client/src/__tests__/stageTuning.test.ts
    - apps/client/src/__tests__/manifest.test.ts
    - packages/shared/src/manifest.ts
    - packages/shared/src/layout.ts
    - packages/shared/src/__tests__/layout.test.ts

key-decisions:
  - "placedProps is typed readonly CityProp[] and is CITY.props itself (same array object), so the pose buffer, wobble and pit clocks index by the uid that 03-03 made equal to the array index"
  - "isolate lives in physics/debug.ts next to the other test-only hooks; no production module imports that file (grep gate: 0)"
  - "Tests call isolated() after startRound(), because startRound resets the world and would restore the cleared neighbours"
  - "The legacy 300-prop cap case is kept but now sums spawnCount ?? 0 (the scatter), since the city places 524"

patterns-established:
  - "Pick physics subjects through isolated(), park the hole at AWAY, never build an away view by offsetting a subject position"

requirements-completed: [CITY-02]

coverage:
  - id: D1
    description: "The game runs on CITY.props: placedProps is the city's array with uid equal to index, every body enabled and asleep at boot, still after 120 frames"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsRest.test.ts#numbers every prop by its index in CITY.props"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/physicsHole.test.ts#boots with every body enabled and asleep"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/physicsRest.test.ts#leaves the whole map asleep and in place while the hole is away from every prop"
        status: pass
    human_judgment: false
  - id: D2
    description: "isolate clears every neighbour within 6 of a subject without points and resetGame restores all of them; no production module imports the debug hooks"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsRest.test.ts#isolate clears every neighbour within 6 of the subject, and resetGame brings them all back"
        status: pass
      - kind: other
        ref: "grep -rlE \"from '(../physics|.)/debug'\" apps/client/src | grep -v __tests__ | wc -l = 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every Phase 2 physics behaviour (fall-in, rim catch, class gating and wobble, carry, no-pop, tip-in, exact reset, car and tree shapes) holds on the dense city with isolated subjects"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsHole.test.ts, physicsRest.test.ts, physicsGating.test.ts, physicsCarry.test.ts, physicsShapes.test.ts, reset.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Stage tuning (2x gap, last threshold within benchmarkAt(10) and the city total, 1.4x opening rule) and the 12th-benchmark supply are computed from placed props per archetype; every archetype has a placed prop"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/stageTuning.test.ts"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/manifest.test.ts#holds enough points to reach the 13th benchmark"
        status: pass
    human_judgment: false
  - id: D5
    description: "A PropDef without spawnCount or maxInstances type-checks, and the legacy scatter treats a missing count as 0"
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/layout.test.ts#treats a missing spawnCount as 0"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone the first round shows props where they belong and the city is still until the hole reaches it"
    requirement: CITY-02
    verification: []
    human_judgment: true
    rationale: "Placement plausibility and visual correctness on a real phone is a judgment; the plan lists it as a backstop manual check"

duration: 7min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 04: Dense City Runtime Summary

**The round now plays on the generated city: propsRuntime takes CITY.props (524 props), each InstancedMesh is sized from its placed list, the Phase 2 physics suite passes on the dense map through a test-only isolate hook, and stage tuning and supply are computed from placed counts.**

## Performance

- **Duration:** about 7 min
- **Started:** 2026-12-15T03:52Z (approx.)
- **Completed:** 2026-12-15T03:59Z
- **Tasks:** 2
- **Files modified:** 15 (0 created)

## Accomplishments

- `placedProps` is `CITY.props` (typed `readonly CityProp[]`); the seed constant, the scatter import and the `holeState` import are gone from `propsRuntime.ts`. `Props.tsx` sizes each instanced mesh with `Math.max(1, list.length)`.
- `isolate(uid, radius = 6)` in `physics/debug.ts` disables the body of every not-yet-gone neighbour within the radius and marks it gone without points, returning the count (0 before the engine is ready). The kit gained `AWAY` and `isolated(defId, rank)`.
- Six physics test files use `isolated` for every subject and `AWAY` wherever the hole is parked. Two new cases in `physicsRest.test.ts` assert `placedProps[i].uid === i` and that `isolate` clears all neighbours within 6 and `resetGame` restores every body and phase.
- `stageTuning.test.ts` totals are points times the placed count per archetype from `CITY.props`; `manifest.test.ts` computes the 13th-benchmark supply from placed props and asserts each archetype has at least one placed prop. All existing stage assertions pass on the interim city with no change to a threshold.
- `PropDef.spawnCount` and `maxInstances` are optional with JSDoc marking them legacy; the scatter loop uses `spawnCount ?? 0`.

## Task Commits

1. **Task 1: the round is played on the placed city (tracer)** - `d6eb297` (feat)
2. **Task 2: stage tuning and supply read the placed city** - `56e5299` (feat)

**Plan metadata:** docs commit following this summary.

## Tracer Gate

Task 1 verify (`pnpm build`, the seven client test files, `pnpm typecheck`, `pnpm lint`) passed end to end on the committed tree. Auto path with an automated-only verify and no `gate="blocking-human"`: "Tracer verified end-to-end - expanding"; no checkpoint was synthesized.

## Decisions Made

See key-decisions. Autopilot: no checkpoints were reached; every plan default was followed.

## TDD Notes

The behaviours in the plan were mostly already asserted by existing cases once the runtime switched, so the retrofit and the two new cases went in together with the production change in one commit, as in 03-01 to 03-03 (the repo has no separate RED commits). The retrofitted suite passed on the first run on the city; no expected value other than those named in the plan was loosened.

## Deviations from Plan

**1. [Rule 1 - Test assertion that cannot hold] `placedProps` length assertions**
- **Found during:** Task 1
- **Issue:** `physicsHole.test.ts` and `physicsRest.test.ts` each asserted `placedProps` length equals the sum of manifest `spawnCount`. That is the scatter total (260 plus cars and trees), not the city's 524, and `spawnCount` is now optional.
- **Fix:** both now assert `toHaveLength(CITY.props.length)`, which keeps the intent (a round neither adds nor removes props).
- **Files modified:** apps/client/src/__tests__/physicsHole.test.ts, apps/client/src/__tests__/physicsRest.test.ts
- **Commit:** d6eb297

**2. [Rule 1 - Ordering] `isolated` must run after `startRound`**
- **Found during:** Task 1
- **Issue:** `startRound()` calls `resetGame()`, which re-enables the neighbours `isolated` cleared. Picking the subject before `startRound` would silently undo the isolation.
- **Fix:** in the HUD-score, driven tip-in and wobble cases, `startRound()` runs first and `isolated(...)` after it. `reset.test.ts` already isolates inside `dirtyRoundToResults`, after `startRound`.
- **Files modified:** physicsHole, physicsRest, physicsGating tests
- **Commit:** d6eb297

**3. [Rule 2 - Coverage] Added tests the plan's behaviour list implies**
- Two cases in `physicsRest.test.ts` (uid equals index; `isolate` clears neighbours and `resetGame` restores them) and one in `layout.test.ts` (missing `spawnCount` places none). The shared one keeps the new `?? 0` branch inside the 80% gate (shared stays 100% statements, 98.83% branches).
- **Commit:** d6eb297 and 56e5299

**4. [Scope note] Legacy 300-prop cap kept**
- The plan removes only the instance-room case. The "at most 300 props" case is kept but sums `spawnCount ?? 0`, since it was a scatter-size guard and the city places 524.
- **Commit:** 56e5299

**Total deviations:** 4 (2 Rule 1, 1 Rule 2, 1 scope note). **Impact:** none on scope or behaviour.

## Issues Encountered

None. The retrofitted physics cases passed on the dense city on the first run, with no measured value to record. The most isolated crate, kiosk and car being only about 4 units from a neighbour (planner estimate) did not matter once `isolate` cleared radius 6.

## Known Stubs

None.

## Threat Flags

None. T-03-08 (isolate stays in the test-only debug module; grep gate for non-test imports returns 0) and T-03-09 (`placedProps[i].uid === i` asserted) are mitigated as planned. No new network, auth or file surface.

## Manual-only (real phone)

End-of-project phone pass, not a checkpoint:
- Props stand where they belong: lamps and bins along sidewalks, cars parked at road edges facing along the road, trees in parks, crates and kiosks on plazas, cones and pebbles on roads and plazas.
- Nothing floats or sinks; the city is still until the hole reaches it.
- Play Again restores the city exactly.
- Frame rate with 524 props and physics on a mid-range phone (the dense-city performance goal; 03-08 owns the measurements).

## CI

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage` (shared 100% statements, 98.83% branches) and `pnpm build` all exit 0. Tests: shared 228 (was 227), client 154 (was 152), 382 total (was 379).

## Next Phase Readiness

Ready for 03-05: new archetypes need only a manifest row (no `spawnCount` or `maxInstances`), a placement rule and an entry in the `ALLOWED` table in `cityContent.test.ts`; renderer capacity follows from placement. 03-06 deletes the legacy scatter, `placeProps` and the two optional fields. Note the interim stage table was only checked, not retuned: it passes on the 524-prop city, but 03-05 and 03-06 add archetypes and will change supply.

## Self-Check: PASSED

Modified files exist; commits `d6eb297` and `56e5299` are on the branch; all task acceptance greps pass (CITY.props 1, placeProps 0, maxInstances in Props.tsx 0, isolate and isolated exported, byIsolation( in gating and hole 0, `pos.x + 20` 0, non-test debug imports 0, `spawnCount?: number` 1, spawnCount in stageTuning 0); `plan_head_before..plan_head_after` counts 2 commits.

---
*Phase: 03-dense-city*
*Completed: 2026-12-15*
