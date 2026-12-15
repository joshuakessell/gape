# Phase 1: Playable Round Loop - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

A player opens gape on a phone, taps Play on a title screen, steers the hole by touch through a timed round whose points benchmarks extend the clock, sees a results screen when the round ends, and plays again with no page reload. Also in scope: a clean full reset of game state, a single source of truth for hole size, and CI on pull requests. Requirements: FND-01..03, RND-01..05, UI-01..04, MOB-01, MOB-02.

Not in this phase: rigid-body physics and size-gated swallowing (Phase 2), the realistic city layout and real assets (Phases 3 and 5), rival holes (Phase 4).

</domain>

<decisions>
## Implementation Decisions

### Round timer and benchmarks
- **D-01:** Hitting a benchmark **adds time to the remaining clock** (carry-over), it does not reset it. Fast players bank time.
- **D-02:** Starting pace is **Relaxed**: 60s opening timer, first benchmark about 30 points, each subsequent benchmark 1.3× the previous. Extension amount is a tunable (start around +20s; planner may adjust so the Relaxed feel holds).
- **D-03:** All round numbers (opening timer, first benchmark, benchmark multiplier, extension amount) live in one config and the rules are pure functions in `@gape/shared` with unit tests (RND-05).

### Prop supply
- **D-04:** **Bigger fixed map, no respawns.** Enlarge the play area and raise prop counts (still primitive placeholders; the realistic city layout is Phase 3). A round therefore has a second end condition: when everything the player can eat is gone, the round ends and goes to results. — **Reversibility:** costly — prop counts and map size feed placement, performance budgets and the Phase 3 city layout.
- **D-05:** Map size and prop counts must stay within a phone performance budget; planner should size them against the existing instanced rendering, not maximise them.

### Touch steering
- **D-06:** **Floating stick**: touching anywhere spawns a stick under the thumb; the hole moves in the stick's direction while held, stops on release. It replaces tap-to-move as the primary phone control. Keyboard (WASD/arrows) can stay for desktop dev.

### Screen and orientation
- **D-07:** **Portrait first**, tuned for one-thumb play. Landscape must still work (MOB-02) but is not the tuning target. Respect safe areas/notches.

### Pause, results and menus
- **D-08:** Corner **pause button**, plus **auto-pause** when the page is hidden (app switch, lock screen). The timer is frozen while paused.
- **D-09:** Results screen shows final score, stage reached and time survived, with **Play Again** and **Back to Title**.
- **D-10:** Play Again and Back to Title both go through the full reset (FND-01): hole size, score, timer, benchmark and all props back to start, repeatable with no reload.

### Visual style
- **D-11:** **Bold and playful**: chunky rounded type, bright colours, bouncy transitions (casual .io-game feel). Applies to title, HUD, pause and results.

### Claude's Discretion
- Exact extension seconds, HUD layout details, stick dead-zone and max radius, transition timings, CI provider details (GitHub Actions expected since the repo is on GitHub).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project scope
- `.planning/PROJECT.md` — single-player phone demo scope, constraints, key decisions
- `.planning/REQUIREMENTS.md` — FND, RND, UI, MOB requirement text for this phase
- `.planning/ROADMAP.md` §Phase 1 — goal and success criteria

### Existing code and debt
- `.planning/codebase/ARCHITECTURE.md` — state domains (mutable singletons vs HUD store), shared-package boundary
- `.planning/codebase/CONVENTIONS.md` — ESLint structural limits, import styles, naming
- `.planning/codebase/CONCERNS.md` — no reset path for singletons, two sources of truth for hole radius, no CI
- `.planning/codebase/TESTING.md` — Vitest setup and coverage gate in `packages/shared`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/shared/src/growth.ts` (`initialGrowth`, `applyEaten`) and `tiers.ts` (`TIERS`): stage names and growth already exist; HUD can show stage from these.
- `packages/shared/src/movement.ts` (`stepHole`, `desiredDir`, `clampDt`): the stick should feed `desiredDir`/`stepHole` as a direction input.
- `packages/shared/src/layout.ts` (`mulberry32`, `placeProps`): seeded placement for the bigger map.
- `apps/client/src/game/store.ts`: external HUD store pattern to extend with timer/benchmark/round phase.

### Established Patterns
- Per-frame state is mutated in `useFrame` on module singletons; React state only for UI via `useSyncExternalStore`.
- Pure, renderer-free rules in `@gape/shared` with ≥80% coverage; ≤3 params, ≤200 lines/file.

### Integration Points
- `apps/client/src/holeState.ts` and `game/propsRuntime.ts` singletons need a reset entry point (FND-01).
- Hole radius currently lives in both `holeState.radius` and `growth.state`; unify (FND-02).
- `apps/client/src/input/useHoleControls.ts` is where touch stick input joins the movement step.
- `apps/client/src/App.tsx` / `Hud.tsx` host the new title, pause and results screens.

</code_context>

<specifics>
## Specific Ideas

- Feel reference: casual .io games (bold, bright, bouncy UI; floating thumb stick).
- Round end conditions: timer hits zero without reaching the benchmark, or the map is eaten clean.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 01-playable-round-loop*
