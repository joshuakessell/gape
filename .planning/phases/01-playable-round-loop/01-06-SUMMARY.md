---
phase: 01-playable-round-loop
plan: 06
subsystem: ui
tags: [hud, css, viewport, camera]
requires:
  - phase: 01-03
    provides: benchmark HUD fields
  - phase: 01-05
    provides: pause button, PauseMenu
  - phase: 01-09
    provides: touch layer z-order and hint
provides:
  - "Styled in-round HUD (ui/Hud.tsx): stage chip, timer pill, +Ns pop, pause button, benchmark bar"
  - "ui/format.ts formatting helpers with tests"
  - "Design tokens in styles.css; reduced-motion handling; screen-reader live region"
  - "Edge-to-edge viewport with safe-area margins; no scroll or zoom"
  - "zoomForViewport: 18 world units on the short side in both orientations"
affects: [01-07]
actuals:
  tasks: 2
  commits: 1
key-files:
  created:
    - apps/client/src/ui/Hud.tsx
    - apps/client/src/ui/format.ts
    - apps/client/src/__tests__/format.test.ts
    - apps/client/src/__tests__/cameraConfig.test.ts
  modified:
    - apps/client/src/ui/ScreenRoot.tsx
    - apps/client/src/styles.css
    - apps/client/src/scene/cameraConfig.ts
    - apps/client/src/scene/CameraRig.tsx
    - apps/client/index.html
requirements-completed: [UI-04, MOB-02]
coverage:
  - id: D1
    description: "Formatting rules: clock, stage names, aria labels, low time, live message"
    requirement: UI-04
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/format.test.ts"
        status: pass
  - id: D2
    description: "Zoom keeps the short side at 18 units"
    requirement: MOB-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cameraConfig.test.ts"
        status: pass
  - id: D3
    description: "HUD layout at 360px"
    requirement: UI-04
    verification:
      - kind: automated_ui
        ref: "Playwright 360x740 screenshot: chip, timer, pause button and bar fit on one row without overlap"
        status: pass
      - kind: manual_procedural
        ref: "Notched phone: safe areas, rotation, no scroll/zoom"
        status: unknown
---

# Plan 01-06 Summary: HUD and phone fit

The round now has a chunky top HUD: stage chip, centred timer (turns red and pulses at 10 s), pause button and a yellow benchmark bar with `score / goal`. Extensions pop the timer and float `+20s`. The page is edge to edge with safe-area margins and can't scroll or zoom, and the camera keeps the same apparent hole size when the phone rotates.

## Verification

- Client 28 tests pass (format and camera tests seen failing first)
- `pnpm lint` (no warnings), `typecheck`, `test:coverage`, `build`: exit 0
- No external URLs in index.html or CSS; no network calls in client source
- 360 px screenshot checked by eye

## Deviations

- CameraRig's frame callback moved into a `followHole` helper to clear a function-length lint warning; behaviour unchanged.
- The DEV-only Stats overlay sits over the stage chip in dev builds; production builds don't render it.
