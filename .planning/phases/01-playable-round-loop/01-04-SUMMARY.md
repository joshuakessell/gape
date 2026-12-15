---
phase: 01-playable-round-loop
plan: 04
subsystem: input
tags: [touch, stick, camera]
requires:
  - phase: 01-02
    provides: readMoveInput and gated stepGame
provides:
  - "Pure stick math in @gape/shared (stick.ts): dead zone, max radius, pitch-compensated screen-to-ground mapping"
  - "MoveInput.stickDir that wins over keys and seek target at full speed"
  - "Client stick singleton (input/stickState.ts) read by readMoveInput; cleared on blur/hidden tab"
  - "Single camera offset in scene/cameraConfig.ts"
affects: [01-06, 01-09]
actuals:
  tasks: 2
  commits: 1
key-files:
  created:
    - packages/shared/src/stick.ts
    - packages/shared/src/__tests__/stick.test.ts
    - apps/client/src/scene/cameraConfig.ts
    - apps/client/src/input/stickState.ts
    - apps/client/src/__tests__/stickState.test.ts
  modified:
    - packages/shared/src/movement.ts
    - packages/shared/src/__tests__/movement.test.ts
    - packages/shared/src/index.ts
    - apps/client/src/input/useHoleControls.ts
    - apps/client/src/scene/CameraRig.tsx
key-decisions:
  - "Digital stick, full speed outside the 8 px dead zone (assumption A2, not yet confirmed by Joshua)."
requirements-completed: [MOB-01]
coverage:
  - id: D1
    description: "Stick math and stick-wins movement"
    requirement: MOB-01
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/stick.test.ts, movement.test.ts"
        status: pass
  - id: D2
    description: "Drag moves the hole through stepGame"
    requirement: MOB-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/stickState.test.ts"
        status: pass
---

# Plan 01-04 Summary: touch-stick math and wiring

A thumb drag now maps to the ground direction that matches the screen, wins over the keyboard at full speed, and moves the hole through the same gated step. The touch layer that feeds it real pointer events is plan 01-09.

## Verification

- Shared: 89 tests pass, coverage gate holds; stick and movement cases seen failing first
- Client: 17 tests pass; stickState test seen failing first
- `pnpm lint`, `typecheck`, `test:coverage`, `build`: exit 0

## Deviations

- `clampStick` scales the normalized delta (not `delta * max / len`) so the knob caps at exactly 56 px; the first version gave 56.00000000000001 and failed its test.
