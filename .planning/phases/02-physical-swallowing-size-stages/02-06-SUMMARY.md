---
phase: 02-physical-swallowing-size-stages
plan: 06
subsystem: physics
tags: [rapier, kinematic-ring, collision-groups, reset, wasm]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: world, prop bodies, pose buffer, collision groups (plan 02-01)
provides:
  - Kinematic 32-segment rim ring that follows and resizes with the hole (holeBody.ts, no module state)
  - A prop wider than the opening rests on the rim; it drops in once the opening is wide enough
  - Play Again resets every body to its seeded pose, asleep, with the ring back at radius 1.5 and the origin
affects: [02-02 stages, 02-04 settle and separation, Phase 4 rival holes]

actuals:
  tokens: 6500
  tasks: 2
  commits: 2

plan_head_before: 3f6dfa7e9670112931ce0db5b28b3a1d0b11731c
plan_head_after: 8733fbdfce2529558d91b3d22e26a2ed665cd6d2
commits: 2

tech-stack:
  added: []
  patterns:
    - "Ring is plain data (HoleBody) with create/resize/move/place functions, so a second hole is a second call"
    - "Ring moves by setNextKinematicTranslation interpolated across the frame's substeps; only a jump over RING_TELEPORT is placed with setTranslation"
    - "Reset reuses every body (no re-creation): write pose, zero velocity, restore REST_GROUPS, one step, sleep all"

key-files:
  created:
    - apps/client/src/physics/holeBody.ts
  modified:
    - packages/shared/src/physicsConfig.ts
    - apps/client/src/physics/world.ts
    - apps/client/src/physics/propBodies.ts
    - apps/client/src/game/session.ts
    - apps/client/src/__tests__/physicsHole.test.ts
    - apps/client/src/__tests__/reset.test.ts

key-decisions:
  - "Ring segment rotation follows the RESEARCH snippet: quaternion half-angle -th/2, i.e. a rotation of -th about Y, so each segment's thickness axis is radial"
  - "Substep count is learned ahead of the loop with the same subtraction loop, so the interpolation factor (i+1)/n matches what actually steps"
  - "Position assertions use 4 decimal places, not 1e-6: the engine stores f32, so coordinates near 34 only match to about 2e-6"

patterns-established:
  - "Test files that touch the world reset it in beforeEach with resetGame, which now resets the physics too"

requirements-completed: [PHY-01, PHY-02]

coverage:
  - id: D1
    description: "A crate (2 by 2) over an opening of radius 0.9 stays on the rim above y 0.8 for 120 frames; after the opening grows to 2.7 it falls in and scores once within 240 frames"
    requirement: PHY-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#a crate wider than the opening sits on the rim, then drops in once the hole grows"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ring radius and centre equal the view radius and centre after a stepped frame; ring moves by interpolation and only teleports on jumps over 2 units"
    requirement: PHY-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#a crate wider than the opening sits on the rim, then drops in once the hole grows"
        status: pass
    human_judgment: false
  - id: D3
    description: "Play Again returns every body to its seeded pose, asleep, ring at radius 1.5 at the origin; three cycles identical including body handles"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/reset.test.ts#three Play Again cycles are identical and keep the same objects"
        status: pass
      - kind: integration
        ref: "apps/client/src/__tests__/reset.test.ts#every prop is at rest and counted right after resetGame"
        status: pass
    human_judgment: false
  - id: D4
    description: "The rim catch, a lamp tipping in over the rim, and Play Again leaving the city still look right on a phone"
    requirement: PHY-02
    verification: []
    human_judgment: true
    rationale: "How believable the catch and the tip look is a feel judgment"

duration: 12min
completed: 2026-12-15
status: complete
---

# Phase 02 Plan 06: Rim ring and exact reset Summary

**A kinematic 32-segment rim ring now follows and resizes with the hole so props wider than the opening rest on it and drop in once the opening grows, and Play Again puts all 260 bodies back asleep without re-creating any.**

