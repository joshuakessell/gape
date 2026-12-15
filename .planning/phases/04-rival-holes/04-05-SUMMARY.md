---
phase: 04-rival-holes
plan: 05
subsystem: gameplay
tags: [rivals, ai, tuning, spawn, game-loop, vitest]

requires:
  - phase: 04-rival-holes
    provides: multi-hole physics and ring pool (04-02), rival brains and spawn picking (04-03), hole registry (04-04)
provides:
  - Rival tuning config read at round start with a DEV-only URL override (game/rivalTuning.ts)
  - Rival lifecycle and per-frame step: spawn, 5 Hz staggered decisions, steering, growth easing (game/rivalSystem.ts)
  - Chunk-grid prop sensing over the live pose buffer (game/rivalSense.ts)
  - Spawn, lookup, ring-start and reused physics-view helpers in the registry (game/holes.ts)
  - Per-hole scoring in the game loop; vitest setup keeping every other test rival-free
affects: [04-06, 04-07, 04-08, 04-09]

estimate:
  tokens: 100000
  raw_tokens: 100000
  tasks: 3
  confidence: low
plan_head_before: b4165ee5217c231efafbe4b2ab87838737d5d0c1
plan_head_after: 393dceb66192393c277bc105d425041c2fc94d97
actuals:
  tokens: 7200
  tasks: 3
  commits: 3
commits: 3

tech-stack:
  added: []
  patterns:
    - "Round tuning copied at startRivals, so config changes wait for the next round"
    - "AI clock is the sum of clamped dts, so pause freezes decisions and tests drive them"
    - "Reused HoleView pool and list; reused PropPick and stick input; no per-frame allocation beyond stepHole's own"
    - "Frame order: move player, stepRivals, ease player, holeViews, stepPhysics, applyPoints per hole id, benchmarks (player only)"

key-files:
  created:
    - apps/client/src/game/rivalTuning.ts
    - apps/client/src/game/rivalSense.ts
    - apps/client/src/game/rivalSystem.ts
    - apps/client/src/__tests__/vitestSetup.ts
    - apps/client/src/__tests__/rivalRoam.test.ts
    - apps/client/src/__tests__/rivalTuning.test.ts
    - apps/client/src/__tests__/rivalSense.test.ts
  modified:
    - apps/client/vite.config.ts
    - apps/client/src/game/holes.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/main.tsx

key-decisions:
  - "startRound runs resetGame, then startRivals, then beginRound; resetGame calls stopRivals first, so Title, Back to Title and reset-only paths never hold rivals"
  - "Brain rng is rivalRng(index + 1) per rival; the decision goal is copied into the brain (decide returns the reused PropPick position, which would alias)"
  - "Chase mode follows the victim's live position between decisions while it is alive"

patterns-established:
  - "Rival tests opt in with setRivalConfig({...DEFAULT_RIVAL_CONFIG, count: n}) and restore count 0 afterwards"

requirements-completed: [AI-01, AI-02, AI-04]

status: complete
duration: 25min
completed: 2026-12-15
---

# Phase 4 Plan 05: Rivals Play the Round Summary

**Rivals now spawn on spread road crossings at round start, decide at a staggered 5 Hz from chunk-grid sensing, steer with the player's own movement and growth, and score through their own rim rings from one shared prop pool.**

## Accomplishments
- Starting a round gives the configured number of rivals (default 3) at (28,28), (-28,28), (-28,-28) with rings placed there; Title and every reset-only path have none.
- Rivals roam inside the play bounds, eat props, and grow through the stage table with the same easing as the player; their points never reach the player's score, timer or benchmarks.
- One tuning config (count, aggression, speed) is read at round start; `?rivals=5&aggr=0.8&speed=1` works in DEV builds only and goes through the shared sanitiser.
- A vitest setup file sets the rival count to 0 for every client test file; all 338 client tests (and 279 shared) pass.

## Task Commits
1. Task 1 (tracer): rivals spawn, roam and eat in a real round - `5329fda`
2. Task 2: DEV-only URL override - `06405ee`
3. Task 3: rival prop sense tests - `393dceb`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Plan error] Medium-prop sense case uses a bin, not a crate**
- **Found during:** Task 3
- **Issue:** The plan's behaviour says a crate is ignored at tier 0 and picked at tier 1, but the crate is class `large` (rank 2) and Manhole only reaches rank 1.
- **Fix:** The test uses the most isolated bin (class `medium`): ignored at tier 0, picked at tier 1. The production rule is unchanged.
- **Files modified:** apps/client/src/__tests__/rivalSense.test.ts
- **Commit:** 393dceb

**2. [Rule 1 - Test assumption] Player score is bounded, not exactly 0, in the roam test**
- **Found during:** Task 1
- **Issue:** Over 30 s a rival's rim can shove a prop over the parked player's opening (physics, order dependent), so the player occasionally scores 1 point.
- **Fix:** The test asserts the player's score is under 5 while rivals ate hundreds of points, which still proves rival points never reach the player.
- **Files modified:** apps/client/src/__tests__/rivalRoam.test.ts
- **Commit:** 5329fda

---

**Total deviations:** 2 auto-fixed (both test-side), no production-code deviation.

## Observations for later plans
- Rivals grow very fast: in a 30 s roam with default tuning one rival reached 409 points (Abyss, radius 5.2) and the others 307 and 340. They out-eat the player by a wide margin. This is a balance question for the end-of-phase tuning pass (aggression/speed defaults, or a rival score discount), not a bug here.
- Rivals decide to flee and chase holes already (the brain handles it), but hole-vs-hole swallows are 04-06; until then rivals and the player pass through one another.

## Known Stubs
None.

## Threat Flags
None. The URL override is the planned T-04-12 surface and is DEV-gated and sanitised.

## Self-Check: PASSED
- Files exist: rivalTuning.ts, rivalSense.ts, rivalSystem.ts, vitestSetup.ts and the three test files.
- Commits 5329fda, 06405ee and 393dceb are on the branch.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` all exit 0.
