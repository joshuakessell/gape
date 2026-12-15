---
phase: 01-playable-round-loop
plan: 09
subsystem: input
tags: [touch, stick, mobile]
requires:
  - phase: 01-04
    provides: setStickFromDrag, clearStick
provides:
  - "TouchLayer: full-screen floating stick, first finger only, released on any interruption"
  - "First-touch steering hint"
  - "Tap-to-move removed from the client"
  - "README explains phone and desktop controls"
affects: [01-06, 01-07]
actuals:
  tasks: 2
  commits: 1
key-files:
  created:
    - apps/client/src/input/TouchLayer.tsx
    - apps/client/src/input/touchLayer.css
  modified:
    - apps/client/src/App.tsx
    - apps/client/src/input/useHoleControls.ts
    - apps/client/src/scene/Ground.tsx
    - apps/client/src/scene/Scene.tsx
    - README.md
requirements-completed: [MOB-01]
coverage:
  - id: D1
    description: "Floating stick appears under the thumb, knob follows, ring fades on release, hint hides on first touch"
    requirement: MOB-01
    verification:
      - kind: automated_ui
        ref: "Playwright Pixel 7 emulation with CDP touch events: ring opacity 1 on drag, knob translate(0px, -50px), hint gone, ring opacity 0 after release, no page errors"
        status: pass
      - kind: manual_procedural
        ref: "Real phone: four directions, second finger ignored, rotate and app switch mid-drag stop the hole"
        status: unknown
---

# Plan 01-09 Summary: touch stick on screen

During a round, touching anywhere spawns a floating stick under the thumb and dragging steers the hole the same way on screen. Lifting the thumb, a cancelled pointer, resize, rotation, a hidden tab or any screen change releases it. Tap-to-move is gone; WASD and arrow keys still steer on desktop.

## Verification

- Client 21 tests pass; `pnpm lint`, `typecheck`, `test:coverage`, `build`: exit 0
- Emulated phone run (Playwright, Pixel 7, CDP touch): ring, knob, hint and release all behaved as specified

## Deviations

- Handlers and the interruption effect sit in two small hooks inside TouchLayer.tsx to stay within lint gates; behaviour as planned.
- The plan's task 1 human check (real touch on a real phone) is still open.
