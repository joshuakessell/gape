---
phase: 02-physical-swallowing-size-stages
plan: 03
subsystem: ui
tags: [physics-boot, lazy-load, title, react, rapier]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: lazy engine loader and ensurePhysics (02-01), resetPhysics in resetGame (02-06)
provides:
  - Engine status (idle, loading, ready, error) and a pending Play in the HUD store
  - playWhenReady: Play starts at once when the engine is ready, otherwise waits and starts by itself
  - Retry-safe createRapierLoader factory behind loadRapier
  - Title Play button that reads Loading... (aria-busy) and a failed-load status line
  - Guard test that only physics/rapierLoader.ts imports the engine package as a value
affects: [02-04 settle and separation, 02-05 stage-up feedback, Phase 5 load budget (MOB-03)]

actuals:
  tokens: 3760
  tasks: 2
  commits: 2

plan_head_before: f451056f1495a5f8b7a48a7ad1c034b1b70bfdbf
plan_head_after: 2ef83ba89dbe0f990d38880222750bf9d06fbda2
commits: 2

tech-stack:
  added: []
  patterns:
    - "Engine boot state lives in session.ts (notePhysics) beside the round state and is published through the same HUD snapshot; resetGame never touches it"
    - "One module-level in-flight promise in physicsBoot.ts shares a load between concurrent callers and is cleared when it settles, so a failure is retryable"
    - "A pending Play is a HUD flag, not a timer: the load completion reads it and calls startRound"

key-files:
  created:
    - apps/client/src/__tests__/physicsBoot.test.ts
    - apps/client/src/__tests__/physicsLoader.test.ts
    - apps/client/src/__tests__/physicsBootError.test.ts
  modified:
    - apps/client/src/game/store.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/physicsBoot.ts
    - apps/client/src/physics/rapierLoader.ts
    - apps/client/src/ui/Title.tsx
    - apps/client/src/ui/ScreenRoot.tsx

key-decisions:
  - "Play stays focusable (not disabled) while Loading... shows; a second tap joins the in-flight load and starts no second round (UI-SPEC A5)"
  - "No spinner or progress bar: the label is the loading indicator (UI-SPEC A4); no load timeout in Phase 2 (Phase 5 owns MOB-03)"
  - "The failed-load line reuses .tagline with role=status and no alert colour (UI-SPEC A3)"
  - "The conditional short-landscape .title-logo remedy is not applied; it stays reserved for the real-phone check"

requirements-completed: [PHY-01]

coverage:
  - id: D1
    description: "Tapping Play before the engine is ready shows Loading... with aria-busy true and the round starts by itself when ready, with no second tap"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsBoot.test.ts#starts idle, then a Play before the engine is ready loads it and starts the round by itself"
        status: pass
    human_judgment: false
  - id: D2
    description: "A second tap while loading starts no second load or round; Play with the engine ready starts on the same call"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsBoot.test.ts#starts idle, then a Play before the engine is ready loads it and starts the round by itself"
        status: pass
      - kind: integration
        ref: "apps/client/src/__tests__/physicsBoot.test.ts#starts the round on the same call when the engine is already ready"
        status: pass
    human_judgment: false
  - id: D3
    description: "Engine status survives Back to Title and a reset"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsBoot.test.ts#keeps the engine status across Back to Title and a reset"
        status: pass
    human_judgment: false
  - id: D4
    description: "A failed load returns the button to Play with the retry line, and the next tap retries and starts the round"
    requirement: PHY-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsBootError.test.ts#shows the error state, then the next Play retries and starts the round"
        status: pass
    human_judgment: false
  - id: D5
    description: "Loader retries after a failed import, initialises once, then serves the cache; only the loader imports the engine as a value"
    requirement: PHY-01
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/physicsLoader.test.ts#createRapierLoader"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/physicsLoader.test.ts#engine import guard"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone on mobile data the cold-load wait after tapping Play is short and Loading... is visible while it lasts"
    requirement: PHY-01
    verification: []
    human_judgment: true
    rationale: "Real network timing and perceived wait on a phone cannot be measured in node tests"

duration: 12min
completed: 2026-12-15
status: complete
---

# Phase 02 Plan 03: Play waits for the physics engine Summary

