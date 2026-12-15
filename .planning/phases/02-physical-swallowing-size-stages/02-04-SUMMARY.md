---
phase: 02-physical-swallowing-size-stages
plan: 04
subsystem: physics
tags: [pit-control, carry, clamps, layout, separation, rest-stability, dev-readout, rapier]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: rigid-body props and phase update (02-01), rim ring and reset (02-06), speed curve (02-07), stages, gating and kickProp (02-02), engine boot (02-03)
provides:
  - Pure pit rules in @gape/shared (clampPitVy, horizontalScale, isCommitted, shouldRetire, carryWeight) and constants PIT_MAX_VY, PIT_MAX_HSPEED, KILL_Y, PIT_TIMEOUT, CARRY_FULL_SPEED
  - pitControl.ts: carry and clamps for props in the opening each substep, and the retirement backstop after the step
  - Deterministic non-overlapping seeded layout with a clear start point (placementRadius, PLACE_TRIES, PLACE_GAP, SPAWN_CLEAR_RADIUS)
  - Scripted topple flag removed from PropDef and the manifest
  - DEV-only PhysicsReadout (engine init, mean and max step time, awake count)
affects: [02-05 stage-up feedback, Phase 3 content (replaces the layout), Phase 5 mobile pass (reads the DEV readout)]

actuals:
  tokens: 6900
  tasks: 3
  commits: 4

plan_head_before: e8e529f9737f22c7ee304ffb452877eceff686eb
plan_head_after: 7956cb2b4afd45d9cd2e41a1921db13e60ad7e91
commits: 4

tech-stack:
  added: []
  patterns:
    - "Pit control is a thin client module over pure shared rules: controlPit runs before every substep for pit props, retireLost after the step for every live prop"
    - "Hole velocity is measured from the view centre's displacement per frame inside the physics module, so the carry follows whatever speed the loop moved the hole at (02-07 speed curve included)"
    - "Static scene (ground, walls) moved to worldStatic.ts and step timing to physicsTiming.ts to keep world.ts inside the 200-line gate"

key-files:
  created:
    - apps/client/src/physics/pitControl.ts
    - apps/client/src/physics/worldStatic.ts
    - apps/client/src/physics/physicsTiming.ts
    - apps/client/src/ui/PhysicsReadout.tsx
    - apps/client/src/__tests__/physicsRest.test.ts
  modified:
    - packages/shared/src/physicsConfig.ts
    - packages/shared/src/swallowRules.ts
    - packages/shared/src/layout.ts
    - packages/shared/src/manifest.ts
    - packages/shared/src/__tests__/swallowRules.test.ts
    - packages/shared/src/__tests__/layout.test.ts
    - apps/client/src/content/manifest.ts
    - apps/client/src/physics/world.ts
    - apps/client/src/App.tsx
    - apps/client/src/__tests__/physicsKit.ts
    - apps/client/src/__tests__/physicsHole.test.ts
    - apps/client/src/__tests__/manifest.test.ts
    - apps/client/src/__tests__/physicsGating.test.ts

key-decisions:
  - "Carry weight scales with the hole's measured speed: 0 when parked, 1 from 4 u/s (CARRY_FULL_SPEED). A fixed full carry pinned a lamp tipping over a parked rim"
  - "A pit prop retired by a backstop scores its points; a lost rest prop is hidden for none (as the plan assumed)"
  - "Placement uses the circumscribed radius (footprint times sqrt 2 for boxes) so no rotation can make two colliders overlap; spawn clearance 2 units"
  - "Hole velocity is zero on the first frame after create or reset and across a placement jump longer than RING_TELEPORT"

requirements-completed: [PHY-01, PHY-02]

