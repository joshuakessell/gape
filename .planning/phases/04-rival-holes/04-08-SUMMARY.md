---
phase: 04-rival-holes
plan: 08
subsystem: ui
tags: [hud, toast, live-region, results, place, vitest]
status: complete

requires:
  - phase: 04-rival-holes
    provides: swallow events, eventSeq, final place and rivalCount in the HUD snapshot (04-07); chip registry on-screen flags (04-06)
provides:
  - swallowToastText, ordinal, placeLine, statRows and cueKey with eventSeq (ui/format.ts)
  - EventToast, the swallow toast as the last HUD child, keyed on eventSeq (ui/Hud.tsx)
  - Results Place row via statRows
  - noteHoleEvents on-screen and 2 s no-replace filter, round time passed by stepGame
affects: [04-09]

estimate:
  tokens: 80000
  raw_tokens: 80000
  tasks: 3
  confidence: low
plan_head_before: bf8ab86da9e05d8d84a990cde63fdc197891e29f
plan_head_after: 2a8a2f2b4949c0d0af03a6a1c9f70a23e04ed895
actuals:
  tokens: 6500
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "Toast is a keyed React element with text nodes only; rim colours travel in a --rim custom property"
    - "Rival news filter lives in noteHoleEvents: a dropped event makes no event, no eventSeq step and no cue"

key-files:
  created:
    - apps/client/src/__tests__/hudEvent.test.tsx
  modified:
    - apps/client/src/ui/format.ts
    - apps/client/src/ui/Hud.tsx
    - apps/client/src/ui/Results.tsx
    - apps/client/src/styles.css
    - apps/client/src/game/holeEvents.ts
    - apps/client/src/game/holeSwallow.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/__tests__/format.test.ts
    - apps/client/src/__tests__/holeSwallow.test.ts

key-decisions:
  - "YOU_TOAST_HOLD (2.0 s of round time) is an exported constant in holeEvents.ts"
  - "A rival event is the first swallow in resolution order whose victim was on screen, not simply the first"

requirements-completed: [AI-03]

duration: 12min
completed: 2026-12-15
---

# Phase 4 Plan 08: Swallow toasts, live text and the Place row Summary

**Swallow toasts ("You swallowed Rusty!", "Gulp swallowed Chomp") with on-screen and no-replace filtering, matching live-region text, and a "2nd of 4" Place row on Results.**

## Accomplishments

- Task 1 (tracer): `swallowToastText`, the `'hole'` live-message branch (stage beats swallow beats goal) and `cueKey` including `eventSeq`; `EventToast` as the last HUD child, aria-hidden, keyed on `eventSeq`, with swatches in the rival's rim colour; CSS reusing the `stage-banner` and `stage-banner-fade` keyframes (still 9 keyframes), a short-landscape rule and a reduced-motion rule.
- Task 2: `noteHoleEvents(events, elapsed)` keeps a rival-versus-rival event only when `wasOnScreen(victim)` and the last 'you' event is 2.0 s or more old; `applyHoleSwallows(elapsed)` is fed `round.state.elapsed` by `stepGame`. Dropped events still apply the swallow but make no event, seq step or cue.
- Task 3: `ordinal`, `placeLine`, `statRows`; `Results` renders its stats from `statRows` with `--i` starting at 2. No Place row with zero rivals.

## Deviations from Plan

None - plan executed as written. The existing "rival event" test in `holeSwallow.test.ts` gained a `noteOnScreen(victim, true)` call because the new filter requires it, and `resetChipState()` was added to its `afterEach`.

## Known Stubs

None.

## Threat Flags

None. Toast and live text are React text nodes from fixed names; colours only in a CSS custom property (T-04-20); the filter and cue priority are covered by tests (T-04-21).

## Manual checks outstanding (backstop truths)

- Toast position in portrait with the stage banner showing, and in short landscape, on a real phone.
- Results card with the extra Place row at 360 x 640 portrait, and short landscape two-column layout.

## Self-Check: PASSED

- Files exist: hudEvent.test.tsx and the SUMMARY.
- Commits 409382f, 956885c, 2a8a2f2 are ancestors of HEAD.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (shared 279, client 406) pass.
