# Phase 1: Playable Round Loop - Research

**Researched:** 2026-12-06
**Domain:** Mobile-web game loop on an existing React Three Fiber + `@gape/shared` codebase (round rules, state reset, touch input, DOM overlay UI, GitHub Actions CI)
**Confidence:** HIGH on the codebase, the lint/CI findings and the architecture; MEDIUM on mobile-browser behaviours and GitHub Action version tags; LOW on pacing and performance numbers (nothing has been measured on a phone)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Round timer and benchmarks**
- **D-01:** Hitting a benchmark **adds time to the remaining clock** (carry-over), it does not reset it. Fast players bank time.
- **D-02:** Starting pace is **Relaxed**: 60s opening timer, first benchmark about 30 points, each subsequent benchmark 1.3× the previous. Extension amount is a tunable (start around +20s; planner may adjust so the Relaxed feel holds).
- **D-03:** All round numbers (opening timer, first benchmark, benchmark multiplier, extension amount) live in one config and the rules are pure functions in `@gape/shared` with unit tests (RND-05).

**Prop supply**
- **D-04:** **Bigger fixed map, no respawns.** Enlarge the play area and raise prop counts (still primitive placeholders; the realistic city layout is Phase 3). A round therefore has a second end condition: when everything the player can eat is gone, the round ends and goes to results. — **Reversibility:** costly — prop counts and map size feed placement, performance budgets and the Phase 3 city layout.
- **D-05:** Map size and prop counts must stay within a phone performance budget; planner should size them against the existing instanced rendering, not maximise them.

**Touch steering**
- **D-06:** **Floating stick**: touching anywhere spawns a stick under the thumb; the hole moves in the stick's direction while held, stops on release. It replaces tap-to-move as the primary phone control. Keyboard (WASD/arrows) can stay for desktop dev.

**Screen and orientation**
- **D-07:** **Portrait first**, tuned for one-thumb play. Landscape must still work (MOB-02) but is not the tuning target. Respect safe areas/notches.

**Pause, results and menus**
- **D-08:** Corner **pause button**, plus **auto-pause** when the page is hidden (app switch, lock screen). The timer is frozen while paused.
- **D-09:** Results screen shows final score, stage reached and time survived, with **Play Again** and **Back to Title**.
- **D-10:** Play Again and Back to Title both go through the full reset (FND-01): hole size, score, timer, benchmark and all props back to start, repeatable with no reload.

**Visual style**
- **D-11:** **Bold and playful**: chunky rounded type, bright colours, bouncy transitions (casual .io-game feel). Applies to title, HUD, pause and results.

### Claude's Discretion
- Exact extension seconds, HUD layout details, stick dead-zone and max radius, transition timings, CI provider details (GitHub Actions expected since the repo is on GitHub).

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FND-01 | Game state (hole, props, score, timers) can be fully reset without reloading | One `game/session.ts` module owns `resetGame()`; every module singleton gets a `reset*` function (see Pattern 2). Camera snap and HUD re-publish are the two easy-to-miss parts. |
| FND-02 | Hole size has a single source of truth shared by rendering, swallowing, scoring | Delete `holeState.radius`; move `GrowthState` into `holeState.growth` so `holeState.growth.radius` is the only radius (Pattern 3). Divergence becomes a compile error. |
| FND-03 | CI runs lint, typecheck, unit tests and build on every PR | `.github/workflows/ci.yml` plus adding `.claude/**` to the ESLint `ignores` (lint fails today on 7242 problems, all under `.claude/`). |
| RND-01 | Visible countdown timer | `RoundState.timeLeft` in `@gape/shared`; HUD store publishes whole seconds only. |
| RND-02 | Current points benchmark visible | `benchmarkAt(index, config)` closed form; HUD shows benchmark and a segment progress bar. |
| RND-03 | Reaching the benchmark extends the timer and raises the next benchmark | `applyScore(round, score, config)` loops, adds `extension` per benchmark crossed. |
| RND-04 | Timer zero ends the round | `tickRound` sets `status: 'ended'`, `endReason: 'timeout'`; the second end reason `'cleared'` implements D-04. |
| RND-05 | Round rules are pure, unit-tested in `@gape/shared` | New `round.ts` + `round.test.ts`; must obey the shared-package lint gates as errors and keep the 80% coverage gate. |
| UI-01 | Title screen with clear Play button | DOM overlay component driven by the HUD store `screen` field. |
| UI-02 | Pause and resume | Corner button + `visibilitychange` auto-pause; round `status: 'paused'` makes `tickRound` a no-op (unit-testable freeze). |
| UI-03 | Results screen: score, stage, time survived, Play Again | Store carries `endReason`, `finalScore`, `tier`, `elapsed`; Play Again calls `startRound()` (full reset). |
| UI-04 | In-round HUD readable on a phone | Timer, benchmark bar, score, stage, safe-area-aware layout; throttled store publishes. |
| MOB-01 | Touch steering is primary and responsive | Full-screen DOM touch layer with Pointer Events, floating stick, screen-to-ground mapping that accounts for the iso camera (Pattern 5). |
| MOB-02 | Fits phone screens, handles orientation and safe areas | `viewport-fit=cover`, `env(safe-area-inset-*)`, `100dvh`/fixed root, responsive camera zoom. |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Source: `/home/claude/gape/.claude/CLAUDE.md` (read this session). Treat as locked.

- **Stack:** stay on R3F + three + `@gape/shared`. Game rules stay pure and testable in `packages/shared` (no three/React/DOM there). Client-only state, rendering and input live in `apps/client/src`.
- **Quality gates:** ESLint structural limits (max-lines 200, max-params 3, complexity 12) and 80% coverage in `packages/shared`. In `packages/shared/src` the gates are **errors**: `max-lines-per-function` 20, `max-params` 3, `max-depth` 2, `max-lines` 200, `max-statements` 15, `complexity` 12. In `apps/**/src` the same gates are **warnings**.
- **Per-frame state** is mutated in `useFrame` on module singletons, never React `setState`. React state/`useSyncExternalStore` is for UI only and must push only on change.
- **Conventions:** named exports only (no default exports); shared package uses `.js` extensions in relative imports and every public module must be re-exported from `packages/shared/src/index.ts`; client imports have no extension and no barrels; `import type` for type-only imports (`verbatimModuleSyntax`); `noUncheckedIndexedAccess` is on (indexing returns `T | undefined`); prefer `interface` for object shapes, `type` for unions; SCREAMING_SNAKE_CASE tunables; tests live in `src/__tests__/<module>.test.ts` and import with `.js`; hooks `use*`, handlers `on*`, subscribe helpers return an unsubscribe fn; `/** */` on exported functions explaining the rule; no per-frame logging; pure functions return new values and do not throw.
- **Workflow:** GSD enforcement: file edits go through a GSD command (this research writes only RESEARCH.md).
- **Do not** create/rename/switch git branches in this phase work (orchestrator instruction).

## Summary

The existing code is small (about 900 lines) and already has the right shape: pure rules in `@gape/shared`, per-frame mutable singletons in the client, a tiny external store for the HUD. Phase 1 is mostly *wiring and state hygiene*, not new technology. **No new npm packages are needed** (round rules, stick maths, reset, screens and CSS are all hand-written; vitest is already a dependency of `@gape/shared`). The riskiest parts are not libraries but (a) making reset truly complete (hole, growth, props, round, HUD store, held input, and the camera position), (b) getting the screen-to-ground mapping right under the isometric camera, (c) funnelling all game-state transitions through one module so pause/results/reset cannot drift, and (d) CI, which is currently broken by design: `pnpm lint` fails with 7242 problems, every one inside the tracked `.claude/` GSD tooling.

