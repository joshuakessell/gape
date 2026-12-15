---
phase: 02-physical-swallowing-size-stages
plan: 07
subsystem: client-camera
tags: [r3f, orthographic-camera, zoom, hole-speed, ground]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: growth.radius as the single hole size (plan 02-01 and Phase 1)
provides:
  - viewUnitsForRadius and a radius-aware zoomForViewport (short side 18 x (radius / 1.5)^0.7)
  - CameraRig that applies the zoom every frame from growth.radius
  - speedForRadius (12 x (radius / 1.5)^0.7) used by the game loop
  - Ground plane 32 units wider than the play area (GROUND_MARGIN)
affects: [02-02 stage easing, phone verification pass]

actuals:
  tokens: 2100
  tasks: 2
  commits: 2

plan_head_before: f36be00c5318982f9ae000a5d953c35e0b076202
plan_head_after: a5641eabf5d3bacbb0e5d6ba5a376935432fc31a
commits: 2

tech-stack:
  added: []
  patterns:
    - "One exponent (0.7) shared by view size and hole speed, so crossing the screen takes the same time at every stage"
    - "Camera zoom is set imperatively in useFrame with a 1e-4 change threshold, not passed as a prop"

key-files:
  created: []
  modified:
    - apps/client/src/scene/cameraConfig.ts
    - apps/client/src/scene/CameraRig.tsx
    - apps/client/src/scene/Ground.tsx
    - apps/client/src/holeState.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/__tests__/cameraConfig.test.ts

key-decisions:
  - "Camera applies zoom in useFrame via a small applyZoom helper, which also covers rotation (short side change) without a layout effect"
  - "HOLE_SPEED stays exported as the start-size speed; gameLoop now calls speedForRadius instead"

requirements-completed: [GRW-03]

coverage:
  - id: D1
    description: "Short side of the view is 18 at radius 1.5 and about 43 at 5.2, never below 18; zoom takes the radius as an optional third argument"
    requirement: GRW-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cameraConfig.test.ts#viewUnitsForRadius"
        status: pass
    human_judgment: false
  - id: D2
    description: "Hole speed is 12 at the start size and scales with the same factor as the view at radii 2.0, 2.7, 3.8, 5.2"
    requirement: GRW-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cameraConfig.test.ts#speedForRadius"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/reset.test.ts (held-keys case, 0.375 per frame, unchanged)"
        status: pass
    human_judgment: false
  - id: D3
    description: "On a phone in portrait the view pulls back smoothly, the ground edge never shows at Abyss, the faster hole stays controllable"
    verification: []
    human_judgment: true
    rationale: "Smoothness, ground edge visibility and steering feel can only be judged on a real phone"

duration: 6min
completed: 2026-12-15
status: complete
---

# Phase 2 Plan 07: Camera and Hole Speed Follow Hole Size Summary

**The orthographic view and the hole's speed both scale with (radius / 1.5)^0.7 read from growth.radius every frame (18 to about 43 units, 12 to about 28.7 u/s), with the ground widened by 32 units so its edge stays off screen at Abyss.**

## Performance

- **Duration:** about 6 min
- **Tasks:** 2 of 2
- **Files modified:** 6

## Accomplishments

- `viewUnitsForRadius` and `zoomForViewport(width, height, radius)` in `cameraConfig.ts`; existing two-argument callers and tests unchanged.
- `CameraRig` no longer takes a `zoom` prop or a layout effect; `applyZoom` runs in `useFrame` and calls `updateProjectionMatrix` when the zoom moves more than 1e-4.
- `Ground` uses `GROUND_MARGIN = 32`.
- `speedForRadius` in `holeState.ts`, used by `stepGame`; start-size speed is exactly 12, so the reset held-keys case (0.375 per 1/32 s frame) is unchanged.

## Task Commits

1. Task 1 (tracer): view pulls back as the hole grows - `482fc51`
2. Task 2: hole speed follows the same curve - `a5641ea`

## Deviations from Plan

None - plan executed exactly as written. The Task 2 speed tests were written after the Task 1 commit (the speed block was held out of Task 1's commit so each commit is green on its own).

## Auto-approved Decisions

The tracer feedback gate (`gate` not `blocking-human`, autopilot run) was satisfied by re-running the verify chain end to end after Task 1 (build, cameraConfig test, typecheck, lint all passed), then expanding to Task 2.

## Manual-only (real phone)

- In portrait the view pulls back smoothly as the hole grows (once 02-02 eases the radius, it should ease with it).
- At Abyss zoom (about 43 units on the short side) the ground edge is not visible, in either orientation.
- The faster hole (up to about 28.7 u/s at Abyss) still feels controllable with the touch stick.

## Known Stubs

None.

## Threat Flags

None. T-02-15 (faster hole): MAX_DT 0.05 still caps one frame's travel; no new surface.

## Verification Results

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage`, `pnpm build` all pass.
- Tests: shared 88, client 48 (136 total).

## Self-Check: PASSED

- Commits 482fc51 and a5641ea are on the branch.
- All six modified files exist; acceptance greps (viewUnitsForRadius, speedForRadius, GROUND_MARGIN, growth.radius, updateProjectionMatrix present; `zoom={zoom}` absent) hold.