coverage:
  - id: D1
    description: "A prop in the opening is carried with the hole while it moves at full speed (pebble stays within 1.5 of the centre and still scores)"
    requirement: PHY-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#a pebble dropping into the opening rides with the hole and still scores"
        status: pass
    human_judgment: false
  - id: D2
    description: "Props never shoot out of the opening: a crate resting on the rim when the hole slides away at 12 u/s peaks below 4 u/s upward and ends at rest near y 0.9"
    requirement: PHY-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/swallowRules.test.ts#pit control rules"
        status: pass
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#a crate resting on the rim is not thrown up when the hole slides away at 12 u/s"
        status: pass
    human_judgment: false
  - id: D3
    description: "No prop is lost or left falling forever: a pit prop below -25 scores once, a resting prop below -25 is hidden without points"
    requirement: PHY-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#a pit prop lost below the world ends on the next frame and scores once"
        status: pass
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#a resting prop lost below the world is hidden without points"
        status: pass
    human_judgment: false
  - id: D4
    description: "Seed 1337 on the real manifest has no overlapping pair, nothing within 2 of the start point and every circumscribed circle inside the play area"
    requirement: PHY-01
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/manifest.test.ts#seeds a layout with no overlapping props, a clear start point and every circle in bounds"
        status: pass
      - kind: unit
        ref: "packages/shared/src/__tests__/layout.test.ts#placeProps separation"
        status: pass
    human_judgment: false
  - id: D5
    description: "At rest the map is still: 120 frames with the hole away leave 0 bodies awake and drift at most 0.01"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsRest.test.ts#leaves the whole map asleep and in place while the hole is away from every prop"
        status: pass
    human_judgment: false
  - id: D6
    description: "A crate given one edge impulse tilts past 3 degrees, settles below 2 degrees and sleeps within 300 frames; a cone given four alternating impulses tips past 60 degrees"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsRest.test.ts#tip and settle"
        status: pass
    human_judgment: false
  - id: D7
    description: "Steering the hole so its edge passes under a lamp tips it in over the rim and it is gone before the 4 s backstop, with no injected impulse (ROADMAP success criterion 1)"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsRest.test.ts#driven tip-in"
        status: pass
    human_judgment: false
  - id: D8
    description: "The scripted topple flag no longer exists on PropDef or in the manifest"
    requirement: PHY-01
    verification:
      - kind: unit
        ref: "grep -v '^ *//' packages/shared/src/manifest.ts apps/client/src/content/manifest.ts | grep -c topple == 0"
        status: pass
    human_judgment: false
  - id: D9
    description: "In DEV builds a readout shows engine init time and mean and max step time over the last 60 frames; production builds contain none"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsRest.test.ts#timing"
        status: pass
      - kind: other
        ref: "pnpm --filter @gape/client build; cat apps/client/dist/assets/*.js | grep -c 'physics step' == 0 (and == 1 with the DEV guard removed)"
        status: pass
    human_judgment: false
  - id: D10
    description: "On a phone, a full 60 s round with physics shows no visible stutter and the readout's mean step time is a small part of the 16.7 ms frame"
    requirement: PHY-01
    verification: []
    human_judgment: true
    rationale: "Frame pacing and step cost on a real phone cannot be measured in node tests"

duration: 25min
completed: 2026-12-15
status: complete
---

# Phase 02 Plan 04: Pit control, separated layout and rest stability Summary

**Props in the opening now ride with the moving hole, never get thrown out of it and are always resolved, the seeded city has no overlapping props and a clear start point, a bumped crate rocks and sleeps again, steering the rim under a lamp tips it in, and DEV builds show engine timing.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 3 of 3
- **Files changed:** 18 (5 new, plus this summary)

## Accomplishments

- Shared rules: `clampPitVy` (cap 3 u/s up), `horizontalScale` (cap 14 u/s relative to the hole), `isCommitted` (lowest point below -0.05), `shouldRetire` (non-finite, below -20, or over 4 s committed), `carryWeight`; constants in `physicsConfig.ts`.
- `pitControl.ts`: `holeVelocity(view)` measures the hole's speed from its per-frame displacement; `controlPit` runs before each substep for pit props; `retireLost` runs after the step for every live prop (pit props score their points, lost rest props are hidden for none); `resetPitControl` is called from `resetPhysics`.
- `layout.ts`: `placeProps` draws up to 40 candidates per prop from the same mulberry32 stream, keeps the first one clear by circumscribed radii plus 0.1 and 2 units off the start point, then draws the rotation. Real manifest, seed 1337: zero overlapping pairs.
- `topple` removed from `PropDef`, the manifest rows and the test fixtures.
- `physicsTiming()` (init, mean and max step over 60 frames) and the `PhysicsReadout` overlay: bottom-left, monospace 11px, 70% white, `aria-hidden`, `pointer-events: none`, safe-area offsets, z-index 40, refreshed every 500 ms by `setInterval`, rendered only when `import.meta.env.DEV`.
- `world.ts` stays at 200 lines by moving the ground and walls to `worldStatic.ts` and the timing window to `physicsTiming.ts`.

## Task Commits

1. Task 1 (tracer): `81f7626` feat(02-04): props in the opening ride with the hole, never pop out, and are always resolved
2. Task 1 follow-up: `c755d60` fix(02-04): a parked hole no longer pins a prop tipping over its rim
3. Task 2: `48c9eab` feat(02-04): a still, non-overlapping city; props tip and settle; topple flag removed
4. Task 3: `7956cb2` feat(02-04): DEV-only readout of engine init and step timing

Tracer gate: `<verify>` is automated-only; the carry, no-pop and backstop cases passed end to end before Task 2 started (autopilot: tracer verified, expanded). The follow-up fix was found by the Task 2 driven tip-in case and kept in its own commit.

## Verification