The recommended structure: a pure `round.ts` (config, `RoundState`, `benchmarkAt`, `tickRound`, `applyScore`, pause/resume/end) and a pure `stick.ts` (dead-zone/clamp and screen-to-ground mapping) in `@gape/shared`, fully unit-tested; in the client, a single game loop hook that runs movement, swallow and round ticks only while the round is `running`, a `session.ts` that owns `startRound/pause/resume/endRound/toTitle/resetGame`, an extended HUD store that carries the screen, timer seconds, benchmark data and results, and DOM overlay components (Title, Hud, TouchLayer, Pause, Results) styled with plain CSS. Pausing gates the simulation, it does not stop the render loop; this avoids any `frameloop` juggling and the `MAX_DT` clamp already protects the resume frame.

**Primary recommendation:** Build `@gape/shared` `round.ts`/`stick.ts` first (pure, tested), then collapse `holeState.radius` into `holeState.growth`, then add `session.ts` with a complete `resetGame()` and one gated game-loop hook, then the DOM screens and touch layer, and land the CI workflow plus the `.claude/**` lint ignore in the first plan so every later PR is gated.

## Architectural Responsibility Map

This is a client-only single-player game, so the "tiers" are the in-browser layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Round rules (timer, benchmark curve, extension, end) | `@gape/shared` (pure) | Client game loop calls it | Project constraint: rules pure and reusable by a future server. |
| Stick maths (dead-zone, clamp, screen-to-ground) | `@gape/shared` (pure) | Client touch layer feeds it pixels | Unit-testable; takes camera yaw/pitch as data, no three import. |
| Per-frame simulation (move, swallow, round tick) | Client singletons in `useFrame` | `@gape/shared` functions | Existing rule: no React state per frame. |
| Hole radius (single source) | Client `holeState.growth` (a `GrowthState` from shared) | Ground shader, Hole mesh, swallow read it | FND-02. |
| Screen state (title/playing/paused/results) and HUD numbers | Client external store (`useSyncExternalStore`) | `session.ts` is the only writer | UI needs React re-render, but only on change. |
| Touch capture and stick visual | Browser DOM overlay (Pointer Events) | Writes `holeState` direction only | Keeps touch off the canvas so tap-to-move and stick never fight; stick knob moved by direct style writes. |
| Menus (Title, Pause, Results) and HUD | Browser DOM + CSS | Store | Text/buttons are far cheaper and crisper as DOM than as three.js. |
| Safe areas, orientation, viewport sizing | `index.html` meta + CSS `env()`/`dvh` | Camera zoom from canvas size | MOB-02. |
| CI | GitHub Actions | Turborepo scripts | Reuse root scripts; no new tooling. |

## Standard Stack

### Core

No additions. Everything below is already in the repo (versions read from `/home/claude/gape/.claude/CLAUDE.md` stack section and the package manifests read this session).

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react / react-dom | ^19.2.7 | DOM overlay screens, `useSyncExternalStore` | Already in `apps/client/package.json` |
| @react-three/fiber | ^9.6.1 | Canvas and `useFrame` loop | Already used; resize handling updates ortho bounds (verified in `events-f19bcc32.cjs.dev.js` `updateCamera`) |
| three | ^0.184.0 | Rendering | Already used |
| @gape/shared | workspace | New `round.ts`, `stick.ts` | Project architecture |
| vitest | ^4.1.9 | Unit tests (shared; optionally client) | Already in `packages/shared/package.json` |
| Plain CSS | n/a | Overlays, safe areas, bouncy transitions | No UI library needed; matches existing `styles.css` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest in `apps/client` | ^4.1.9 (same range, already in lockfile) | Test `resetGame()`/session in node environment | Recommended: FND-01 "repeatable" has no other automated check. Not a new package; only a new devDependency edge. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| System rounded font stack | `@fontsource-variable/nunito` (or similar) self-hosted font | Gives a consistent chunky look on Android, but adds a new npm package (needs the legitimacy gate; `[ASSUMED]` name until checked) and font bytes before MOB-04 (Phase 5, load size). Recommend system stack for Phase 1 plus heavy weight and text-stroke styling. |
| `nipplejs` / virtual joystick library | Hand-written Pointer Events stick | A library adds a dependency and its own DOM; the floating stick is ~60 lines. Hand-roll is fine here because the maths is trivial and unit-tested. |
| zustand for the store | Existing hand-rolled `game/store.ts` | zustand is only a transitive dependency today; the existing store is enough and already follows the project pattern. |
| R3F `frameloop="never"`/demand for pause | Gate simulation, keep rendering | Gating is simpler and keeps the paused scene visibly alive (no stale frame, no `advance()` bookkeeping). The R3F hooks docs describe `frameloop` modes but have no pause guidance. |

**Installation:**
```bash
# No new runtime packages. Optional, only if client tests are added:
pnpm --filter @gape/client add -D vitest@^4.1.9
```

**Version verification:** Phase installs no new external packages, so the registry check is moot. The only candidate dependency edge (`vitest` in `@gape/client`) re-uses the version range already declared in `/home/claude/gape/packages/shared/package.json` (`"vitest": "^4.1.9"`).

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none new) | n/a | n/a | n/a | n/a | n/a | No new external packages recommended |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*The optional font package named in "Alternatives Considered" is `[ASSUMED]` (not looked up); if the planner chooses it, gate the install behind `gsd-tools query package-legitimacy check` and a `checkpoint:human-verify`.*

## Architecture Patterns

### System Architecture Diagram

```
 input sources                         per-frame simulation (useFrame, one hook)           render (always runs, even paused)
 -------------                         -----------------------------------------           ---------------------------------
 Pointer Events                                                                              CameraRig  (follows holeState.pos;
  (TouchLayer DOM) --stick px--> shared stickToDir() --ground dir--> holeState.stickDir        snaps when session.epoch changes)
 Keyboard (WASD) ----------------------------------> holeState.pressed                      Ground shader <- holeState.growth.radius
                                                          |                                  Hole rim      <- holeState.growth.radius
                                                          v                                  Props (instanced) <- propRuntime phases
                       +--- if round.status !== 'running' -> skip simulation ---+
                       |                                                        |
        useGameLoop(rawDt):  dt = clampDt(rawDt, MAX_DT)                         |
          1. stepHole(pos, input, ctx)  --> holeState.pos                        |
          2. stepSwallow(dt)  --> {points, eaten}                                |
                 on points: holeState.growth = applyEaten(...)   (single radius) |
                            round = applyScore(round, growth.score, CONFIG)      |  (extension)
                            if no props left: round = endRound(round,'cleared')  |
          3. round = tickRound(round, dt)   (timeout -> status 'ended')          |
          4. publish to HUD store only if displayed values changed               |
                                                                                 v
 session.ts (single writer of transitions)                               HUD store snapshot (immutable, replaced on change)
   startRound() = resetGame() + round.status 'running'  ---------------------->  { screen, secondsLeft, benchmark, prevBenchmark,
   pauseRound()/resumeRound()  (button, visibilitychange)                          score, tier, endReason, elapsed }
   endRound()  (when loop sees round.status === 'ended')                                   |
   toTitle() = resetGame() + screen 'title'                                               v
                                                                           React DOM overlays: Title | Hud+PauseButton | Pause | Results
                                                                                      |  (buttons call session.ts only)
                                                                                      +--> Play / Resume / Play Again / Back to Title
```

