---
phase: 04-rival-holes
plan: 07
subsystem: game-loop
tags: [rivals, swallow, hole-vs-hole, haptics, results, vitest]

requires:
  - phase: 04-rival-holes
    provides: shared resolveHoleSwallows, swallowGain and placeOf (04-01..03); registry and rings (04-04); rival lifecycle (04-05)
provides:
  - applyHoleSwallows in the frame loop between per-hole scoring and benchmarks (game/holeSwallow.ts)
  - Per-round swallow state for the HUD: swallowed-by name, stable event, event count, final place, rival count (game/holeEvents.ts)
  - transferPitProps handing a swallowed hole's pit props to its swallower
  - Round end reason 'swallowed' with the Results heading "Swallowed by {Name}!" and live line
  - Cue 'hole' with priority stage, then swallow, then goal; haptics 40 ms and 80 ms
affects: [04-08, 04-09]

estimate:
  tokens: 90000
  raw_tokens: 90000
  tasks: 3
  confidence: low
plan_head_before: 7705f6591ba149be89944073ad41c4a870031420
plan_head_after: 7ec186c8c4ccdebe8debffd37bbbc5e707ae4230
actuals:
  tokens: 5700
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "Swallow step in stepGame returns whether it made a HUD event; the caller maps that to a cue, keeping session free of hole logic"
    - "HUD event objects are created once per swallow frame and kept in module state, so snapshot field comparison does not churn"

key-files:
  created:
    - apps/client/src/game/holeSwallow.ts
    - apps/client/src/game/holeEvents.ts
    - apps/client/src/__tests__/holeSwallow.test.ts
  modified:
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/store.ts
    - apps/client/src/game/haptics.ts
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/ui/format.ts
    - apps/client/src/__tests__/format.test.ts

key-decisions:
  - "A lone player (no rivals) skips resolution entirely, so single-hole rounds pay no per-frame allocation for the sort, map and set inside resolveHoleSwallows"
  - "A frame where the player both ate a rival and was eaten buzzes only the 80 ms (eaten wins), one vibration per frame"
  - "swallowedBy() and the other getters are arrow-function consts in holeEvents.ts, one line each"

patterns-established:
  - "One helper per effect in the kill handler (gain, alive flag, ring off, pit handover, roster bump) to stay inside the lint gates"

requirements-completed: [AI-03]

status: complete
duration: 25min
completed: 2026-12-15
---

# Phase 4 Plan 07: Holes Swallow Holes Summary

**Every frame, after props are scored and before benchmarks, a hole fully inside a strictly larger one is swallowed: the swallower is paid half the victim's score plus 10, the victim's ring goes off and its pit props change owner; when the player is eaten the round ends as 'swallowed' and Results reads "Swallowed by {Name}!".**

## Performance

- **Duration:** about 25 min
- **Tasks:** 3 of 3
- **Files:** 3 created, 7 modified

## Accomplishments

- `applyHoleSwallows()` runs `resolveHoleSwallows` over `allHoles()` and applies each event: `applyEaten` on the killer (so a gain can raise the stage or cross a benchmark through the existing paths), `alive = false` on the victim (growth stays frozen for ranking), `disableHoleRing`, `transferPitProps`, `bumpRoster`.
- Player swallowed: `endBySwallow(name)` records the rival's name and ends the running round with `'swallowed'` on that frame; Results opens at once with the new heading (swallowed first, then Nothing swallowed!, City cleared!, Time's up!) and the live line "Swallowed by Rusty! Round over". The player's ring is switched off, which also removes its cut-out from the ground list.
- One stable `HoleEvent` per swallow frame ('you' with every rival the player ate, else 'rival' for the first rival-versus-rival swallow), counted by `eventSeq`; a frame where only the player was eaten makes none.
- Cue priority on one frame: stage-up over swallow over goal, by call order in `stepGame` (`applyBenchmarks`, then `noteHoleCue`, then `noteStageUp`).
- Final place is frozen once by `notePlaceIfEnded` the first time the round is ended with rivals in it (ties share the better place, swallowed rivals count at their frozen score); `rivalCount` is recorded at round start. Play Again and Back to Title clear all of it through `resetHoleEvents` in `resetGame`.
- Haptics: 40 ms once per frame the player ate at least one rival, 80 ms when the player was eaten, nothing for rival versus rival.

## Task Commits

1. **Task 1 (tracer): a bigger rival swallows the player, Results names it** - `2a2a5d4` (feat)
2. **Task 2: the player eats rivals, rivals eat each other, pit handover** - `32a23d7` (feat)
3. **Task 3: events, cue priority, final place** - `7ec186c` (feat)

## Deviations from Plan

### Judgement calls

**1. [Interpretation] Early return when there are no rivals**
- `applyHoleSwallows` returns `false` without resolving when the rival list is empty. The shared function would find nothing anyway; this keeps the rival-free path allocation-free (T-04-19 spirit, phone budget).

**2. [Rule 3 - Lint] `publishHud` split**
- Adding the five new publish fields pushed `publishHud` over the 20-line function gate (a lint warning counted as a problem by the plan's fail condition). The hole fields moved into a small `holeFields()` helper in session.ts. No behavior change.

**3. [Interpretation] Tests that need a big player announce the stage-up first**
- A player set to stage 3 by assignment triggers `noteStageUp` (its own 40 ms buzz and a 'stage' cue) on the first frame. Cue and haptic tests step one frame with the rivals far away before the frame under test, so each assertion sees only its own frame.

Otherwise the plan was executed as written. The Results heading wrapping on a phone (backstop truth) was not changed: the heading is a normal block `h2` with no `nowrap`, so it wraps; it still needs the phone pass.

## Known Stubs

None. The `HudSnapshot` fields `holeEvent`, `place` and `rivalCount`, and the `'hole'` cue, are published but not yet shown anywhere: the toast, the live text for a swallow, the ordinal and the Place row are 04-08 by plan (the `liveMessage` for a 'hole' cue returns '' until then).

## Threat Flags

None. T-04-17 (resolution is the pure shared function; `endBySwallow` acts only on a running round; tests cover the swallowed frame, a benchmark crossed by a gain and Play Again), T-04-18 (`transferPitProps` moves only the victim's props; a test proves the handed-over pebble scores for the swallower and others are untouched) and T-04-19 (constants 40 and 80, at most one buzz per frame, nothing for rival versus rival; stubbed-vibrate tests count calls) are mitigated.

## Backstop checks still open (end-of-phase phone pass)

- "Swallowed by Gobbler!" (the longest heading) wraps to two lines on a 360px phone instead of being cut off.
- Get swallowed by a grown rival on a real phone: Results heading, the 80 ms buzz; eat a smaller rival and feel the 40 ms buzz.
- Not run in a browser here: everything was verified by type, lint and node tests (rapier in node).

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (shared 279, client 387 tests) and `pnpm build` all exit 0.
- `holeSwallow.test.ts` has 24 tests covering every behavior case in the plan.
