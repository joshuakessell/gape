---
phase: 02-physical-swallowing-size-stages
reviewed: 2026-12-15T00:00:00Z
depth: standard
files_reviewed: 61
files_reviewed_list:
  - apps/client/package.json
  - apps/client/src/App.tsx
  - apps/client/src/__tests__/benchmark.test.ts
  - apps/client/src/__tests__/cameraConfig.test.ts
  - apps/client/src/__tests__/format.test.ts
  - apps/client/src/__tests__/manifest.test.ts
  - apps/client/src/__tests__/physicsBoot.test.ts
  - apps/client/src/__tests__/physicsBootError.test.ts
  - apps/client/src/__tests__/physicsCarry.test.ts
  - apps/client/src/__tests__/physicsGating.test.ts
  - apps/client/src/__tests__/physicsHole.test.ts
  - apps/client/src/__tests__/physicsKit.ts
  - apps/client/src/__tests__/physicsLoader.test.ts
  - apps/client/src/__tests__/physicsRest.test.ts
  - apps/client/src/__tests__/reset.test.ts
  - apps/client/src/__tests__/stageTuning.test.ts
  - apps/client/src/__tests__/stageUp.test.ts
  - apps/client/src/content/manifest.ts
  - apps/client/src/game/gameLoop.ts
  - apps/client/src/game/haptics.ts
  - apps/client/src/game/physicsBoot.ts
  - apps/client/src/game/propsRuntime.ts
  - apps/client/src/game/session.ts
  - apps/client/src/game/stageFx.ts
  - apps/client/src/game/store.ts
  - apps/client/src/holeState.ts
  - apps/client/src/main.tsx
  - apps/client/src/physics/holeBody.ts
  - apps/client/src/physics/physicsTiming.ts
  - apps/client/src/physics/pitControl.ts
  - apps/client/src/physics/propBodies.ts
  - apps/client/src/physics/rapierLoader.ts
  - apps/client/src/physics/wobble.ts
  - apps/client/src/physics/world.ts
  - apps/client/src/physics/worldStatic.ts
  - apps/client/src/scene/CameraRig.tsx
  - apps/client/src/scene/Ground.tsx
  - apps/client/src/scene/Hole.tsx
  - apps/client/src/scene/Props.tsx
  - apps/client/src/scene/cameraConfig.ts
  - apps/client/src/scene/holeShader.ts
  - apps/client/src/scene/propGeometry.ts
  - apps/client/src/styles.css
  - apps/client/src/ui/Hud.tsx
  - apps/client/src/ui/PhysicsReadout.tsx
  - apps/client/src/ui/ScreenRoot.tsx
  - apps/client/src/ui/Title.tsx
  - apps/client/src/ui/format.ts
  - packages/shared/src/__tests__/growth.test.ts
  - packages/shared/src/__tests__/layout.test.ts
  - packages/shared/src/__tests__/physicsConfig.test.ts
  - packages/shared/src/__tests__/stages.test.ts
  - packages/shared/src/__tests__/swallowRules.test.ts
  - packages/shared/src/growth.ts
  - packages/shared/src/index.ts
  - packages/shared/src/layout.ts
  - packages/shared/src/manifest.ts
  - packages/shared/src/physicsConfig.ts
  - packages/shared/src/stages.ts
  - packages/shared/src/swallowRules.ts
  - packages/shared/src/tiers.ts
findings:
  critical: 0
  warning: 6
  info: 5
  total: 11
  necessity: 1
status: issues_found
fix_status: warnings_fixed
fixed: [WR-01, WR-02, WR-03, WR-04, WR-05, WR-06, IN-05]
partly_fixed: [IN-01, IN-02]
not_fixed: [IN-03, IN-04]
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-15
**Depth:** standard
**Files Reviewed:** 61
**Status:** issues_found

## Summary

Reviewed the Phase 2 physics lifecycle (boot, step, pit control, retire, reset), the stage/growth rules in `@gape/shared`, the R3F scene, the HUD/screens and the tests. `eslint` is clean and all 86 client tests pass, so the findings below are things the suite does not exercise.

The core simulation is sound. I traced these and found them correct:

- The fixed-step accumulator and its substep cap.
- The ring interpolation and teleport handling.
- The kinematic ring pose maths.
- `lowestPointY` for box, cylinder and cone.
- The single reset list and its in-place mutation contract.
- The double-score guards (`markGone` before the next scan).
- Radius easing, which is frame-rate independent.
- Event subscription cleanup.

I found no security issues. There is no injection or eval surface, no secret, no untrusted deserialisation, and the DEV tools are gated on `import.meta.env.DEV`.

The defects are mostly at the React/HUD boundary and in robustness:

