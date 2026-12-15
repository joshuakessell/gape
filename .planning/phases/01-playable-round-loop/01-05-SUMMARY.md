---
phase: 01-playable-round-loop
plan: 05
subsystem: game-loop
tags: [pause, visibility, ui]
requires:
  - phase: 01-03
    provides: session.ts transitions, HUD fields
provides:
  - "pauseRound / resumeRound in @gape/shared"
  - "pauseGame, resumeGame, togglePause, subscribeSessionEvents in session.ts"
  - "Auto-pause on hidden tab / pagehide; Escape and P toggle; never auto-resumes"
  - "Pause button in the HUD and PauseMenu with Resume and two-tap Quit to Title"
affects: [01-06, 01-07]
actuals:
  tasks: 2
  commits: 1
key-files:
  created:
    - apps/client/src/ui/PauseMenu.tsx
    - apps/client/src/__tests__/pause.test.ts
  modified:
    - packages/shared/src/round.ts
    - packages/shared/src/__tests__/round.test.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/store.ts
    - apps/client/src/ui/ScreenRoot.tsx
key-decisions:
  - "Pause screen holds only Resume and Quit to Title (assumption A3, not yet confirmed by Joshua)."
requirements-completed: [UI-02]
coverage:
  - id: D1
    description: "Pause/resume transitions and no-drift freeze"
    requirement: UI-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/round.test.ts#pause and resume"
        status: pass
      - kind: integration
        ref: "apps/client/src/__tests__/pause.test.ts"
        status: pass
  - id: D2
    description: "Pause button, Pause card, two-tap quit, Escape toggle in a real browser"
    requirement: UI-02
    verification:
      - kind: automated_ui
        ref: "headless Chromium: Pause froze HUD for 1.5 s, Resume focused, Quit armed then quit to Title, Escape paused"
        status: pass
      - kind: manual_procedural
        ref: "App switch on a real phone shows Welcome back! and does not resume"
        status: unknown
---

# Plan 01-05 Summary: pause

A pause button in the HUD, Escape/P on desktop, or hiding the page freezes the round to the bit while the scene stays drawn. Resume continues from the same value; Quit to Title needs two taps within 3 s and runs the same full reset as Back to Title. The round never resumes by itself.

## Verification

- Shared round tests 24 pass (pause cases seen failing first)
- Client 21 tests pass (pause.test.ts seen failing first)
- `pnpm lint`, `typecheck`, `test:coverage`, `build`: exit 0
- Headless Chromium walk-through of the pause flow, no page errors

## Deviations

- The two-tap Quit lives in a small `QuitButton` component inside PauseMenu.tsx; same behaviour as planned.
