---
phase: 01-playable-round-loop
plan: 01
subsystem: game-loop
tags: [react, r3f, vitest, round-timer]
requires: []
provides:
  - Pure round rules in @gape/shared (round.ts)
  - session.ts as the single writer of round transitions and the reset list
  - One gated simulation step (stepGame) at useFrame priority -1
  - Widened HUD store with full-field change detection
  - DOM Title / HUD / Results overlays (ui/ScreenRoot.tsx)
  - Client Vitest harness with an end-to-end session test
affects: [01-02, 01-03, 01-05, 01-06, 01-07, 01-09]
actuals:
  tasks: 2
  commits: 2
tech-stack:
  added: [vitest (client devDependency, already resolved in lockfile)]
  patterns: [screen derived from round status, holder objects for mutable state, epoch counter on reset]
key-files:
  created:
    - packages/shared/src/round.ts
    - packages/shared/src/__tests__/round.test.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/ui/ScreenRoot.tsx
    - apps/client/src/__tests__/session.test.ts
  modified:
    - packages/shared/src/index.ts
    - apps/client/src/game/store.ts
    - apps/client/src/scene/Props.tsx
    - apps/client/src/scene/Scene.tsx
    - apps/client/src/App.tsx
    - apps/client/src/styles.css
    - apps/client/package.json
    - pnpm-lock.yaml
  deleted:
    - apps/client/src/Hud.tsx
key-decisions:
  - "Hole movement still runs in useHoleControls' own frame hook, so the hole can be steered on the Title screen; plan 01-02 moves it into stepGame."
requirements-completed: [RND-01, RND-04, UI-01, UI-03]
coverage:
  - id: D1
    description: "Round clock rules: begin, tick, timeout at zero, HUD and survived seconds"
    requirement: RND-04
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/round.test.ts"
        status: pass
  - id: D2
    description: "Title, Play, 1:00 countdown, Results, Play Again with no reload"
    requirement: RND-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/session.test.ts#runs Title, Play, countdown, Results and Play Again"
        status: pass
  - id: D3
    description: "Back to Title from Results; double taps run one transition"
    requirement: UI-03
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/session.test.ts#goes Back to Title from Results and ignores double taps"
        status: pass
  - id: D4
    description: "Title screen renders with Play; Play starts the HUD countdown in a real browser"
    requirement: UI-01
    verification:
      - kind: automated_ui
        ref: "headless Chromium at 390x844: Title shown, Play clicked, HUD read 0:58 after 2.5 s, no page errors"
        status: pass
---

# Plan 01-01 Summary: Walking skeleton round loop

Title, Play, a 1:00 countdown, Results, Play Again and Back to Title now work end to end with no reload. Round numbers live in `DEFAULT_ROUND_CONFIG` (60 s, first goal 30, x1.3, +20 s); benchmarks are declared but not used until plan 01-03.

## Verification

- `pnpm --filter @gape/shared test round`: 13 passed
- `pnpm --filter @gape/client exec vitest run src/__tests__/session.test.ts`: 2 passed
- `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage`, `pnpm install --frozen-lockfile`: exit 0
- `pnpm exec eslint . --ignore-pattern '.claude/**'`: exit 0, no warnings

## Deviations

- The Title and Results overlays split into small `TitleScreen`, `RoundHud` and `ResultsScreen` components inside `ScreenRoot.tsx` to stay within the lint length gates. No behaviour change.
- The task 2 test was written first and failed on `toTitle is not a function` before the session change.

## Known gaps (by design, later plans)

- Hole still moves on the Title and Results screens (01-02).
- No pause, benchmarks, styling pass or touch stick yet (01-03, 01-05, 01-06/07, 01-09).