- Pausing remounts the whole HUD and replays its animations.
- The live region goes silent for repeated goals and replays stale cues on resume.
- The ground may be too small for the Abyss zoom.
- A GLSL edge-order hazard on phone GPUs.
- Partial-failure handling in physics boot.
- A reset test that excludes the very field that would prove bodies were reset.

The user already knows about the rim-lip colour, the reduced-motion rim widening and the hex literals, so I did not repeat them.

## Warnings

### WR-01: Pausing remounts the entire HUD and replays the stage banner, the "+Ns" pop and the bar fill

**Fix status:** fixed in 454c466, cd7369a (ScreenView keeps one fragment shape with the Hud in slot 0; screenRoot.test.tsx)

**File:** `apps/client/src/ui/ScreenRoot.tsx:10-20`
**Issue:** `ScreenView` returns `<Hud/>` as the root element for `playing`, but a fragment `<><Hud/><PauseMenu/></>` for `paused`. React compares the child types at that position (component vs Fragment), so every pause and resume unmounts and remounts `Hud`. Each remount has these effects:

- `StageBanner` renders whenever `stageSeq > 0` (`Hud.tsx:68`) and has `animation: stage-banner 1600ms forwards`. So "Stage up!" flashes again behind the pause scrim and again on resume, for the rest of the round.
- `.hud__extension` (`Hud.tsx:24`) re-floats its "+20s" on every resume.
- The `bar-refill` animation on `.hud__bar-fill` replays.
- The stage chip and timer pop animations replay.

The players see stale celebration cues that never happened. The cause is structural, not CSS.
**Fix:** Keep one stable tree so `Hud` is never unmounted by a pause:
```tsx
function ScreenView({ hud }: { hud: HudSnapshot }) {
  if (hud.screen === 'title') return <Title hud={hud} />;
  if (hud.screen === 'results') return <Results hud={hud} />;
  return (
    <>
      <Hud hud={hud} />
      {hud.screen === 'paused' && <PauseMenu reason={hud.pauseReason} />}
    </>
  );
}
```
A fragment at both positions keeps `Hud` at index 0, so React preserves it. Add a test (or a render-level check) that a `playing` to `paused` to `playing` cycle keeps the same `.hud__stage-banner` DOM node.

### WR-02: Live region is silent for repeated goals and re-announces a stale cue after every resume

**Fix status:** fixed in c0422e9 (lastCue cleared on resume, live-region node keyed by cueKey; format and pause tests)

**File:** `apps/client/src/ui/format.ts:43-53` (`liveMessage`), with `apps/client/src/game/session.ts:51-58` (`noteStageUp`)
**Issue:** `liveMessage` is a pure function of the latest cue, so two behaviours follow:

1. Two consecutive goals both produce the identical string `"Goal reached, plus 20 seconds"`. React does not touch the DOM when the text is unchanged, so a screen reader announces only the first goal of the round. The same holds for any repeated message.
2. While paused, `screen` is `'paused'`, so the message is `''`. On resume it becomes the last cue's text again (`lastCue` and `stageSeq` are never cleared). The player hears "Stage up! Sinkhole" or "Goal reached..." again every time they resume, long after the event.

The a11y contract in the Hud comment ("the polite live region speaks the same text") is not met.
**Fix:** Make the announcement event-based, not state-derived. For example, keep a `liveSeq` or cue id in the snapshot and render `<p key={hud.cueSeq} className="sr-only" aria-live="polite">`, so a remount re-announces exactly once per cue. Return `''` for `screen !== 'playing'` without re-deriving old cues on resume, for example by only emitting when `cueSeq` changed since the previous render. Add a `format` test for "two goals in a row produce two announcements" and "resume does not repeat the last cue".

### WR-03: Ground plane margin does not cover the Abyss view, so the void is visible near map edges

**Fix status:** fixed in 8b9b86a (GROUND_MARGIN derived from viewReach at Abyss: reach about 62, margin 72; cameraConfig tests). Computed, not playtested on a device.

**File:** `apps/client/src/scene/Ground.tsx:10` (`GROUND_MARGIN = 32`), with `apps/client/src/scene/cameraConfig.ts:10-23`
**Issue:** The comment says the margin keeps the ground edge off screen at Abyss zoom. The numbers do not support that:

- At radius 5.2 the short side shows `18 * (5.2/1.5)^0.7 ≈ 43` units. A 19.5:9 phone shows about 93 units on the long side.
- The camera elevation is about 45.6°, so screen-up stretches onto the ground by `1/sin(el) ≈ 1.4`.
- The farthest screen corner is therefore about 54 ground units from the hole (about 46.5 right, about 30 up, rotated 45° onto the axes).
- The ground extends only `68 - 36 = 32` units beyond the farthest hole position, and the hole can reach `|x|,|z| = 36`.

