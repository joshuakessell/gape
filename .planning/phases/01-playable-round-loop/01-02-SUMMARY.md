---
phase: 01-playable-round-loop
plan: 02
subsystem: game-loop
tags: [reset, hole-size, camera, input]
requires:
  - phase: 01-01
    provides: session.ts, gameLoop.ts, epoch counter
provides:
  - "holeState.growth.radius as the single hole size (shader, rim, swallow check)"
  - "resetHole / resetProps, called from the single resetGame list"
  - "stepSwallow returns scored points; growth applied in stepGame"
  - "Hole movement inside the gated stepGame (move, swallow, grow, tick, publish)"
  - "Camera snaps to the hole on every reset"
affects: [01-03, 01-04, 01-05, 01-09]
actuals:
  tasks: 2
  commits: 1
key-files:
  created: [apps/client/src/__tests__/reset.test.ts]
  modified:
    - apps/client/src/holeState.ts
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/game/swallowSystem.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/game/session.ts
    - apps/client/src/input/useHoleControls.ts
    - apps/client/src/scene/Hole.tsx
    - apps/client/src/scene/Ground.tsx
    - apps/client/src/scene/CameraRig.tsx
key-decisions:
  - "Same seeded prop layout every round (assumption A4); reset only returns motions to idle."
  - "No tweened visual radius: the drawn hole is always growth.radius."
requirements-completed: [FND-01, FND-02]
coverage:
  - id: D1
    description: "Play Again restores hole, props, score, stage and clock"
    requirement: FND-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/reset.test.ts#Play Again brings back a small centred hole, every prop and a fresh clock"
        status: pass
  - id: D2
    description: "Three cycles identical, same objects kept, double taps reset once"
    requirement: FND-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/reset.test.ts"
        status: pass
  - id: D3
    description: "One hole size; swallowed prop reported once"
    requirement: FND-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/reset.test.ts#stepSwallow reports a swallowed prop exactly once"
        status: pass
  - id: D4
    description: "Held keys move the hole only mid-round; camera snap on reset"
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/reset.test.ts#held keys move the hole only while a round is running"
        status: pass
      - kind: manual_procedural
        ref: "Camera snap and visual size match need a look on a real screen"
        status: unknown
---

# Plan 01-02 Summary: full reset and one hole size

Play Again and Back to Title now return the hole to the centre at its starting size, bring every prop back and reset score, stage and clock, with no drift over repeated rounds. The hole's size lives only in `holeState.growth.radius`. Movement runs inside the gated loop, so the hole stays put on the Title and Results screens, and the camera snaps back on reset.

## Verification

- Client tests: 7 passed (session 2, reset 5); written first and seen failing (4 of 5 red) before the change
- `pnpm lint`, `typecheck`, `test`, `test:coverage`, `build`: exit 0
- Headless Chromium: Play, hold D for 1.5 s, HUD showed score 12 with no page errors

## Deviations

- Both tasks' tests went into one red run and the code into one commit; behaviour matches each task's list.