**Play now waits for the lazily loaded Rapier engine only when it is not ready: the button reads Loading... (aria-busy) and the round starts by itself on ready, while a failed load shows "Couldn't load the city. Tap Play to try again." and the next tap retries through a cleared loader cache.**

## Performance

- **Duration:** about 12 min
- **Tasks:** 2 of 2
- **Files changed:** 9 (3 new)

## Accomplishments

- `store.ts`: `PhysicsStatus` type; `HudSnapshot` gains `physics` and `playPending` (defaults `'idle'`, `false`).
- `session.ts`: `notePhysics(status, pending)` and `isPlayPending()`; both values are published with the rest of the HUD and `resetGame` leaves them alone, so the Title after a round shows `Play`, never `Loading...`. File is 169 lines.
- `physicsBoot.ts`: `ensurePhysics` shares one in-flight promise between callers, reports `loading`, `ready` or `error`, starts the round on ready when a Play is pending, and still never rejects. `playWhenReady` starts at once when ready, otherwise sets pending and awaits the shared load.
- `rapierLoader.ts`: `createRapierLoader(importer)` caches one init and drops a failed attempt; `loadRapier()` keeps its signature.
- `Title.tsx`: split into a `PlayButton` (focus on open, `aria-busy`, label `Loading...` or `Play`, never `disabled`) and the Title; the status line is `<p class="tagline" role="status">`, shown only on `error` with no Play pending. `ScreenRoot` passes `hud` to `Title`.
- Entry chunk stays at 1,103 kB (limit 1,600 kB); the engine remains its own 4,335 kB chunk.

## Task Commits

1. Task 1 (tracer): `3a54da4` feat(02-03): Play waits for the physics engine and starts the round by itself
2. Task 2: `2ef83ba` feat(02-03): a failed engine load shows a retry line and the next Play retries

Tracer gate: `<verify>` is automated-only; the pre-engine-ready tap case passed end to end before Task 2 started (autopilot: tracer verified, expanded).

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage`, `pnpm build`: all pass.
- Tests: shared 102, client 65 (was 57), total 167 (was 159).
- Mutation check: adding a value `import RAPIER from '@dimforge/rapier3d-compat'` to `physicsBoot.ts` makes the guard test fail; reverted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Lint] Title exceeded the 20-line function limit**
- **Found during:** Task 1 verify (`pnpm lint` warning)
- **Issue:** Adding aria-busy, the label and the new onClick pushed `Title` to 25 lines.
- **Fix:** Moved the button and its focus effect into a small `PlayButton` component in `Title.tsx`; behaviour unchanged.
- **Files modified:** apps/client/src/ui/Title.tsx
- **Commit:** 3a54da4

**2. [Plan test adjusted] "ensurePhysics returns the same in-flight promise"**
- The plan's behaviour list implies observing the shared promise; once the engine is ready `ensurePhysics` correctly returns a fresh resolved promise, so identity cannot be asserted after load. The shared load is instead proven through behaviour: two `playWhenReady()` calls before ready give one round (`getEpoch` rises by one).

None of the above changed scope. The `ensurePhysics` in-flight promise is cleared with `.finally`, so a failed load is retryable.

## Auto-approved Decisions (autopilot)

No checkpoints in this plan. Decisions taken from the approved UI-SPEC: label-only loading indicator, Play focusable while loading, error line uses `.tagline` with `role="status"` and no alert colour.

## Known Stubs

None.

## Threat Flags

None. T-02-07 (retry after failed load) is covered by `physicsBootError.test.ts`; T-02-08 (engine imports) by the guard in `physicsLoader.test.ts` and the entry-chunk size.

## Manual-only (real phone)

- On a cold load over mobile data, tapping Play at once shows `Loading...` and the round starts by itself; the wait feels short.
- With the network cut after the Title renders, the retry line appears and a later tap with the network back starts the round.
- A screen reader announces the retry line (`role="status"`) and `aria-busy` on Play while loading.
- Short landscape (about 360 px high): check whether the Title with the failed-load line overflows by about 18 px. If it does, apply the pre-decided remedy (`@media (max-height: 480px) { .title-logo { display: none; } }` in `styles.css`). Not applied here.

## Self-Check: PASSED

- Created files exist: physicsBoot.test.ts, physicsLoader.test.ts, physicsBootError.test.ts.
- Commits 3a54da4 and 2ef83ba are ancestors of HEAD.