So at Abyss, with the hole anywhere beyond about 14 units from an edge, the `#1a1f2b` background shows past the green plane. The Abyss stage is the payoff stage, and this shows the end of the world there. This is a computed estimate, not a playtest, so confirm on a device.
**Fix:** Derive the margin from the largest view, not a constant. For example:
```ts
// ~0.75 * longest short-side view * aspect cap, plus iso stretch
const MAX_VIEW = viewUnitsForRadius(STAGES[STAGES.length - 1]!.radius);
const GROUND_MARGIN = Math.ceil(MAX_VIEW * 1.6);
```
Or set `GROUND_MARGIN` to about 60 and add a unit test asserting `GROUND_MARGIN >= requiredMargin(maxRadius, maxAspect)`.

### WR-04: Physics boot leaks a half-built world on failure and can leave a started-nothing state after a post-ready throw

**Fix status:** fixed in 409b30f (createPhysics frees the half-built world; physicsBoot tryStart; physicsBootFailure.test.ts)

**File:** `apps/client/src/physics/world.ts:42-55`, `apps/client/src/game/physicsBoot.ts:8-22`
**Issue:**
- `createPhysics` builds a `World` and assigns `state.world` only at the very end. If `createPropBodies` or `settleSleep` throws (a WASM abort, an allocation failure on a low-memory phone), the world is never `free()`d. `loadRapier` caches the engine and `load()` reports `error`, so the retry from the Title button builds a second world, leaking the first one's WASM memory each attempt. This is the memory-pressure scenario the phone target cares about.
- In `load()`, `startRound()` (line 21) runs after the `try`/`catch`. If `resetGame` throws there (it steps the world through `settleSleep`), the promise rejects. `main.tsx` and `Title.tsx` call `void ensurePhysics()` and `void playWhenReady()`, so this is an unhandled rejection. The HUD is left at `physics: 'ready'`, `playPending: false`, still on Title, with no feedback.
- The world is never freed on HMR or teardown (`state` is module-level). That is acceptable in production but leaks per hot reload in DEV.

**Fix:**
```ts
export function createPhysics(R: Rapier): void {
  if (state.world) return;
  const world = new R.World({ x: 0, y: GRAVITY_Y, z: 0 });
  try {
    // ...build ground, walls, ring, props, settleSleep...
    state.world = world;
  } catch (e) {
    world.free();
    throw e;
  }
}
```
In `physicsBoot.load`, wrap the `startRound()` call in the same `try` (or `.catch` it and call `notePhysics('error', false)`), so a failed first round start surfaces the error state instead of an unhandled rejection.

### WR-05: `smoothstep` called with reversed edges in the rim shader (undefined in GLSL)

**Fix status:** fixed in 6590afb (1.0 - smoothstep(0.0, band, ...); holeShader.test.ts)

**File:** `apps/client/src/scene/holeShader.ts:36`
**Issue:** `float rim = smoothstep(0.35 * (1.0 + 1.5 * uPulse), 0.0, abs(d - r));` passes `edge0 > edge1`. The GLSL spec says the result is undefined when `edge0 >= edge1`. Desktop drivers usually produce the intended falling ramp, but this is a phone-first game, and some Mali/Adreno/PowerVR compilers constant-fold or clamp it differently. The failure mode is no rim, a hard rim, or an inverted rim, and it would only show on specific devices, which the desktop test loop will not catch. This is separate from the known "rim widens under reduced motion" item.
**Fix:**
```glsl
float rim = 1.0 - smoothstep(0.0, 0.35 * (1.0 + 1.5 * uPulse), abs(d - r));
```

### WR-06: The reset test excludes body drift, so "reset is identical" is not verified for the physics bodies

**Fix status:** fixed in eac8f98 (expectBodiesReset after each startRound; mutation-checked)

**File:** `apps/client/src/__tests__/reset.test.ts:44`, `:76-90`
**Issue:** `snapshot()` does `delete stats.maxPoseDrift // drift is float noise, not state`, and the `poses` it compares is the seeded render buffer. After a reset, asleep bodies are not re-synced to that buffer (`awake[uid] = 0`, `needsWrite` is false). So if `resetPropBodies` left a body displaced or rotated, for example after a `setTranslation` regression, the buffer would still equal the seed and the test would pass. The three-cycle "identical" assertion therefore proves the HUD, round and pose buffer reset, but not the engine state it claims to. The only drift check is in `physicsRest.test.ts` right after boot, not after a dirtied round.
**Fix:** Keep the exclusion for exact equality, but add an explicit bound after each `startRound()`:
```ts
expect(physicsStats().maxPoseDrift).toBeLessThanOrEqual(0.01);
expect(physicsStats().awake).toBe(0);
```
`dirtyRoundToResults` eats a pebble and flips a tier, so it does move bodies.