### Recommended Project Structure

```
packages/shared/src/
├── round.ts            # RoundConfig, DEFAULT_ROUND_CONFIG, RoundState, benchmarkAt, initialRound, tickRound, applyScore, pause/resume/end
├── stick.ts            # StickConfig, stickVector (dead-zone + clamp), screenToGround (camera yaw/pitch)
├── index.ts            # add: export * from './round.js'; export * from './stick.js';
└── __tests__/round.test.ts, stick.test.ts

apps/client/src/
├── holeState.ts        # holeState gets `growth: GrowthState` and `stickDir`; `radius` field REMOVED; add START_* constants, resetHole()
├── game/
│   ├── propsRuntime.ts # keep placedProps/propRuntime/propsByDef; add resetProps(); remove exported `growth`
│   ├── roundRuntime.ts # `round: { state: RoundState }` singleton + ROUND_CONFIG import
│   ├── session.ts      # startRound / pauseRound / resumeRound / endRound / toTitle / resetGame / epoch
│   ├── store.ts        # extended HudSnapshot + resetHud(); stays immutable-replace-on-change
│   ├── swallowSystem.ts# returns { points, eaten }, no longer writes growth itself
│   └── useGameLoop.ts  # the ONE gated useFrame: move -> swallow -> round tick -> publish
├── input/
│   ├── useHoleControls.ts  # shrink to keyboard subscription (also clears held keys on blur)
│   └── TouchLayer.tsx      # Pointer Events floating stick (DOM, not R3F)
├── ui/                 # Title.tsx, Hud.tsx(+PauseButton), PauseMenu.tsx, Results.tsx, ScreenRoot.tsx
└── styles.css          # tokens, safe-area padding, bouncy keyframes (or split into ui.css)
.github/workflows/ci.yml
eslint.config.mjs       # add '.claude/**' to ignores
```

### Pattern 1: Pure round rules in `@gape/shared`

**What:** All numbers in one `RoundConfig`; every transition is a pure function returning a new state. Pause is part of the state (`status`) so "timer frozen while paused" is a unit test, not a UI hope.
**When to use:** All of RND-01..05.
**Example:** (follows the shared lint gates: <=20 lines/function, <=3 params, depth <=2)
```typescript
// packages/shared/src/round.ts  (sketch; planner to finalise)
export type RoundStatus = 'running' | 'paused' | 'ended';
export type RoundEndReason = 'timeout' | 'cleared';

export interface RoundConfig {
  openingTime: number;        // seconds
  firstBenchmark: number;     // points
  benchmarkMultiplier: number;
  extension: number;          // seconds added per benchmark reached
}

/** Relaxed pace (D-02). One place to tune. */
export const DEFAULT_ROUND_CONFIG: RoundConfig = {
  openingTime: 60, firstBenchmark: 30, benchmarkMultiplier: 1.3, extension: 20,
};

export interface RoundState {
  status: RoundStatus;
  endReason: RoundEndReason | null;
  timeLeft: number;
  elapsed: number;          // played seconds, excludes paused time
  benchmarkIndex: number;   // 0-based == benchmarks reached so far
}

/** Closed form (no cumulative rounding drift): benchmark n = round(first * mult^n). */
export function benchmarkAt(index: number, c: RoundConfig): number {
  return Math.round(c.firstBenchmark * c.benchmarkMultiplier ** index);
}

export function tickRound(s: RoundState, dt: number): RoundState {
  if (s.status !== 'running') return s;
  const used = Math.min(dt, s.timeLeft);          // elapsed must not overshoot the buzzer
  const next = { ...s, timeLeft: s.timeLeft - used, elapsed: s.elapsed + used };
  return next.timeLeft > 0 ? next : { ...next, status: 'ended', endReason: 'timeout' };
}

const MAX_CHAIN = 50; // guards a bad config (multiplier <= 1) from looping forever

/** Reaching a benchmark adds `extension` seconds and advances the target (carry-over, D-01). */
export function applyScore(s: RoundState, score: number, c: RoundConfig): RoundState {
  let next = s;
  for (let i = 0; i < MAX_CHAIN && next.status === 'running'; i++) {
    if (score < benchmarkAt(next.benchmarkIndex, c)) break;
    next = { ...next, benchmarkIndex: next.benchmarkIndex + 1, timeLeft: next.timeLeft + c.extension };
  }
  return next;
}
// initialRound(c), pauseRound(s), resumeRound(s), endRound(s, reason) are one-liners.
```
Notes: a single swallow can cross two benchmarks (a 25-point kiosk near a 30-point target), so `applyScore` must loop. Benchmarks are **cumulative total score** thresholds (see Open Question 1).

### Pattern 2: One session module owns every transition and the full reset

**What:** `session.ts` is the only code that changes `screen`/`round.status`/resets state. UI buttons and the visibility handler call it; the game loop calls `endRound()` when it sees `round.state.status === 'ended'`.
**When to use:** FND-01, UI-01..03, D-08, D-10.
**Why this shape:** STATE.md flags that reset must later also cover physics bodies (Phase 2) and rivals (Phase 4). One explicit list in one file means those phases add one line each; no hidden module-level state is missed.
```typescript
// apps/client/src/game/session.ts  (sketch)
let epoch = 0;
export const getEpoch = (): number => epoch;        // CameraRig snaps when this changes

export function resetGame(): void {
  resetHole();                 // pos {0,0}; growth = initialGrowth(START_RADIUS); pressed.clear(); target = null; stickDir zero
  resetProps();                // mutate every propRuntime entry in place to { phase: 'idle', t: 0 }
  round.state = initialRound(ROUND_CONFIG);   // status 'paused' or a dedicated pre-start value until Play
  resetHud();                  // re-publish even if numbers happen to be equal
  epoch++;
}
export function startRound(): void { resetGame(); round.state = { ...round.state, status: 'running' }; publishScreen(); }
export function toTitle(): void { resetGame(); publishScreen(); }
```
Mutate `propRuntime` entries **in place** (do not replace the Map): `Archetype` components and `propsByDef` hold references and `placedProps` is a stable array. Keep the seed (`SEED = 1337`) so a reset layout is identical, which also makes "back to start state" trivially true.

### Pattern 3: Collapse hole radius to one source (FND-02)

**What:** Remove the `radius` field from `HoleState` and put `growth: GrowthState` there. Every reader uses `holeState.growth.radius`.
**Why:** Today `growth.state.radius` (propsRuntime) and `holeState.radius` are kept equal only by `applyScore` in `swallowSystem.ts`. Deleting the field turns every stale reader into a TypeScript error, so no drift is possible by construction. Readers to update: `Hole.tsx`, `Ground.tsx` (`u.uHoleRadius.value`), `swallowSystem.ts` (hole disc and `applyScore`), `propsRuntime.ts` (`growth` export and initial value), and `Props.tsx` (`growth.state.score/tier`).
**Corollary:** do not tween a separate "visual radius" in this phase; a smoothed radius that differs from the logic radius breaks SC2 ("drawn size always matches what falls in and scores"). If a growth animation is wanted, animate the single value that both use (Phase 2 owns GRW-03 feedback).
Add one `START_RADIUS` constant (currently the literal `1.5` appears in `holeState.ts`; `makeHoleUniforms` also seeds `uHoleRadius` with `1.5`, harmless because it is overwritten each frame).