## Performance

- **Duration:** about 12 min
- **Tasks:** 2 of 2
- **Files changed:** 8 (one new)

## Accomplishments

- `holeBody.ts`: ring of 32 overlapping cuboid segments on one kinematic body, tops flush at y 0 just outside the opening, resized in place (skips changes under 1e-4), with `moveHoleBody` (kinematic) and `placeHoleBody` (teleport). No module state.
- `world.ts`: ring built at `START_RADIUS` after the ground and walls; `stepPhysics` resizes it, places it on jumps over `RING_TELEPORT` (2 units), and moves it to the interpolated hole centre once per substep. `physicsStats` gains `ringRadius`, `ringX`, `ringZ`.
- `resetPhysics` / `resetPropBodies`: every body is enabled, set to its seeded pose with zero velocity and `REST_GROUPS`, then one step and `sleep()` on all (Pitfall 1). `resetGame` calls it after `resetHole` and `resetProps`.
- Tests: crate rim catch and drop-in; three-cycle reset test with physics booted (identical poses, phases, HUD, round, body handles, 260 enabled, 0 awake, ring at 1.5 and origin). `physicsHole.test.ts` now resets the world before each case.

## Task Commits

1. Task 1 (tracer): `9bbdcff` feat(02-06): kinematic rim ring that holds props wider than the opening
2. Task 2: `8733fbd` feat(02-06): Play Again puts every body back, asleep, in the same place

The tracer gate: `<verify>` is automated-only, and the crate case passed end to end before Task 2 started (auto mode: tracer verified, expanded).

## Verification

- `pnpm lint` 0 problems, `pnpm typecheck`, `pnpm test` (shared 88, client 40, total 128), `pnpm test:coverage` (shared 100%), `pnpm build` all pass.
- Mutation check: with the `resetPhysics` call removed from `resetGame`, the three-cycle and after-reset cases fail; restored afterwards.
- Bundle: entry chunk 1,101,050 B (limit 1.6 MB); rapier chunk unchanged.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test precision] Ring position assertion tolerance**
- **Found during:** Task 1
- **Issue:** the plan asked for 1e-6; the engine stores f32 so a crate at z of about -33.6 matches the ring only to about 2e-6.
- **Fix:** assertions use 4 decimal places (1e-4 is still far tighter than any gameplay-relevant error).
- **Files modified:** apps/client/src/__tests__/physicsHole.test.ts
- **Commit:** 9bbdcff

**2. [Task split] Reset code landed in the Task 1 commit**
- `resetPhysics` and `resetPropBodies` live in `world.ts` and `propBodies.ts`, which Task 1 also edits (`world.ts` imports `resetPropBodies`), so they were committed together; the `session.ts` wiring and reset tests are in the Task 2 commit. No behaviour difference.

**3. [Rule 1 - Test] Reset test eats a pebble through the real loop**
- The old test faked eating with `markGone`, which leaves a body enabled; the new test eats a real pebble through `stepGame`, and asserts score greater than 0 instead of tier 1 (the test sets tier 4 so the pebble is eaten).

### Auth gates

None.

## Autopilot decisions

No checkpoints in this plan.

## Known Stubs

None.

## Threat Flags

None beyond the plan's threat model. T-02-04 mitigated (same body handles across three cycles). T-02-14 mitigated (interpolated kinematic moves, `RING_TELEPORT` placement, 0.8 thick ring); 02-04 adds the velocity clamps.

## Manual-only (real phone)

- A crate on a small opening sits on the rim and drops in when the hole grows.
- A lamp partly over the edge tips in over the rim.
- The rim moving with the hole at full speed shows no judder or launched props.
- Play Again shows every prop back in place and the city still.
- Reset cost (a few hundred WASM calls) causes no visible hitch on Play Again.

## Self-Check: PASSED

holeBody.ts exists; commits 9bbdcff and 8733fbd are on the branch.