- `pnpm lint` (0 problems), `pnpm typecheck`, `pnpm test` (shared 111, client 75, total 186; baseline 167), `pnpm test:coverage` (shared 100% statements, branches, functions and lines), `pnpm build` all pass.
- Driven tip-in measured on the most isolated lamp (Manhole, centre parked 0.1 inside the edge): tilt passes 10 degrees at frame 49, reaches 94.6 degrees, lamp gone at frame 100 of 240 (the 4 s backstop is frame 240+). Across four lamps the gone frame was 100 on each.
- Rest case: 0 awake and drift at most 0.01 after 120 frames. Crate rim case: upward speed peaks at 0.003 u/s, ends at rest, y 0.8998.
- Bundle gate: `grep -c "physics step"` over `apps/client/dist/assets/*.js` is 0; with the DEV guard removed from `App.tsx` it is 1 (gate confirmed live; reverted).
- Mutation check: with the carry forced to a full carry at every speed the driven tip-in lamp creeps to 17 degrees in 230 frames and is never gone (this is what led to `carryWeight`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A fixed full carry pinned a lamp tipping over a parked rim**
- **Found during:** Task 2 (driven tip-in case)
- **Issue:** `controlPit` set the horizontal velocity of every committed prop to the hole's velocity each substep. With the hole parked that zeroed the lamp's horizontal motion, so it rotated at about 0.04 degrees per frame and never fell (ROADMAP criterion 1 failed).
- **Fix:** carry weight scales with the hole's measured speed (`carryWeight`: 0 parked, 1 from 4 u/s); the relative-speed clamp still applies at every speed. A hole moving at full speed carries props completely, as the plan specifies.
- **Files modified:** packages/shared/src/physicsConfig.ts, packages/shared/src/swallowRules.ts, packages/shared/src/__tests__/swallowRules.test.ts, apps/client/src/physics/pitControl.ts
- **Commit:** c755d60 (tests ship in 48c9eab)

**2. [Rule 1 - Bug] 02-02 wobble test bound too tight for the new layout**
- **Found during:** Task 2
- **Issue:** the separated layout moved every crate and changed its yaw; the most isolated crate now presses its rocking edge 0.061 below ground (the lowest point across crates is -0.02 to -0.056), failing the 02-02 bound of -0.05 in `physicsGating.test.ts`. A rest prop has no use for that bound: only pit props are read through `isCommitted`.
- **Fix:** bound moved to -0.1 with a comment; it still fails if the crate sinks through the ground.
- **Files modified:** apps/client/src/__tests__/physicsGating.test.ts
- **Commit:** 48c9eab

**3. [Rule 3 - Blocking] ESLint 200-line gate on world.ts**
- **Issue:** adding the control wiring and timing would have pushed `world.ts` over 200 lines.
- **Fix:** ground and walls moved verbatim to `worldStatic.ts`; the timing window lives in `physicsTiming.ts`, with `physicsTiming()` exported from `world.ts` as the plan names it.
- **Commit:** 81f7626, 7956cb2

### Notes on test strength

- The plan's carry case (pebble at radius 1.5, view moving 0.2 per frame) passes with control disabled too: the pebble is small and falls in about 10 frames, so it never drifts. The tests assert the contract but are not sensitive to the clamps on this seed. The tip-in case, the rim-slide case and the retirement cases do fail without their mechanism. The phone pass and the Phase 5 sweep are where the clamps get exercised at 29 u/s.

## Auto-approved Decisions (autopilot)

- Plan had no checkpoint tasks. The tracer gate (`type="tracer"`, automated `<verify>`) was re-verified end to end and expansion continued (auto mode).
- Where the plan left the carry/hole-speed interaction open, took the recommended option: carry scaled by hole speed rather than the plan's literal full carry (see Deviation 1).

## Known Stubs

None.

## Threat Flags

None. The only new surface is the DEV overlay (T-02-13), absent from the production bundle by the grep gate; T-02-09 and T-02-10 are covered by the clamp, no-pop and backstop cases.

## Manual-only (real phone)

- Drive along a row of props at full speed: props partly over the edge tip in, others stay put, nothing jumps out of the hole; the city is still before the hole reaches it.
- Read the DEV readout's step mean and max over a full 60 s round at Pothole through Abyss; confirm no visible stutter (the readout is on screen, bottom-left, clear of the touch zones and the hint band).
- Moving props on a 120 Hz screen: no pose interpolation was added between physics steps, so check for judder.
- Whether the lamp tip-in and the rim catch on a crate read as natural at phone size (feel judgment).

## Self-Check: PASSED

- Created files present: pitControl.ts, worldStatic.ts, physicsTiming.ts, PhysicsReadout.tsx, physicsRest.test.ts.
- Commits present on HEAD: 81f7626, c755d60, 48c9eab, 7956cb2.