### Pattern 4: One gated game loop

**What:** Replace the two independent `useFrame` simulation callbacks (`useHoleControls.integrate`, `Props.SwallowSystem`) with one `useGameLoop` mounted once in `Scene`. Rendering-side `useFrame`s (Ground uniforms, Hole, CameraRig, instance matrix writes) keep running unconditionally so a paused or finished scene still draws.
**Why:** (1) R3F runs same-priority `useFrame` callbacks in subscription order; today's correct order (move before swallow) is an accident of mount order. One callback makes order explicit. (2) Pausing becomes `if (round.state.status !== 'running') return;` with no `frameloop` changes. (3) On resume, `clampDt(rawDt, MAX_DT)` (MAX_DT = 0.05) already bounds the first frame's dt. R3F's own docs page lists `frameloop` modes `always | demand | never` but gives no pause recipe `[CITED: r3f.docs.pmnd.rs/api/hooks]`.
```typescript
// apps/client/src/game/useGameLoop.ts  (sketch; keep each function <= 20 lines)
export function useGameLoop(): void {
  useFrame((_, rawDt) => {
    if (round.state.status !== 'running') return;
    const dt = clampDt(rawDt, MAX_DT);
    moveHole(dt);                                   // stepHole with stick/keys
    const res = stepSwallow(dt);                    // { points, eaten }
    if (res.eaten > 0) onSwallowed(res);            // growth, applyScore, cleared check
    round.state = tickRound(round.state, dt);
    publishHud();                                   // cheap; store compares before notifying
    if (round.state.status === 'ended') endRound();
  });
}
```
Ordering matters: swallow (and therefore `applyScore`'s time extension) runs **before** `tickRound`, so a benchmark reached on the same frame the clock would hit zero still extends the clock. The swallow animation lasts `sinkTime: 0.5` s before `scored` fires, so a prop visibly falling at the buzzer does not count (Open Question 3).

### Pattern 5: Floating stick as a DOM Pointer Events layer, mapped through the iso camera

**What:** A full-screen `<div class="touch-layer">` above the canvas, below HUD buttons, rendered only while the screen is `playing`. `pointerdown` records the origin and spawns the ring; `pointermove` computes `delta = current - origin`, applies dead-zone and max-radius (`stickVector`), converts to a ground direction (`screenToGround`) and writes `holeState.stickDir`; `pointerup`/`pointercancel`/`lostpointercapture` zero it. Track a single `pointerId`; ignore additional touches. Move the ring/knob with direct `style.transform` writes through refs (no React state per move).
**Why DOM and not R3F events:** The canvas already receives tap-to-move via the ground mesh `onPointerDown`. An overlay captures the pointer first, so tap-to-move is disabled on touch automatically, there is no raycast per move, and the stick can sit anywhere including over HUD safe areas. `touch-action: none` must be on the touched element or an ancestor below the nearest scroller (it is not inherited but ancestors count) `[CITED: developer.mozilla.org/en-US/docs/Web/CSS/touch-action]`; with it, Pointer Events apps do not get a `pointercancel` from the browser taking over a gesture `[CITED: same]`.
**Screen to ground (derived, unit-test it):** the camera offset in `CameraRig.tsx` is `(18, 26, 18)`, i.e. yaw 45 deg and pitch `atan2(26, hypot(18,18))` = 45.6 deg (sin = 0.7145, computed this session). With ground axes `x` right-down and `z` toward the viewer, `forward = (-sin(yaw), -cos(yaw))` and `right = (cos(yaw), -sin(yaw))`. For a screen drag `(sx, sy)` (sy positive down):
`ground = right * sx + forward * (-sy / sin(pitch))`, then normalise. The `1/sin(pitch)` term undoes the vertical foreshortening of the orthographic view so the hole moves on screen in the same direction the thumb moved; plain rotation by yaw is the simpler alternative if playtesting prefers it. Expected test vectors (yaw 45 deg): drag up -> `(-0.707, -0.707)`, right -> `(0.707, -0.707)`, down -> `(0.707, 0.707)`, left -> `(-0.707, 0.707)`.
Feed the result into `stepHole` by extending `MoveInput` with a `stickDir` that wins over keys and tap target (digital: `desiredDir` already normalises, matching D-06 "moves in the stick's direction while held"). Analog speed by stick magnitude is optional (Open Question 4). Keep the `target` code path in shared untouched (tested), but remove the client's `onGroundPointerDown` wiring, since D-06 replaces tap-to-move.

### Pattern 6: HUD store extension without per-frame React work

Extend `HudSnapshot` (currently `{ score, tier }`) with `screen`, `secondsLeft` (`Math.ceil(timeLeft)`), `benchmark`, `prevBenchmark`, `endReason`, `elapsed` (whole seconds, results only). Keep the existing contract: `getHud` returns a stable object; the setter replaces the object and notifies only when some displayed field changed. `useSyncExternalStore` requires a stable snapshot reference between changes or React loops. Timer text then re-renders about once per second, benchmark bar only on scoring. Benchmark progress fraction for the bar: `(score - prevBenchmark) / (benchmark - prevBenchmark)` clamped to 0..1 (segment bar refills on each benchmark; more rewarding than a bar that never empties).

### Pattern 7: Safe areas, orientation and sizing (MOB-02)

- `index.html` viewport meta currently reads `width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no`; add `viewport-fit=cover`. `viewport-fit` defaults to `auto`; `cover` lets the page lay out edge to edge so the app must inset its own UI `[CITED: webkit.org/blog/7929/designing-websites-for-iphone-x]`. Use `env(safe-area-inset-top|right|bottom|left)` with a fallback, e.g. `padding-top: max(12px, env(safe-area-inset-top, 0px))`; `env()` takes a fallback after the first comma `[CITED: developer.mozilla.org/en-US/docs/Web/CSS/env]`. Landscape insets grow on the left/right, which `max()` handles `[CITED: webkit.org article above]`.
- Make `#root` `position: fixed; inset: 0` (or `height: 100dvh`) so mobile browser chrome showing/hiding does not leave gaps or scroll; add `overscroll-behavior: none`. `[ASSUMED]`: standard practice, not verified on a device here.
- **Camera zoom must respond to the viewport.** `CameraRig` hard-codes `zoom={22}` pixels per world unit, so portrait (about 390 CSS px wide) shows about 18 world units across but landscape shows about 38 across. R3F already resets the ortho bounds on resize (`updateCamera`: `camera.left = size.width / -2`, etc.), so scale `zoom` from `useThree(s => s.size)`: e.g. `zoom = Math.min(width, height) / VIEW_UNITS_SHORT_SIDE` (start near 18) and call `updateProjectionMatrix()`. This keeps the hole the same apparent size across orientations and is the main thing that makes "fits the screen" true in both.
- Ground plane is `(max(halfW, halfH) + 8) * 2` wide; with a wider landscape view the camera can show past the edge at the map boundary. The background colour is `#1a1f2b`, so it reads as void; acceptable, but if enlarging the map, bump the margin or accept.
- Cancel/zero the stick on `resize`/`orientationchange` so a rotated screen does not leave a stale origin.

### Anti-Patterns to Avoid
- **Two phase variables** (`screen` in the store and a separate "game phase" flag): derive the store's `screen` from `round.state.status` plus a started flag inside `session.ts`, publish from one function.
- **React state for timer ticks or stick position.**
- **Pausing by stopping the R3F loop** (`frameloop="never"`): the scene freezes mid-frame, `advance()` bookkeeping appears, and resume timing needs care. Gate the simulation instead.
- **Resetting by reloading or remounting `<Canvas>`:** loses GL context and is slow on phones.
- **Re-creating `propRuntime`/`placedProps` on reset:** components keep stale references. Mutate in place.
- **`backdrop-filter: blur` or large box-shadows animating over the WebGL canvas** on mobile: expensive compositing. Use opaque/translucent solid backgrounds and animate only `transform`/`opacity`. `[ASSUMED]`
- **Putting the new `RoundState` fields in the HUD store only**: rules must live in shared so they are tested.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Seeded RNG for layout | New PRNG | Existing `mulberry32` / `placeProps` in `@gape/shared` | Deterministic, tested; bigger map = bigger counts + bounds only |
| Movement integration, clamp, dt guard | New movement code | Existing `stepHole`, `clampDt`, `clampToBounds`; extend `MoveInput` | Already tested to 100% |
| Growth/score | Parallel score counters | Existing `applyEaten`/`initialGrowth` (score lives in `GrowthState.score`) | Round benchmark compares against `growth.score`, so there is one score |
| Swallow state machine | Re-implement sinking | Existing `stepProp` | Reset only needs to set phase back to `'idle'` |
| External store | zustand/redux | Existing `game/store.ts` pattern | Already the project pattern; avoids a dependency |
| CI orchestration | Custom scripts | Root `pnpm lint/typecheck/test/build` scripts (Turbo handles `^build` ordering) | Same commands a dev runs locally |
| Pause on tab hide | Polling timers | `document.visibilitychange` | MDN: transitioning to `hidden` is the last reliably observable event; fires on mobile when the user switches to another app `[CITED: developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event]` (the page does not state screen lock behaviour; verify on a real phone) |

**Key insight:** the new code is rules plus glue. Anything that looks like an engine concern (physics, rival logic, rendering of assets) is explicitly Phase 2+; resist adding abstractions for them beyond the single `resetGame()` list.

## Common Pitfalls

### Pitfall 1: `pnpm lint` fails on every PR because of `.claude/`
**What goes wrong:** CI lint step is red from day one. **Verified this session:** `pnpm lint` -> `✖ 7242 problems (7160 errors, 82 warnings)`; per-folder count: `.claude/gsd-core` 6319, `.claude/hooks` 643, `.claude/scripts` 280, nothing elsewhere. `git ls-files .claude | wc -l` = 879, so the folder is tracked and will be present in CI checkouts. Running `pnpm exec eslint . --ignore-pattern '.claude/**'` printed nothing (clean), confirming the project's own source lints clean.
**How to avoid:** add `'.claude/**'` to the first `ignores` array in `eslint.config.mjs` (currently `'**/dist/**', '**/node_modules/**', '**/coverage/**', '**/.turbo/**', '**/*.config.*', '**/*.d.ts'`). Do this in the first plan, before the workflow.
**Warning signs:** CI log with thousands of errors in `.claude/gsd-core/...`.

### Pitfall 2: Incomplete reset (state leaks between rounds)
**What goes wrong:** second round starts with a big hole, old held keys, camera gliding across the map, or a stale HUD.
**Why:** state is spread across `holeState` (pos, radius, `pressed`, `target`), `growth.state`, `propRuntime` (phases `gone`), the HUD snapshot, the new round state, the new stick direction, and the camera position (lerped, not stored in a singleton).
**How to avoid:** the single `resetGame()` in Pattern 2; snap the camera on epoch change in `CameraRig` (`cam.position.copy(desired)` instead of lerp when `getEpoch()` changed); make `resetHud()` unconditional (the current `setHud` early-returns when equal values).
**Warning signs:** second round differs from the first; hole starts mid-map.

### Pitfall 3: Stick stuck on after interruptions
**What goes wrong:** hole keeps moving after a notification, app switch, pause, orientation change or a second finger.
**How to avoid:** zero `stickDir` on `pointerup`, `pointercancel`, `lostpointercapture`, unmount of the layer (effect cleanup), `visibilitychange`, `resize`, and on every phase change away from `playing`. Use `setPointerCapture`. Only honour the first `pointerId`. Existing code already clears `pressed` on `blur`/`visibilitychange`; add the stick to that same cleanup.

### Pitfall 4: Timer and pause drift
**What goes wrong:** time elapses while paused or while the tab is hidden; or a huge first-frame dt after resume.
**How to avoid:** `tickRound` is a no-op unless `status === 'running'`; the loop always uses `clampDt(rawDt, MAX_DT)`. Consequence to accept: below ~20 fps the game clock runs slower than wall time (forgiving, deterministic). Auto-pause only when `playing` (do not auto-resume; require a tap).

### Pitfall 5: Benchmark chain edge cases
**What goes wrong:** a swallow crosses two benchmarks; a bad config (`multiplier <= 1`) loops forever; rounding makes consecutive benchmarks equal; cumulative rounding drift.
**How to avoid:** loop in `applyScore` with a `MAX_CHAIN` guard; closed-form `round(first * mult ** n)` (computed this session, indices 0-13: 30, 39, 51, 66, 86, 111, 145, 188, 245, 318, 414, 538, 699, 909; an iteratively rounded variant would give 112 at index 5, so pick one definition and test it); unit-test strict monotonicity over the first 30 indices.

### Pitfall 6: Prop supply vs benchmark curve (D-04 end condition)
**What goes wrong:** the map runs out before the curve gets interesting, or never runs out.
**Numbers (computed from the manifest this session):** current manifest has 104 props worth 420 points total (40x1, 24x2, 16x4, 12x6, 8x12, 4x25). Cumulative benchmark 10 is 414, so a perfect run on the current map only just reaches benchmark 10 (420 points available) and ends "cleared". Scaling spawn counts by 2.5 gives 260 props and 1050 points, which clears benchmark 12 (699) and benchmark 13 (909) with room to spare. Recommended target: total supply points about 1.3-1.5x benchmark 11-12 (538-699), i.e. roughly 700-1000 points so that a *timeout* is the normal ending and *cleared* is a rare achievement.
**Also:** `placeOne` uses a uniform random scatter with no overlap check, so doubling density produces overlapping props; acceptable for placeholders but do not tune feel around it (Phase 3 replaces layout). `maxInstances` is not validated against `spawnCount` (CONCERNS.md); when raising counts keep them equal or add the check.
**Map size:** `PLAY_BOUNDS` is `{ halfW: 24, halfH: 24 }` (48x48). A 1.5x edge enlargement (halfW/halfH about 36) is 2.25x area; 260 props there is about 0.05 props per square unit vs 0.045 today, i.e. similar density with a longer trip, which keeps the Relaxed feel. All props remain reachable because `placeOne` keeps each footprint inside the bounds and `clampToBounds` lets the hole centre reach the edge.
**Performance budget (D-05):** per frame the client iterates all props twice (`stepSwallow` with a `Math.hypot` per prop, and `writeInstances` rewriting every matrix and re-uploading `instanceMatrix`). At about 260 props that is trivial CPU and about 17 KB of matrix data per frame; draw calls stay at 6 (one `InstancedMesh` per archetype). Recommended ceiling for Phase 1: about 300 props `[ASSUMED]`, confirm with the DEV `<Stats>` overlay on a real phone. Phase 2 physics, not this phase, is the real budget threat.

### Pitfall 7: Camera and zoom not responsive
`zoom={22}` is fixed. See Pattern 7; without the fix, portrait shows a narrow slice and landscape a huge one, and the hole looks tiny on small phones.

### Pitfall 8: iOS/Android touch quirks on the overlay
Needs `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`, and `contextmenu` prevented on the layer so a long-press does not open a callout. Buttons need `touch-action: manipulation` and at least about 44x44 CSS px hit areas `[ASSUMED]` (Apple HIG figure). Keep the pause button above the touch layer in z-order so pressing it never starts the stick.

### Pitfall 9: StrictMode and HMR double effects
`main.tsx` wraps `<App/>` in `StrictMode`; dev double-invokes effects. Every `addEventListener`/subscribe must return a cleanup (the existing `subscribeKeys` already does). The module-level singletons survive HMR; `resetGame()` on mount of the game scene is a cheap way to stay clean (optional).

### Pitfall 10: HUD store snapshot identity
`useSyncExternalStore` needs `getHud` to return the same object until something changes. When extending the snapshot, always build a new object and compare all fields before notifying (current `setHud` compares only `score` and `tier`; widening it to the new fields is mandatory, otherwise the timer would never update).

### Pitfall 11: Lint warnings vs errors
New shared files must satisfy the error-level gates (<=20 lines/function, <=15 statements, depth <=2, complexity <=12, <=3 params) or `pnpm lint` (and CI) fails. Client files only warn, but keep components small anyway. The `apps/**` soft gates produce warnings, which do not fail `eslint .`.

## Code Examples

### CI workflow (FND-03)
```yaml
# .github/workflows/ci.yml
name: CI
on:
  pull_request:
  push:
    branches: [main]
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: pnpm/action-setup@v6          # no `version:`: it reads packageManager (pnpm@10.27.0)
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test            # all packages (shared, plus client if tests are added)
      - run: pnpm test:coverage   # enforces the 80% gate in @gape/shared
      - run: pnpm build           # turbo builds shared, client, server
```
Action major versions come from stored copies of the GitHub pages (`actions/checkout` latest release v7.0.1; `actions/setup-node` README examples use `@v7`; `pnpm/action-setup` README examples use `@v6` and say to omit `version` to use `packageManager`) `[CITED: github.com/actions/checkout/releases, github.com/actions/setup-node, github.com/pnpm/action-setup]`; those fetches were stored copies dated 2026-09 to 2026-11 and the GitHub API was not reachable from this session, so the executor should confirm the tags exist when the first PR runs. `pnpm test` and `pnpm test:coverage` are the root scripts already defined (`turbo run test`, `turbo run test:coverage`). Locally verified this session: `pnpm test:coverage` passes (9 files, 59 tests, 100% coverage) and `pnpm build` succeeds (3 turbo tasks; Vite prints a >500 kB chunk warning, not an error). Making the check **required** for merge is a GitHub repository setting (branch protection), outside the code; flag it as a manual step for the repo owner.

### ESLint ignore (FND-03 prerequisite)
```javascript
// eslint.config.mjs — first config object
ignores: [
  '**/dist/**',
  '**/node_modules/**',
  '**/coverage/**',
  '**/.turbo/**',
  '**/*.config.*',
  '**/*.d.ts',
  '.claude/**',   // GSD tooling is tracked in git but is not project source
],
```

### Safe-area HUD CSS
```css
.hud {
  position: fixed;
  inset: 0;
  pointer-events: none;                      /* buttons opt back in */
  padding:
    max(12px, env(safe-area-inset-top, 0px))
    max(12px, env(safe-area-inset-right, 0px))
    max(12px, env(safe-area-inset-bottom, 0px))
    max(12px, env(safe-area-inset-left, 0px));
}
.hud__pause { pointer-events: auto; touch-action: manipulation; min-width: 44px; min-height: 44px; }
@media (prefers-reduced-motion: reduce) { .pop { animation: none; } }
.pop { animation: pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }   /* bouncy overshoot, compositor-only */
@keyframes pop { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }
```
Chunky rounded type without a font download: `font-family: ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif; font-weight: 900;` plus `paint-order: stroke fill; -webkit-text-stroke: 3px <dark>;` `[ASSUMED]` (`ui-rounded` is a Safari/Apple-only keyword; Android falls through to `system-ui`, so verify the look on an Android phone; D-11 is a look decision for the UI-SPEC).

### Touch layer skeleton
```tsx
// apps/client/src/input/TouchLayer.tsx  (sketch)
export function TouchLayer() {
  const ring = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const active = useRef<{ id: number; ox: number; oy: number } | null>(null);
  useEffect(() => clearStickOnExit, []);          // zero holeState.stickDir on unmount
  const onDown = (e: React.PointerEvent): void => {
    if (active.current) return;                   // first finger only
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
    placeRing(ring.current, e.clientX, e.clientY);
  };
  // onMove: v = stickVector({x: dx, z: dy}, STICK_CONFIG); holeState.stickDir = screenToGround(v, CAMERA_ANGLES)
  // onUp/onCancel/onLostCapture: active.current = null; holeState.stickDir = ZERO; hideRing(ring.current)
  return <div className="touch-layer" onPointerDown={onDown} /* onPointerMove, onPointerUp, ... */ onContextMenu={(e) => e.preventDefault()}>…</div>;
}
```
Starting values for the discretionary knobs `[ASSUMED]`: dead-zone about 8 px, max radius about 56 px, ring diameter about 2 x max radius. Tune on a phone.

### Auto-pause
```typescript
// game/session.ts
export function subscribeAutoPause(): () => void {
  const onHide = (): void => { if (document.hidden) pauseRound(); };   // pauseRound is a no-op unless running
  document.addEventListener('visibilitychange', onHide);
  return () => document.removeEventListener('visibilitychange', onHide);
}
```
Also consider `pagehide`. Do not auto-resume.

## Verified In-Repo Values

Read this session; quoted verbatim (these are the values the examples and numbers above rely on).

- `apps/client/src/holeState.ts:15-29`:
  - `export const holeState: HoleState = { pos: { x: 0, z: 0 }, radius: 1.5, pressed: new Set<string>(), target: null, };`
  - `export const PLAY_BOUNDS: Bounds = { halfW: 24, halfH: 24 };`
  - `export const HOLE_SPEED = 12;`
  - `export const MAX_DT = 0.05;`
- `apps/client/src/scene/CameraRig.tsx:10-11`: `const OFFSET = new Vector3(18, 26, 18);` and `const FOLLOW = 6;`; line 27: `<OrthographicCamera ref={camRef} makeDefault position={[18, 26, 18]} zoom={22} near={0.1} far={200} />`
- `apps/client/src/content/manifest.ts:8-13` spawn counts and points: `pebble ... points: 1 ... spawnCount: 40, maxInstances: 40`; `cone ... points: 2 ... spawnCount: 24`; `bin ... points: 4 ... spawnCount: 16`; `lamp ... points: 6 ... spawnCount: 12`; `crate ... points: 12 ... spawnCount: 8`; `kiosk ... footprintRadius: 1.8 ... points: 25 ... spawnCount: 4`.
- `packages/shared/src/growth.ts:11-13`: `const BASE_ITEMS = 8; const PER_TIER_ITEMS = 4; const GROW_FACTOR = 1.6;`
- `packages/shared/src/tiers.ts:10-16`: names `'pothole'`, `'manhole'`, `'sinkhole'`, `'crater'`, `'abyss'` (indices 0 to 4).
- `packages/shared/src/movement.ts:10-15`: `export interface MoveInput { /** Ground direction from the keyboard (summed, not normalized); zero if none. */ keyDir: Vec2; /** Tap-to-move target, or null when there is none. */ target: Vec2 | null; }`; `desiredDir` returns `normalize(input.keyDir)` first, then the seek direction, else `{ x: 0, z: 0 }` (lines 41-45).
- `packages/shared/src/swallowStep.ts:5`: `export type PropPhase = 'idle' | 'sinking' | 'toppling' | 'settled' | 'gone';`
- `apps/client/src/game/swallowSystem.ts:6`: `const CONFIG = { sinkTime: 0.5, toppleTime: 0.4 };`
- `apps/client/src/game/store.ts:6-9`: `export interface HudSnapshot { score: number; tier: number; }`
- `packages/shared/src/vec2.ts:2-5`: `Vec2` is `{ x: number; z: number }` (ground plane; screen vectors in `stick.ts` should document that `z` means screen-down).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `constant(safe-area-inset-*)` | `env(safe-area-inset-*)` | iOS 11.2 (WebKit blog) | Use `env()` only |
| `100vh` on mobile | `dvh`/fixed-position root | modern mobile browsers `[ASSUMED]` | Avoid URL-bar jump gaps |
| Touch Events (`touchstart`) | Pointer Events + `touch-action: none` | widely supported | One code path for mouse/touch |
| `unload`/`beforeunload` for end-of-session | `visibilitychange` | per MDN guidance | Use for auto-pause |

**Deprecated/outdated:** the README and `docs/plans/phase-0.md` describe an older state (CONCERNS.md); `index.html` still titles the page "gape — Phase 0" (fix opportunistically).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Benchmarks are cumulative total-score thresholds (score >= benchmark triggers the extension) rather than "points gained since the last benchmark" | Pattern 1, Pitfall 6, Open Q1 | Changes `applyScore`, the HUD bar and the supply sizing; D-02 wording is ambiguous |
| A2 | Action tags `checkout@v7`, `setup-node@v7`, `pnpm/action-setup@v6` are current | CI example | Workflow fails to resolve an action; fix by editing tags |
| A3 | About 300 props is a safe Phase 1 ceiling for a mid-range phone | Pitfall 6 | Frame-rate issues; nothing was measured on a device |
| A4 | +20 s extension and the 1.3x curve give a Relaxed feel and a timeout-dominated ending | Pitfall 6 | Round feels too short or too long; needs a human playtest |
| A5 | Pitch-compensated stick mapping feels better than yaw-only rotation | Pattern 5 | Slightly odd diagonals; trivial to switch since both are in `screenToGround` |
| A6 | Stick dead-zone about 8 px / max radius about 56 px | Code Examples | Feel tuning only |
| A7 | `ui-rounded`/system stack gives acceptable chunky type on target phones | CSS example | Android look differs; fix with a self-hosted font (needs legitimacy gate) |
| A8 | 44 px minimum touch targets, `touch-action: manipulation` on buttons, `100dvh`/fixed root, `overscroll-behavior: none` are sufficient on iOS Safari and Chrome Android | Pitfall 8, Pattern 7 | Layout or gesture glitches found only on a real device |
| A9 | `visibilitychange` fires on screen lock on mobile | Don't Hand-Roll | MDN page only states app-switch; if lock does not fire, add `pagehide` and test on a phone |
| A10 | Adding `vitest` to `apps/client` works with `@gape/shared` resolved from `dist` (Turbo `test` already depends on `^build`) | Standard Stack | Small config friction; fallback is manual verification of reset |
| A11 | `backdrop-filter` and heavy shadows over the canvas are costly on phones | Anti-Patterns | Low; avoiding them costs nothing |

## Open Questions (RESOLVED)

Each question has a recorded disposition in the plans. Items 1, 2, 4, 5 and 6 are working assumptions taken while the user was away (orchestrator answers 1 to 5); they stay assumptions pending the user's confirmation and are each isolated so a change touches one place. The A-numbers below are the plans' labels (A1 to A5 = orchestrator answers 1 to 5), not the numbers in the Assumptions Log above.

1. **Cumulative or per-segment benchmark?**
   - What we know: D-02 says "first benchmark about 30 points, each subsequent benchmark 1.3x the previous"; RND-02/03 say "points benchmark ... reach ... sets a higher next benchmark".
   - What's unclear: whether "30" is total score or points earned within the segment.
   - Recommendation: cumulative total score (matches a HUD that shows score and a target, and the supply maths above). Confirm with the user in discuss/UI review if cheap; otherwise treat as A1.
   - RESOLVED: cumulative total-score targets (`score >= benchmarkAt(index)`), working assumption A1 in plan 01-03 (`benchmarkAt` / `applyScore`).
2. **Pause menu contents.** D-08 only requires Resume. Recommendation: Resume plus Quit to Title (goes through `toTitle()`/full reset), since a player otherwise has no exit except finishing the round.
   - RESOLVED: Resume plus Quit to Title (two-tap arm, full reset), working assumption A3 in plan 01-05 (`PauseMenu.tsx`).
3. **Prop mid-sink at the buzzer.** Score fires after the 0.5 s sink. Options: accept (simple), or delay `timeout` while any prop is `sinking`. Recommendation: accept for Phase 1; revisit with Phase 2 physics.
   - RESOLVED: accepted; a prop still sinking at timeout does not score (plan 01-03 assumptions; Phase 2 physics revisits it).
4. **Analog vs digital stick speed.** Digital (full speed in stick direction) satisfies D-06 and needs no shared change beyond `stickDir`. Analog magnitude scaling gives finer control near props; optional.
   - RESOLVED: digital, working assumption A2 in plan 01-04 (`stickDirection` returns a unit vector).
5. **Re-seed props each round?** Recommendation: no (same seed, identical start state, simpler reset, easier to tune). A new seed per round would be a Phase 3 variety decision.
   - RESOLVED: same seed (1337) every round, working assumption A4 in plan 01-02 (`resetProps` resets motions in place).
6. **Client test infrastructure.** Recommended (small): add `vitest` to `@gape/client` with a node-environment `resetGame` test (reset three times, assert start state). Alternative: rely on manual UAT for FND-01; weaker given "repeatedly".
   - RESOLVED: Vitest added to `@gape/client` (node environment), working assumption A5 in plan 01-01; plan 01-02 adds the three-cycle reset test.
7. **Pacing needs a human.** No phone or playtester was available; extension seconds and prop counts are the main levers to adjust after the first on-device session (all in one config, per D-03).
   - RESOLVED: values live in `DEFAULT_ROUND_CONFIG` (plan 01-01) and `manifest.ts` / `PLAY_BOUNDS` (plan 01-03); the on-phone pacing check is the human-check in plan 01-03 Task 2.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | build, test | yes | v22.23.5 | n/a |
| pnpm | install, scripts | yes | 10.27.0 | n/a |
| Turborepo / vitest / eslint / tsc / vite | scripts | yes (installed) | per lockfile | n/a |
| GitHub Actions | FND-03 | not testable here | n/a | Workflow can only be proven by opening a PR; GitHub API access was denied in this session (`gh` returned 403 for the sandbox) |
| Real phone (iOS Safari / Chrome Android) | MOB-01/02, UI feel | no | n/a | Manual UAT at phase end (config `human_verify_mode: end-of-phase`); LAN dev server (`server.host: true` in `vite.config.ts`) |
| Desktop Chrome | smoke / device emulation | yes (`/usr/bin/google-chrome`) | unknown | Can screenshot with device emulation, but does not replace a real phone |

**Missing dependencies with no fallback:** none for code work. Real-device verification is a human step.
**Missing dependencies with fallback:** CI proof depends on a pushed PR.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.9 (`@gape/shared`); optionally same in `@gape/client` |
| Config file | `packages/shared/vitest.config.ts` (include `src/**/*.test.ts`; coverage thresholds 80/80/80/80; excludes `src/index.ts`) |
| Quick run command | `pnpm --filter @gape/shared test` |
| Full suite command | `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build` |

Baseline today: 9 test files, 59 tests pass; coverage 100%; typecheck passes (4 tasks); build passes; lint fails only because of `.claude/`.

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RND-01 | `initialRound` gives `openingTime` timeLeft; `tickRound` decrements, `elapsed` increases | unit | `pnpm --filter @gape/shared test -- round` | Wave 0 (`round.test.ts`) |
| RND-02 | `benchmarkAt(0)=30`, curve strictly increasing for 30 indices, closed form values | unit | same | Wave 0 |
| RND-03 | `applyScore` adds `extension`, advances index, carries remaining time over (D-01), chains across two benchmarks, bounded by `MAX_CHAIN` | unit | same | Wave 0 |
| RND-04 | `tickRound` to zero -> `status 'ended'`, `endReason 'timeout'`, `elapsed` not overshooting; paused/ended states are no-ops | unit | same | Wave 0 |
| RND-05 | Config-driven (custom config changes numbers); no DOM/three import | unit + lint | `pnpm lint && pnpm test:coverage` | Wave 0 |
| UI-02 | `pauseRound`/`resumeRound` freeze and restore the clock | unit | same | Wave 0 |
| MOB-01 | `stickVector` dead-zone, clamp, direction; `screenToGround` test vectors; zero vector -> zero | unit | `pnpm --filter @gape/shared test -- stick` | Wave 0 (`stick.test.ts`) |
| FND-01 | `resetGame()` returns hole pos/growth, props, round, HUD to start; three consecutive cycles identical | unit (client, node env) or manual | `pnpm --filter @gape/client test` | Wave 0, needs client vitest (Open Q6) |
| FND-02 | No `holeState.radius` field; all readers use `holeState.growth.radius` | typecheck + grep | `pnpm typecheck` ; `grep -rn "holeState.radius" apps/client/src` returns nothing | n/a |
| FND-03 | Workflow exists and lint/typecheck/test/build pass | CI + local | the four root scripts; first PR run | Wave 0 (`.github/workflows/ci.yml`, `eslint.config.mjs`) |
| UI-01, UI-03, UI-04, MOB-02 | Title/Results/HUD content and layout, safe areas, both orientations | manual (real phone) | n/a | manual-only: visual, device-dependent |
| MOB-01 (feel), RND pacing | Responsiveness of the stick; Relaxed feel | manual (real phone) | n/a | manual-only |

### Sampling Rate
- **Per task commit:** `pnpm --filter @gape/shared test` (about 1 s) plus `pnpm typecheck` when client files change
- **Per wave merge:** `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Phase gate:** full suite green, CI green on the PR, then the on-phone UAT checklist (title, play, steer, benchmark extension, pause/resume, auto-pause by app switch, results, Play Again three times, portrait and landscape, notch).

### Wave 0 Gaps
- [ ] `packages/shared/src/__tests__/round.test.ts` and `stick.test.ts` (new modules also keep the 80% coverage gate green)
- [ ] `eslint.config.mjs`: add `.claude/**` ignore (blocks all CI work)
- [ ] `.github/workflows/ci.yml`
- [ ] Optional: `apps/client` vitest dev dependency, `test` script, and `src/__tests__/session.test.ts`

## Security Domain

`security_enforcement` is enabled (absent/true in `.planning/config.json`; ASVS level 1, block on high). This phase has no network, accounts, storage or user-supplied content beyond touch coordinates.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts in scope |
| V3 Session Management | no | No sessions; the in-game "session" module is unrelated |
| V4 Access Control | no | Client-only |
| V5 Input Validation | yes (light) | Clamp stick vectors and `dt` (`clampDt`, `stickVector` max radius); guard `applyScore` loop (`MAX_CHAIN`); validate round config in shared |
| V6 Cryptography | no | None used |
| V14 Configuration / supply chain | yes | CI: `permissions: contents: read`, trigger on `pull_request` (not `pull_request_target`), `pnpm install --frozen-lockfile`, no secrets, no new dependencies |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Compromised or typo-squatted npm dependency | Tampering | Add no new packages; frozen lockfile in CI |
| Over-privileged CI token on PRs from forks | Elevation | Least-privilege `permissions`, `pull_request` trigger, no secrets in workflow |
| Client-side score tampering | Tampering | Out of scope for the single-player demo; CONCERNS.md notes it for the multiplayer milestone (rules are in shared so a server can re-run them) |
| `javascript:`/HTML injection via UI text | Tampering | UI text is static or numeric; render through React (no `dangerouslySetInnerHTML`) |

## Sources

### Primary (HIGH confidence)
- Local source read this session: `apps/client/src/**`, `packages/shared/src/**`, `eslint.config.mjs`, `turbo.json`, package manifests, `.planning/*`, `.claude/CLAUDE.md`
- Local commands run this session: `pnpm lint` (fail, 7242 problems, all in `.claude/`), `pnpm exec eslint . --ignore-pattern '.claude/**'` (clean), `pnpm test:coverage` (pass), `pnpm build` (pass), `git ls-files .claude | wc -l` (879)
- R3F 9.6.1 source in `node_modules` (`updateCamera` resets ortho bounds from `size`); drei 10.7.7 `OrthographicCamera.js`

### Secondary (MEDIUM confidence)
- [MDN env()](https://developer.mozilla.org/en-US/docs/Web/CSS/env) - fallback syntax, `safe-area-inset-*` (page did not cover `viewport-fit=cover`)
- [WebKit: Designing Websites for iPhone X](https://webkit.org/blog/7929/designing-websites-for-iphone-x/) - `viewport-fit`, `env()` replaces `constant()`, `max()` for landscape
- [MDN touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action) - `none`, ancestors considered, pointer events behaviour
- [MDN visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) - mobile app switch, last reliable event
- [R3F hooks docs](https://r3f.docs.pmnd.rs/api/hooks) - `useFrame` delta, `frameloop` modes
- [actions/checkout releases](https://github.com/actions/checkout/releases), [actions/setup-node](https://github.com/actions/setup-node), [pnpm/action-setup](https://github.com/pnpm/action-setup) - stored page copies, tags and `packageManager` behaviour

### Tertiary (LOW confidence)
- Training knowledge: touch target size, `dvh`, `ui-rounded`, backdrop-filter cost, perf ceiling (all tagged `[ASSUMED]` above)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new packages; everything already installed and exercised
- Architecture: HIGH - derived from reading all client and shared source; patterns follow existing project rules
- Pitfalls: HIGH for reset/lint/CI/store identity (verified in code and by running commands); MEDIUM for mobile browser quirks
- Pacing and performance numbers: LOW - arithmetic is verified, the feel and the phone budget are not

**Research date:** 2026-12-06
**Valid until:** 2027-01-05 for the codebase facts if `main` does not change; re-verify GitHub Action tags at execution time (fast-moving)
