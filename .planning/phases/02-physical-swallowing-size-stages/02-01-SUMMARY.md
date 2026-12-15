---
phase: 02-physical-swallowing-size-stages
plan: 01
subsystem: physics
tags: [rapier, rigid-body, wasm, r3f, instancing, collision-groups]

requires:
  - phase: 01-round-loop
    provides: seeded prop layout, stepGame loop, applyEaten and benchmark path
provides:
  - Every prop is a Rapier rigid body on a fixed ground; the scripted sink and topple code is deleted
  - A prop whose centre is inside the opening drops through the ground, scores once, then is disabled and hidden
  - Pure shared rules (collision groups, nextPhase, lowestPointY, scoreDepth, per-class materials)
  - Pose buffer the renderer draws from; engine loads lazily after the Title renders
affects: [02-02 stages, 02-03 play-waits-for-engine, 02-04 settle and separation, 02-06 rim and reset]

actuals:
  tokens: 11100
  tasks: 2
  commits: 2

plan_head_before: da05b4d92403151704130b8beda8e6dc50b2af31
plan_head_after: b394f57d6d071297012d6b8e4dca34e2155c1077
commits: 2

tech-stack:
  added: ["@dimforge/rapier3d-compat@0.21.0"]
  patterns:
    - "Only rapierLoader.ts imports the engine as a value (dynamic import); everything else uses type-only imports"
    - "Pose buffer (Float32Array, stride 7) plus poseState.version: engine writes, renderer rewrites matrices only on version change"
    - "Phase swap via collision groups (REST_GROUPS / PIT_GROUPS) instead of scripted animation"

key-files:
  created:
    - packages/shared/src/physicsConfig.ts
    - packages/shared/src/swallowRules.ts
    - packages/shared/src/__tests__/physicsConfig.test.ts
    - packages/shared/src/__tests__/swallowRules.test.ts
    - apps/client/src/physics/rapierLoader.ts
    - apps/client/src/physics/propBodies.ts
    - apps/client/src/physics/world.ts
    - apps/client/src/game/physicsBoot.ts
    - apps/client/src/__tests__/physicsKit.ts
    - apps/client/src/__tests__/physicsHole.test.ts
  modified:
    - apps/client/package.json
    - pnpm-lock.yaml
    - packages/shared/src/index.ts
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/main.tsx
    - apps/client/src/scene/Props.tsx
    - apps/client/src/scene/propGeometry.ts
    - apps/client/src/__tests__/reset.test.ts
    - apps/client/src/__tests__/benchmark.test.ts
  deleted:
    - packages/shared/src/swallow.ts
    - packages/shared/src/swallowStep.ts
    - packages/shared/src/__tests__/swallow.test.ts
    - packages/shared/src/__tests__/swallowStep.test.ts
    - apps/client/src/game/swallowSystem.ts
    - apps/client/src/scene/propTransforms.ts

key-decisions:
  - "Engine dependency pre-approved by the owner; replaced the blocking legitimacy checkpoint with an automated npm view evidence gate (passed)"
  - "Cone lowest point uses the exact apex-or-base-rim form instead of the round shape formula, so a cone lying on its slant is read correctly"
  - "syncPoses writes a body one last time on the frame it falls asleep (awake flag per uid), so the drawn rest pose equals the body's final pose"
  - "markGone bumps poseState.version so the hidden instance is redrawn even when no body moved"

patterns-established:
  - "Rapier objects stay behind apps/client/src/physics; game code sees only stepPhysics(view) returning points"

requirements-completed: [PHY-01, PHY-02]

coverage:
  - id: D1
    description: "Props are rigid bodies; the scripted sink and topple path is deleted"
    requirement: PHY-01
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsHole.test.ts#boots with every body enabled and asleep"
        status: pass
    human_judgment: false
  - id: D2
    description: "A pebble over the opening falls in and scores exactly once; stepGame raises the HUD score"
    requirement: PHY-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#pebble over the opening falls in and scores exactly once"
        status: pass
      - kind: integration
        ref: "apps/client/src/__tests__/physicsHole.test.ts#stepGame raises the HUD score by the pebble points"
        status: pass
    human_judgment: false
  - id: D3
    description: "Engine in its own lazy chunk; entry chunk under 1.6 MB"
    verification:
      - kind: other
        ref: "pnpm build: index chunk 1,099,290 B, rapier chunk 4,332,640 B"
        status: pass
    human_judgment: false
  - id: D4
    description: "Bumped or clipped props rest, tip and tumble believably on a phone"
    requirement: PHY-01
    verification: []
    human_judgment: true
    rationale: "Believability of tumbling is a feel judgment that only a real phone can settle"

duration: 8min
completed: 2026-12-15
status: complete
---

# Phase 02 Plan 01: Rigid-body props that fall into the hole Summary

**All 260 props are now Rapier rigid bodies on a fixed ground; a prop whose centre is inside the opening swaps to pit collision groups, falls through and scores once via the existing applyEaten path, with the engine loaded lazily in its own 4.3 MB chunk.**