## Info

### IN-01: Test-only hooks ship in the production physics module

**Fix status:** partly fixed in a04201c (kickProp, bodyVelocityY, debugTeleport moved to physics/debug.ts; physicsStats stays in world.ts for the DEV readout)

**File:** `apps/client/src/physics/world.ts:157-178`
**Issue:** `kickProp`, `debugTeleport` and `bodyVelocityY` are exported from `world.ts`, which is in the production bundle. `debugTeleport` can move any body, and it is reachable by any future code or devtools-style import. The functions are harmless today, but they widen the surface of the module that owns simulation state. `physicsStats` is also used only by the DEV readout and tests.
**Fix:** Move them to a `physics/debug.ts` that is imported only by tests and the DEV readout (the DEV-gated import keeps it out of the production chunk), or guard with `import.meta.env.DEV`/`VITEST`. `world.ts` is also at the 200-line ESLint ceiling (201 raw lines, 200 after the skip rules), so this move buys headroom.

### IN-02: One magic number defined in several places, with an unchecked coupling to the teleport threshold

**Fix status:** partly fixed in c1362d1 (speedForRadius * MAX_DT < RING_TELEPORT test for every stage); the duplicated 1.5 literals are not deduplicated

**File:** `apps/client/src/holeState.ts:19`, `apps/client/src/scene/cameraConfig.ts:10`, `apps/client/src/scene/holeShader.ts` (`uHoleRadius: 1.5` in `makeHoleUniforms`), `packages/shared/src/stages.ts` (`STAGES[0].radius`)
**Issue:** The starting radius 1.5 is written four times, and `stageTuning.test.ts:15` only asserts that the first equals the second. The camera reference radius and the shader default are not checked, and the speed and view exponents (`SPEED_EXPONENT`, `VIEW_EXPONENT`, both 0.7) rely on a comment saying they match. Also, `RING_TELEPORT = 2` is safe only because `speedForRadius(5.2) * MAX_DT ≈ 1.43`. A faster Abyss or a longer `MAX_DT` silently turns steering into a "placement" that teleports the ring through props (the very case Pitfall 4 describes).
**Fix:** Derive `START_RADIUS` from `STAGES[0].radius`, and `VIEW_RADIUS_REF` and the shader default from it. Add one test asserting `speedForRadius(stageRadius(last)) * MAX_DT < RING_TELEPORT`.

### IN-03: Impossible-state guards on `propPhases.get(uid) === undefined`

**Fix status:** skipped: out of fix scope (necessity finding; removing code is a human scope call)

**File:** `apps/client/src/physics/propBodies.ts:113`, `apps/client/src/physics/world.ts:116`
**Category:** necessity
**Issue:** Both loops guard `phase === undefined || phase === 'gone'`. The `undefined` arm cannot occur. `propPhases` is built from every placed prop at module init (`propsRuntime.ts:11`), keys are only ever overwritten (`set` in `markGone` and `resetProps`, never `delete`), and the bodies array is built from the same `placedProps`, so every body index has an entry. The `phase === 'gone'` half is real. Only the `undefined` half defends against nothing.
**Fix:** Drop the `undefined` check (`if (phase === 'gone') return;`) and note the invariant in `propsRuntime.ts`. It is Info because removal is a scope call.

### IN-04: Two tests assert less than their names say

**Fix status:** skipped: out of fix scope for this pass

**File:** `apps/client/src/__tests__/physicsCarry.test.ts:32`, `packages/shared/src/__tests__/layout.test.ts:45-50`
**Issue:**
- The carry test claims a crate "never pops out", but `expect(maxY).toBeLessThanOrEqual(0.9 + 0.5)` allows the body centre to rise 0.5 above rest, more than half its half-height. A real pop would pass.
- "keeps every prop footprint inside the play area" checks only centres (`Math.abs(p.pos.x) <= halfW`), not `+ radius`. The footprint check is in `manifest.test.ts`, so this one is misleading rather than missing.

**Fix:** Tighten the carry bound to what the physics actually produces (about `0.9 + 0.1`), and make the layout test add `placementRadius` or rename it to "centres".

### IN-05: Stale doc comment on a collision-group constant

**Fix status:** fixed in e4780ad (comment reworded)

**File:** `packages/shared/src/physicsConfig.ts:10`
**Issue:** `GROUP_RIM` is documented as "(arrives with the ring plan)", but the ring has shipped and `RIM_GROUPS` and `holeBody.ts` use it.
**Fix:** Reword to "The hole's rim ring."

---

_Reviewed: 2026-12-15_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