## Performance

- **Duration:** about 8 min
- **Tasks:** 2 of 2
- **Files changed:** 26 (801 insertions, 321 deletions)

## Accomplishments

- Shared pure rules with tests: collision-group packing, `nextPhase` (strict-inside enter, 0.2 hysteresis plus lowest point at or above -0.05 to leave, so nothing pops out of the ground), exact `lowestPointY` for box, cylinder and cone, `scoreDepth`, per-class `CLASS_MATERIAL`.
- Client physics folder: `rapierLoader` (the only value import of the engine), `world` (ground, four boundary walls, fixed 1/60 step with at most 3 substeps, create-step-sleep so all bodies start asleep), `propBodies` (bodies, phase updates, scoring, finite-checked pose sync).
- Renderer draws every instance from the pose buffer; geometry is now centred on its origin; the Title shows the city from seeded poses before the engine exists.
- Boot is on idle after the first render; `ensurePhysics` never rejects.
- Retired the scripted sink and topple code (`swallow.ts`, `swallowStep.ts`, `swallowSystem.ts`, `propTransforms.ts` and tests).

## Task Commits

1. Task 1 (tracer): `7b561bb` feat(02-01): rigid-body props that fall through the opening and score
2. Task 2: `b394f57` feat(02-01): per-class prop materials, boundary walls and sleep after boot

## Evidence and verification

- Package gate (T-02-01), run 2026-12-15: `npm view @dimforge/rapier3d-compat@0.21.0 repository.url` printed `git+https://github.com/dimforge/rapier.git`; `npm view ... scripts` printed nothing (no install hooks). Gate passed, install proceeded. pnpm reported only the pre-existing ignored build scripts (esbuild, msgpackr-extract), none from the new package.
- Tests: shared 88 (was 92; the two retired swallow test files are replaced by swallowRules 7 and physicsConfig 4 cases), client 38 (was 36; reset test case for the old swallow system removed, 3 physicsHole cases added). Total 126. Coverage in shared: 100% on all files.
- lint (0 problems), typecheck, test, test:coverage, build all pass; `pnpm install --frozen-lockfile` succeeds.
- Bundle: entry chunk 1,099,290 B (limit 1.6 MB), separate rapier chunk 4,332,640 B (over 3 MB).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Gone prop not redrawn when nothing else moved**
- **Found during:** Task 1 (pose buffer design)
- **Issue:** the renderer rewrites matrices only when `poseState.version` changes; a prop marked gone after the last synced frame would stay visible.
- **Fix:** `markGone` bumps `poseState.version`.
- **Files modified:** apps/client/src/game/propsRuntime.ts
- **Commit:** 7b561bb

**2. [Rule 1 - Bug] Final resting pose could be dropped**
- **Found during:** Task 1 (syncPoses)
- **Issue:** copying poses only for non-sleeping bodies skips the frame a body falls asleep, leaving the drawn pose slightly off the final one.
- **Fix:** an `awake` flag per uid lets a body that just fell asleep be written one last time.
- **Files modified:** apps/client/src/physics/propBodies.ts
- **Commit:** 7b561bb

**3. [Rule 3 - Blocking] Loader type**
- The plan's type-only default import is kept (`import type RAPIER`, `typeof RAPIER`); a namespace import typed the dynamic module differently and failed typecheck.

**4. [Rule 3 - Lint] Helper splits** to keep functions under 20 lines and 3 parameters (`bodyDesc`, `propCollider`, `holeView`, wall helpers). No behavior change.

The plan's task order placed `physicsConfig.test.ts` in Task 2; its constants for groups and ground were needed in Task 1, and the wall and material constants were added in Task 2 as specified.

### Auth gates

None.

## Autopilot decisions

No checkpoints in this plan. The package legitimacy checkpoint was replaced by the automated evidence gate per the plan; the decision is the owner's standing autopilot instruction.

## Known Stubs

None. `classAllowed` is always true until plan 02-02 (documented in the plan assumptions); tapping Play before the engine loads starts a round where nothing falls until 02-03; bodies are not reset between rounds until 02-06 (a swallowed prop's body stays disabled below ground after Play Again). These are planned follow-ups, not stubs.

## Threat Flags

None beyond the plan's threat model (T-02-01 to T-02-03 mitigated: evidence gate, dynamic import with bundle check, finite-only pose writes).

## Manual-only (real phone)

- Props bumped or clipped by the hole rest, tip and tumble believably (no scripted look).
- A pebble over the opening drops in and the score rises.
- Cones point up at rest.
- No visible judder of falling props on a 120 Hz screen (no pose interpolation yet; the accumulator steps at 60 Hz).
- Load time of the 4.3 MB engine chunk on a cellular connection (Title is shown before it loads).

## Self-Check: PASSED

All created files exist; commits 7b561bb and b394f57 are on the branch.
