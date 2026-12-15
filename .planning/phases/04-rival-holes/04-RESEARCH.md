# Phase 4: Rival Holes - Research

**Researched:** 2026-12-15
**Domain:** Multi-hole generalisation of an R3F + Rapier game (shared pure rules, per-hole physics rings, shader cut-outs, cheap AI steering, DOM label overlay)
**Confidence:** HIGH for codebase mapping and physics/shader mechanics (read this session, spiked in the real engine); MEDIUM for AI tuning numbers and phone performance (desktop-measured only)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Holes as a shared model**
- Player and rivals are the same kind of thing: a "hole" with id, position, score, stage and radius, driven by the same shared rules (`stages.ts`, `swallowRules.ts`, `growth.ts`, movement and containment). Rivals differ only in their input source (AI steering instead of the touch stick). — **Reversibility:** costly — scoring, physics, rendering and the round loop all move from "the hole" to "holes".
- Pure rules live in `@gape/shared` (hole-vs-hole swallow test, rival decision logic, tuning validation) with unit tests; the client wires them into physics and rendering.

**Physics and competition (AI-02)**
- Every hole gets its own kinematic rim ring, pit control and ground cut-out, so props fall into whichever hole they drop into. A prop swallowed by a rival is retired exactly like a player-swallowed prop and is gone for everyone; points go to the hole that swallowed it.
- The ground shader cuts out every hole (fixed small maximum, e.g. up to 8 holes via a uniform array).
- The active set (PHY-03 idle-far gating) treats a prop near any hole as active; distant props stay asleep and culled.

**Hole swallows hole (AI-03)**
- A hole is swallowed when it fully fits inside a larger hole: `distance(centres) + r_small <= r_large` (strictly larger radius required, so equal-stage holes never eat each other).
- The swallower gains half the victim's score (rounded) plus a fixed bonus, so eating a rival is worth it but not a shortcut past props.
- A swallowed rival is gone for the rest of the round (no respawn, matching the Phase 1 "no respawn" decision).
- If the player is swallowed, the round ends immediately and the results screen says who swallowed them (e.g. "Swallowed by Rusty!"), keeping the existing results stats.

**Rival behaviour (AI-01, AI-04)**
- Rivals spawn spread across the city (one per quadrant, away from the player's start), all at the Pothole stage, at round start.
- Steering is a simple, cheap state machine evaluated at a low rate (about 5 Hz, staggered across rivals) with smooth per-frame movement in between: seek the best swallowable prop within a sense radius (score per distance), wander when none, flee from a bigger hole that comes near, and chase a smaller hole (including the player) when aggression allows. No pathfinding; holes pass over the ground like the player does.
- Rivals use a seeded RNG so a given round setup is reproducible in tests.
- Rivals obey the same play-bounds containment as the player.

**Tuning (AI-04)**
- One tuning config in shared (`rivals` config: `count`, `aggression` 0..1, `speed` as a factor of the player's speed), validated at startup. Defaults: 3 rivals, aggression 0.5, speed 0.85.
- The config is read at round start, so changing it (code constant, or a DEV-only URL override such as `?rivals=5&aggr=0.8&speed=1`) takes effect on the next round.

**Look and UI**
- Each rival has a distinct rim colour and a short playful name shown on a small label chip that follows it on screen (e.g. Rusty, Gulp, Muncher, Sinkhole, Chomp...). The player's hole keeps its cream rim.
- The HUD is unchanged except a compact rival indicator is allowed if the UI-SPEC wants one; a short toast/banner announces "You swallowed Rusty!" and "Gulp swallowed Chomp" events (reusing the Phase 2 banner/live-region pattern).
- Results screen adds the player's final place among all holes by score (e.g. "2nd of 4"), and the swallowed-by line when relevant.

**Performance**
- Budget test extended: with the default 3 rivals (and a stress case of 6), mean physics step and per-frame AI time stay within the Phase 3 budgets; rivals do not wake the whole city.

**Decided autonomously**
- Player swallowed = round over (not respawn): matches the "no respawn" Phase 1 decision and gives rivals real stakes.
- Half-score transfer on hole swallow: recommended balance between reward and pacing.
- Rivals don't affect the timer or benchmarks; only the player's score counts toward benchmarks.

### Claude's Discretion
- Exact names, rim colours, sense radius, decision rate, flee/chase thresholds, bonus value.
- Whether the "chase smaller hole" behaviour scales with aggression linearly or by threshold.
- How the label chips are projected (HTML overlay vs drei Html vs sprite), as long as it is cheap on phones.

### Deferred Ideas (OUT OF SCOPE)
- Off-screen arrows pointing at nearby bigger rivals.
- Rival difficulty presets surfaced in a settings menu.
- Rival personalities beyond the shared aggression value.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AI-01 | Several rival holes roam the city, seek props they can swallow and grow through stages | Shared `rivalAi.ts` state machine (seek/wander/flee/chase) at 5 Hz, chunk-based prop lookup, `stepHole` reuse for containment, `applyEaten` + `easeRadius` growth reuse, spawn on road intersections |
| AI-02 | Rival holes compete for the same props as the player | Per-hole ring pool, `propOwners` array (which hole a pit prop belongs to), single-pass capture over all holes, points returned per hole id, active set "near any hole" |
| AI-03 | A larger hole can swallow a smaller hole that fits inside it (player or rival) | Shared `resolveHoleSwallows` (smallest-victim-first, smallest-container, half score + bonus), frame ordering, `'swallowed'` round end reason, swallowed-by line, place ranking |
| AI-04 | Rival behaviour is tunable (count, aggression, speed) and runs cheaply on a phone | Shared `RivalConfig` + `assertRivalConfig`/`sanitizeRivalConfig`, config read at spawn, DEV-only URL override, measured ring cost, budget test extension |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Source: `/root/gape/.claude/CLAUDE.md` (read this session). Treated as locked.

- Stay on the existing R3F + three + `@gape/shared` architecture; game rules stay pure and testable in `packages/shared` so multiplayer can reuse them later.
- ESLint structural gates: `max-lines` 200 (skip blank and comments), `max-params` 3, `complexity` 12, plus `max-lines-per-function` 20, `max-statements` 15, `max-depth` 2. Errors in `packages/shared/src/**` (non-test), warnings in `apps/**/src/**`, relaxed in tests. [VERIFIED: /root/gape/eslint.config.mjs:5-12,32-47]
- 80% coverage thresholds (lines, functions, branches, statements) in `packages/shared`. [VERIFIED: /root/gape/packages/shared/vitest.config.ts]
- Named exports only; `packages/shared/src/index.ts` must re-export every new shared module (`export * from './x.js';`); shared and server use explicit `.js` extensions, client omits them.
- Pure logic does not throw (returns clamped or discriminated values); startup invariants throw synchronously; invalid external input degrades with `console.warn`.
- Per-frame state lives in mutable singletons mutated in `useFrame`/the game loop, never React state; UI state flows through `game/store.ts` (`useSyncExternalStore`).
- No per-frame logging; no `try`/`catch` in current source; `import type` for type-only imports; `noUncheckedIndexedAccess` on (index reads are `T | undefined`).
- Max 3 parameters: pass an options object (`StepCtx`-style) above that. Keep functions under about 20 lines.

## Summary

The codebase was written with this phase in mind, so most of the cost is in about eight places that still assume exactly one hole. The shape that needs the least churn: keep `holeState` as hole id 0 (the player) and add rivals as plain `Hole` records beside it; make `HoleView` carry an `id`; make `stepPhysics` take an array of views and return points **per hole id** (a number array, so the existing test helper that sums `for (const points of stepPhysics(...))` keeps working); add one `propOwners` array so every prop in a pit knows which hole it belongs to; and replace the single ring with a pool of rings indexed by hole id. `holeBody.ts` already has no module state ("so Phase 4 can create one per hole"), so the pool is a thin wrapper. `pitControl.ts` and `world.ts` are where hidden single-hole state lives (`lastHole`, `ringAt`, `state.ring`).

Three facts were measured or read in the real engine this session. (1) Eight moving kinematic rings in a 902-prop world with every prop asleep cost 0.55 ms mean per `world.step()` against 0.27 ms for one ring (about 0.04 ms per extra ring on this desktop), so rim rings are not the performance risk; the risk is the awake-prop count when rivals chew through the city. (2) `RigidBody.setEnabled(false/true)` works on a kinematic ring with its 32 colliders and a re-enabled ring can be placed and moved normally, so spare ring slots can be pooled and disabled instead of destroyed (stable handles, no per-round creation). (3) three 0.184 supports `vec4[]`/`vec3[]` uniform arrays of `Vector4`/`Color` objects in a `ShaderMaterial` (the uniform setter flattens objects with `toArray`), so the cut-out is a fixed-bound loop over a `uniform vec4 uHoles[8]` plus `uniform vec3 uRims[8]`. Sorting the render list by ascending radius on the CPU and painting in order gives the UI-SPEC "cut-out wins" overlap rule for free.

Rival AI is cheap by construction: a decision per rival at 5 Hz reads the roughly 9 chunks (about 14.75 units each, contiguous uid ranges) overlapping its sense circle, about 100 to 200 props, and picks the best `points / (distance + 1)` among props its stage allows. Everything between decisions is `stepHole` with a goal direction. Hole-vs-hole resolution is a pure function in shared with an explicit order (smallest victim first, eaten by the smallest strictly-larger hole that contains it, gain computed from the victim's score at that moment), run after props are scored and before benchmarks. The UI-SPEC (`04-UI-SPEC.md`, draft, produced by the UI researcher) already fixes names, rim colours, chip behaviour, toast copy and the HTML-overlay decision; this research is consistent with it and adds the engineering for it.

**Primary recommendation:** Keep `holeState` as hole 0; introduce `HoleView.id`, a ring pool, `propOwners`, and a single-pass any-hole capture/active-set; put swallow resolution, tuning validation, AI decision, spawn picking and standings in new pure shared modules; build one shader loop over a radius-sorted render list; drive chips with a once-per-frame DOM transform writer after `CameraRig`; and add a vitest setup file that sets rivals to 0 so existing tests stay deterministic.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Hole-vs-hole swallow rule, gain, ordering, standings | `@gape/shared` (pure) | — | Pure rule, reusable by a future server; needs the 80% coverage gate |
| Rival tuning config, validation, URL sanitising | `@gape/shared` (types, validation) | Client (reads `location.search`, DEV gate) | Shared tsconfig has `"types": []`: no `URLSearchParams`/DOM there, so only the number-level parsing is shared |
| Rival decision logic (utility, flee, chase, wander, schedule) | `@gape/shared` (pure) | Client (prop lookup, applies result) | Deterministic given an injected RNG and plain data |
| Spawn point selection | `@gape/shared` (pure) | Client (passes city intersections) | Pure geometry over `CITY.zones` |
| Prop lookup for AI | Client `game/` | `@gape/shared` (chunk grid math) | Needs live prop phases and the pose buffer, which are client singletons |
| Hole registry, rival movement, growth easing | Client `game/` (simulation) | — | Same mutable-singleton pattern as `holeState` |
| Rim rings, pit ownership, scoring per hole | Client `physics/` | — | Rapier objects and per-body control live there already |
| Ground cut-out of N holes, lip meshes | Client `scene/` (render) | — | Shader and R3F components |
| Name chips (projection, clamp, visibility) | Browser DOM overlay (z 15) | Client `scene/` (frame driver) | UI-SPEC A2: HTML overlay, transform-only writes, no React per frame |
| Toasts, live region, Results lines | Browser DOM (React via store) | Client `game/` (events into store) | Existing banner/live-region pattern |
| Round end when player swallowed | Client `game/session.ts` | `@gape/shared` `round.ts` (reason type) | `session.ts` is the only module that changes round status |

## Standard Stack

### Core

No new runtime dependencies. Everything is built from what is installed.

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| three | 0.184.0 | `ShaderMaterial` with `vec4[]`/`vec3[]` uniform arrays; `Vector3.project` for chips | Already the renderer; uniform array flattening confirmed in source [VERIFIED: apps/client/node_modules/three/package.json version 0.184.0; apps/client/node_modules/three/src/renderers/webgl/WebGLUniforms.js:74-102,708-716,926-927] |
| @dimforge/rapier3d-compat | 0.21.0 | Kinematic ring per hole, `setEnabled` pooling | Already the engine [VERIFIED: apps/client/node_modules/@dimforge/rapier3d-compat/package.json "version": "0.21.0"; dist/dynamics/rigid_body.d.ts:422 `setEnabled(enabled: boolean): void;`] |
| @react-three/fiber | 9.6.1 | `useFrame` ordering: simulation at priority -1, then scene callbacks in mount order | Already the app shell [CITED: apps/client/src/scene/Scene.tsx:15] |
| @gape/shared | workspace | New pure modules (holes, rivals, rivalAi, rivalSpawn) | Project rule: rules in shared |
| vitest | 4.1.9 | Unit and node-env physics integration tests | Already the test runner (35 client files, 290 tests green in about 9 s this session) |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `mulberry32` (in `@gape/shared` `layout.ts`) | n/a | Seeded RNG for rival wander and utility jitter | Every random choice in the AI; never `Math.random` |
| `chunkGrid` / `chunkOf` (`city/chunks.ts`) | n/a | Prop lookup by chunk | AI sense query |
| `stepHole`, `clampToBounds` (`movement.ts`) | n/a | Rival movement and containment (feed the steering direction as `stickDir`) | Every rival frame |
| `applyEaten`, `easeRadius`, `stageRadius`, `stageAllows` | n/a | Growth for rivals, identical to the player | Every scored prop and every frame |
| `fitsInHole` (`footprint.ts`) | n/a | The swallow containment test `dist2(centers) + obj.r <= hole.r` | Hole-vs-hole rule [VERIFIED: packages/shared/src/footprint.ts:11-13] |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| DOM overlay chips (recommended, and fixed by UI-SPEC A2) | drei `<Html>` | Each `Html` creates its own React root/portal and its own per-frame projection and style write; heavier on phones and not needed for at most 7 chips |
| DOM overlay chips | three `Sprite` with canvas text | Adds draw calls, texture memory, blurry text; UI-SPEC wants crisp DOM text |
| One `<mesh>` torus lip per hole slot (recommended) | One `InstancedMesh` with `instanceColor` | Saves at most 3 to 6 draw calls of 576 triangles; needs the instance-colour-before-first-compile care Props already needed. Use only if the stress case shows draw-call cost |
| One fixed-bound shader loop over a sorted list | Separate meshes per hole cut-out | A shader loop keeps the ground one draw call and gives cut-out-wins ordering for free |

**Installation:** none. **Package Legitimacy:** no external package is added in this phase.

**Version verification:** versions above were read from the installed `package.json` files this session; nothing is installed or upgraded.

## Package Legitimacy Audit

No new external packages are recommended; the audit is empty by design.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | No install step in this phase |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
                         stepGame(rawDt)   [priority -1, only while status === 'running']
                                  |
   touch/keys --> movePlayer ------+------------------------------+
                                  |                               |
                 stepRivals(dt):  decide (5 Hz, staggered) --> goal dir
                   brains --> stepHole(pos, {stickDir}, speed*cfg.speed) --> clamped to PLAY_BOUNDS
                                  |
                       easeAll(dt): growth.radius -> stageRadius(tier)   (player + rivals, same fn)
                                  |
                  buildViews(alive holes, id order, reused objects)
                                  |
   +------------------ stepPhysics(views) ---------------------------------+
   |  syncRings (per id)  -> beginVisits -> updatePhases(all holes, one pass)|
   |     rest prop: captured by nearest allowing hole? -> pit, propOwners[uid]=id
   |     pit prop : leaves owner only (nextPhase vs owner) ; too-big under any hole -> wobble
   |  runSteps: ring interpolation per id, controlPit(uid, hv[owner]) , world.step()
   |  syncPoses -> scoreFallen -> retireAll   ==> points[hole id]            |
   +------------------------------------------------------------------------+
                                  |
              for id: growth = applyEaten(growth, points[id])      (props scored first)
                                  |
        resolveHoleSwallows(alive holes)  --> events [{killer, victim, gain}] in resolution order
              apply: killer growth += gain ; victim.alive = false ; ring off ; pit props -> killer
              queue toast/haptic ; victim == player ? endBySwallow(killerName)
                                  |
              applyBenchmarks (player score only) -> noteStageUp -> tickRound -> publishHud
                                  |
        render frame:  Ground (uHoles sorted by radius) | Holes lips | RivalLabels driver (after CameraRig)
```

### Recommended Project Structure

```
packages/shared/src/
├── holes.ts          # HoleCore, strict-larger containment, swallowGain, resolveHoleSwallows, standings
├── rivals.ts         # RivalConfig, DEFAULT_RIVAL_CONFIG, MAX_RIVALS=7, MAX_HOLES=8, assert/sanitize, AI constants
├── rivalAi.ts        # decide(), steering goal types, decision schedule (pure, injected rng)
├── rivalSpawn.ts     # pickSpawnPoints(intersections, count, avoid) (pure)
├── round.ts          # + 'swallowed' in RoundEndReason
└── city/chunks.ts    # + chunkSpan(grid, x, z, radius) helper (cols/rows range)
apps/client/src/
├── holeState.ts      # HoleState gains id: 0, alive: true (still THE player; holes[0])
├── game/
│   ├── holes.ts          # registry: holes[] (holeState first), alive list, views pool, spawn/clear rivals
│   ├── rivalSystem.ts    # stepRivals(dt): decisions, steering, movement, easing; AI timing hook
│   ├── rivalSense.ts     # best-prop lookup via chunks (uses propPhases, poses, precomputed uid info)
│   ├── holeSwallow.ts    # apply swallow events, toasts, haptics, round end, pit-prop reassignment
│   ├── rivalTuning.ts    # current config, setRivalConfig, DEV URL override (dev flag injected)
│   └── propsRuntime.ts   # + propOwners Int8Array, uid info arrays (points, class rank)
├── physics/
│   ├── rings.ts          # ring pool: ensure(n), place, move, enable/disable per hole id
│   ├── capture.ts        # per-prop any-hole decision (capture/owner/resists), keeps phaseDecision per-view
│   ├── world.ts          # state.rings[], ringAt[], stepPhysics(views), resetPhysics(starts)
│   ├── propBodies.ts     # HoleView.id; updatePhases/scoreFallen use capture.ts
│   ├── pitControl.ts     # lastHole per id; controlPit takes owner's velocity; retireAll multi-hole
│   └── activeSet.ts      # isIdleFar (per view, unchanged) + isIdleFarAll(views)
├── scene/
│   ├── holeShader.ts     # uHoles/uRims arrays, one loop
│   ├── Ground.tsx        # writes the sorted render list
│   ├── Hole.tsx          # Holes: MAX_HOLES lip meshes, hidden when unused
│   ├── chipProjection.ts # pure projection/clamp/visibility math
│   └── RivalLabelDriver.tsx  # useFrame after CameraRig: writes chip transforms
├── ui/RivalLabels.tsx    # fixed layer with pre-created chips (React only on roster change)
└── content/rivals.ts     # names (colours live in scene/palette.ts RIVAL_RIM_COLORS per UI-SPEC)
```

### Pattern 1: Hole 0 is `holeState`; rivals are plain records

**What:** `holeState` already holds `pos` and `growth` and is mutated directly by about a dozen tests (`holeState.pos = {...}`). Keep it as the player and hole id 0. Rivals are `Hole` objects `{ id, name, color, pos, growth, alive }`; `holes` is `[holeState, ...rivals]`. Shared functions accept `HoleCore { id; pos; growth; alive }`, which `holeState` satisfies once it gets `id: 0` and `alive: true`.
**When to use:** Every place that today reads `holeState.pos/growth` for "the" hole and must become "every hole": views, shader list, lips, swallow resolution. Camera, input, benchmarks and HUD stay on `holeState`.
**Why:** about 15 source files and about a dozen test files reference `holeState`, `stepPhysics` or `HoleView` [VERIFIED: grep this session]; aliasing keeps all of them untouched.

```ts
// packages/shared/src/holes.ts  (new; shape only, values below are NEW design values, not repo constants)
import type { GrowthState } from './growth.js';
import type { Vec2 } from './vec2.js';

/** What the shared rules need to know about any hole. */
export interface HoleCore {
  id: number;
  pos: Vec2;
  growth: GrowthState;
  alive: boolean;
}
```

### Pattern 2: `HoleView.id` + per-hole points array (minimal test churn)

**What:** `HoleView` gains `id: number`. `stepPhysics(views: readonly HoleView[])` returns a reused `number[]` indexed by hole id (points scored this frame), zero for holes that scored nothing. Today it returns one entry per swallowed prop and tests sum it [VERIFIED: apps/client/src/__tests__/physicsKit.ts `for (const points of stepPhysics({ dt: FRAME, ...view })) total += points;`]. Summing a per-hole array gives the same total, so only the helper's call changes (`[{ id: 0, dt: FRAME, ...view }]`). `applyEaten(growth, sum)` is equivalent to applying each prop in turn (score is a sum; `tier = max(tier, stageForScore(score))` is monotonic) [VERIFIED: packages/shared/src/growth.ts:19-22].

### Pattern 3: One prop pass over all holes (capture + ownership)

**What:** Do not run `updatePhases` once per hole: `stepProp` zeroes `wobbleT` whenever a prop is not resisting *relative to the view it was given*, so a second pass for another hole would erase a wobble clock the first pass started. Instead one loop over props, skipped only when idle-far from **every** hole, evaluates all holes:
- rest prop: among holes where `stageAllows(tier, class)` and `dist < radius`, the nearest wins (ties: lower id, so the player wins a dead heat); set phase `pit`, `propOwners[uid] = id`, `wobbleT[uid] = 0`.
- rest prop under a hole that does not allow it and no hole captured it: wobble (the existing rule), clock reset only when no hole resists it.
- pit prop: evaluate `nextPhase` against its **owner only**; on leaving, owner becomes -1.
**Scoring:** `scoreFallen` and `retireLost` add the prop's points to `points[propOwners[uid]]`.

```ts
// apps/client/src/physics/capture.ts  (sketch; reuses existing shared rules)
// For a rest prop: pick the capturing hole among views; reuse nextPhase's rest branch per view.
export function capturingView(pb: PropBodies, uid: number, views: readonly HoleView[]): HoleView | null {
  let best: HoleView | null = null;
  let bestDist = Infinity;
  for (const v of views) {
    const input = phaseInput(pb, uid, v); // existing helper, hoisted to read the body pose once
    if (nextPhase(input) === 'pit' && input.dist < bestDist) { best = v; bestDist = input.dist; }
  }
  return best;
}
```

### Pattern 4: Ring pool indexed by hole id

**What:** `state.rings: HoleBody[]`, `state.ringAt: {x,z}[]`. Slot 0 is created at boot as today. `ensureRings(n)` (needs the `Rapier` handle stored in state at `createPhysics`) creates missing slots on demand when a round with more rivals starts. Unused or dead slots are `body.setEnabled(false)`; used slots are enabled, resized, and **placed** (`placeHoleBody`, not moved, so there is no teleport sweep) at the spawn. [VERIFIED: spike this session, enabled false then true, then placed/moved, translation read back `{"x":11,"y":0,"z":5}`.]
**Measured cost:** 600 steps, 902 props asleep, moving rings: 1 ring 0.27 ms mean / 0.44 ms p95; 4 rings 0.42 / 0.64; 8 rings 0.55 / 0.83 [VERIFIED: throwaway spike in apps/client, run this session and deleted; desktop].
**Ring-ring interaction:** `RIM_GROUPS = interactionGroups(GROUP_RIM, GROUP_PROP)` meets props only, so rings never collide with each other and rest props (`REST_GROUPS` = prop+ground) never meet any ring [VERIFIED: packages/shared/src/physicsConfig.ts:31-37]. Only pit props (`PIT_GROUPS` meets prop+rim) touch rings, and a pit prop meets **every** ring; that only matters if two holes partially overlap a falling prop (rare, accept).

### Pattern 5: Multi-cutout shader with a radius-sorted render list

**What:** Replace the single-hole uniforms with `uniform vec4 uHoles[MAX_HOLES]` (x, z, radius, pulse), `uniform vec3 uRims[MAX_HOLES]`, `uniform int uHoleCount`. The loop repaints the running colour once per hole in ascending radius, so a larger hole's interior and rim overwrite any smaller hole's rim inside it (UI-SPEC "cut-out wins") and a swallowed hole is simply absent from the list.
**CPU side:** one function (called once per frame from the game loop end, so Ground, lips and chips read the same list) fills a reused list of alive holes sorted ascending by `growth.radius` (insertion sort of at most 8). `Hole.tsx` sets `mesh.renderOrder = LIP_ORDER + rank` so bigger lips draw over smaller (`LIP_ORDER = 10` today [VERIFIED: apps/client/src/scene/Hole.tsx:16]).
**three side:** `uniforms.uHoles = { value: Array.from({ length: MAX_HOLES }, () => new Vector4()) }`, `uRims` with `Color` objects; update with `value[i].set(...)` each frame (arrays of objects are flattened by `toArray` [VERIFIED: three WebGLUniforms.js flatten]). Interpolate `MAX_HOLES` into the shader string from the shared constant, so the validator cap and the shader array can never disagree.

```glsl
// Inside the fragment shader: the existing per-pixel maths moved into a function; text of the rim/outline lines is kept.
vec3 paintHole(vec3 under, vec4 h, vec3 rim) { /* d = distance(vWorldXZ, h.xy); r = max(h.z, 0.0001); uPulse -> h.w ... */ }
void main() {
  vec3 col = vColor;
  for (int i = 0; i < MAX_HOLES; i++) {
    if (i >= uHoleCount) break;
    col = paintHole(col, uHoles[i], uRims[i]);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
```

The existing `holeShader.test.ts` asserts literal substrings of the fragment source (the rim ramp `1.0 - smoothstep(0.0, 0.35 * (1.0 + 1.5 * uPulse * uRimWiden), abs(d - r))`, `mix(uRimColor, vec3(1.0), 0.5 * uPulse)`, the outline `step(r, d)` line and `uHoleColor` outline mix) and the uniform names `uRimColor`/`uHoleColor` [VERIFIED: apps/client/src/__tests__/holeShader.test.ts:17-47]. Those tests must be updated in the same plan as the shader (rewrite the assertions against the per-hole function and the new uniforms; keep the smoothstep edge-order and outline-thickness checks, which are about numbers, not names).

### Pattern 6: Rival steering as a staggered state machine

**What:** each rival owns a brain `{ mode, goal, nextAt, rng }`. The AI clock is an accumulator of the clamped `dt`s inside `stepRivals` (so pause freezes it and tests control it). Rival `k` of `n` first decides at `k / n * DECISION_INTERVAL`, then every `DECISION_INTERVAL` (0.2 s). Between decisions: `dir = normalize(goal - pos)` (zero when within a small arrive epsilon) passed as `stickDir` into the existing `stepHole` with `speed = speedForRadius(radius) * cfg.speed`, so containment and the "unit direction" contract are the player's, unchanged.
**Priority at a decision:** (1) flee the nearest strictly-larger alive hole closer than `threat.radius + FLEE_BUFFER`; (2) otherwise compare two utilities: best prop `points / (dist + 1)` (jittered by `0.9 + 0.2 * rng()`) versus the nearest strictly-smaller hole `aggression * (BONUS + round(score / 2)) / (dist + 1)`; take the larger; (3) wander when neither exists (random heading, distance 12 to 24, clamped to bounds).
**Aggression:** linear in the chase utility (0 never chases, 1 chases whenever it beats the best prop), chosen because it is deterministic and unit-testable, with no extra rng draw per decision.
**Edge trap:** a flee goal directly away from a threat can point into a wall (play bounds clamp the position). When the clamped goal differs from the intended point, rotate the flee direction 90 degrees toward the map centre. Cover this with a pure unit test.

### Pattern 7: Chunk-based prop lookup

**What:** `CITY.chunks` is a contiguous uid range per chunk (`first`, `count`) on a 64-cell grid of 14.75-unit cells [VERIFIED: ran a script against `packages/shared/dist` this session: `chunks 64 size 14.75`]. Add `chunkSpan(grid, x, z, r)` returning column/row ranges clamped to the grid, then loop those cells. For each uid in a cell: skip unless `propPhases.get(uid) === 'rest'`; allowed iff `classRank <= STAGES[tier].maxClassRank` (precompute `propPoints: Uint16Array` and `propRank: Uint8Array` once at module init from `MANIFEST` and `placedProps`); distance from the live pose buffer (`poses[uid * POSE_STRIDE]`, not the seeded position, so a shoved prop is found where it is). Sense radius: `SENSE_BASE + SENSE_PER_RADIUS * radius` (recommended 10 + 3 x radius: 14.5 at Pothole, about 3 x 3 chunks, about 100 to 200 props; 25.6 at Abyss).
**Cost estimate:** 3 rivals x 5 Hz x about 150 props = about 2,250 prop evaluations per second, each a few typed-array reads. [ASSUMED: arithmetic estimate; measured by the AI timing assertion in the budget test.]

### Pattern 8: Hole-vs-hole resolution (pure, ordered)

```ts
// packages/shared/src/holes.ts  (new). fitsInHole(hole, obj) is the existing rule: dist2(centers) + obj.r <= hole.r
export function resolveHoleSwallows(holes: readonly HoleCore[]): HoleSwallow[] {
  const order = holes.filter((h) => h.alive).sort(bySizeThenId); // ascending growth.radius, then id
  const score = new Map(order.map((h) => [h.id, h.growth.score]));
  const gone = new Set<number>();
  const events: HoleSwallow[] = [];
  order.forEach((small, i) => {
    const big = smallestContainer(small, order.slice(i + 1), gone); // strictly larger radius + fitsInHole
    if (big === null) return;
    const gain = swallowGain(score.get(small.id) ?? 0); // Math.round(score / 2) + HOLE_SWALLOW_BONUS
    score.set(big.id, (score.get(big.id) ?? 0) + gain);
    gone.add(small.id);
    events.push({ killer: big.id, victim: small.id, gain });
  });
  return events;
}
```

Why this order: containment is transitive for strictly nested radii (if C fits in B and B fits in A then C fits in A), so when several holes are nested on one frame there are two plausible outcomes. Smallest-victim-first with "eaten by the smallest container" makes scores flow upward (C into B, then B plus C's share into A), is independent of array order, and applies to the player (id 0) exactly like a rival. Tie-break by id only for equal radii, which never swallow each other anyway (strict `>`).
Apply events in returned order: `applyEaten(killer.growth, gain)`, mark victim `alive = false` (its `growth` stays frozen: UI-SPEC says a swallowed rival's score is frozen for ranking).

### Pattern 9: Pit props of a swallowed hole go to the swallower

On a kill, scan `propOwners` once (about 902 reads; at most 7 kills per round) and reassign victim-owned pit props to the killer. The victim fits fully inside the killer's opening, so those props are still inside the killer's opening and stay `pit`; the killer's ring is the one that contains them. Without this, props the victim was mid-swallowing would fall free (a pit prop meets no ground) until `KILL_Y` retires them with no owner. Then disable the victim's ring slot.

### Pattern 10: Chip overlay driven once per frame

**What:** a fixed layer `div.rival-labels` (z 15, `pointer-events: none`, `aria-hidden`) holds pre-created chips (React renders them only when the roster changes). A driver component placed **after** `<CameraRig />` in `Scene.tsx` runs `useFrame` and writes `style.transform` for visible chips, no React state. Same-priority `useFrame` callbacks run in mount order and `CameraRig` calls `camera.updateMatrixWorld()` inside `updateVisibleChunks` [VERIFIED: apps/client/src/scene/propCulling.ts:66-68], so matrices are current for that frame.
**Projection:** `Vector3.project(camera)` for the centre and for the rim-top ground point; px = (ndc * 0.5 + 0.5) * canvas size. Write only when the rounded pixel position changed. Cost: at most 7 projections and 7 conditional style writes per frame, no WebGL work, no allocation if scratch vectors are module-level (the existing pattern in `CameraRig.tsx`).
**Toasts for off-screen events:** UI-SPEC says rival-vs-rival toasts only fire when the victim was at least partly on screen. Have the driver record `onScreen[holeId]` each frame (1-frame lag is fine) and let `holeSwallow.ts` read it.

### Anti-Patterns to Avoid

- **A second `updatePhases` pass per hole:** breaks wobble clocks and double-counts visits (see Pitfall 2).
- **Giving rivals a different movement or growth code path:** use `stepHole`, `applyEaten`, `easeRadius`; the locked decision is "same shared rules".
- **Spawning rival rings every round:** pool and enable/disable; creation churns handles the reset tests compare.
- **Storing owner in `propPhases`:** that Map is `Map<number, PropPhase>` read by culling and tests; keep `propOwners` a separate typed array.
- **Using `Math.random`, `performance.now` or wall time in AI decisions:** breaks reproducibility and pause behaviour.
- **Copying the sign of `fwd` from `viewReach` for chip placement:** see Pitfall 11.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Hole containment | A new distance formula | `fitsInHole` from `footprint.ts` plus a strict radius check | Same rule the props use; "what is drawn is what scores" |
| Rival movement and bounds | Own integrator and clamp | `stepHole(pos, { keyDir: {x:0,z:0}, target: null, stickDir }, { speed, dt, bounds })` | Identical containment to the player; `stickDir` wins and is normalised |
| Rival growth | Separate score/tier logic | `applyEaten`, `easeRadius`, `stageRadius`, `stageForScore` | Locked decision: same stage tables |
| Seeded randomness | New PRNG | `mulberry32` in `layout.ts` | Already tested and used by the city generator |
| Spatial index for props | A new grid/quadtree | `chunkGrid`/`chunkOf` and the chunk uid ranges | Chunks are already built, contiguous and tested |
| Ring body | New collider layout | `createHoleBody`/`resizeHoleBody`/`moveHoleBody`/`placeHoleBody` | Written with no module state precisely for this |
| Banner/live-region | New announcement mechanism | Phase 2 `stageSeq`/`lastCue`/`cueKey`/`liveMessage` pattern | UI-SPEC extends it; `cueKey` must include `eventSeq` |
| Haptics | Direct `navigator.vibrate` | `buzz(ms)` in `game/haptics.ts` | Already guards iOS |
| Colour contrast checks | New helper | `contrastRatio` in `scene/palette.ts` | UI-SPEC asks for tests built on it |
| Label projection | drei `Html`, sprites | `Vector3.project` + DOM transform | See Alternatives |
| Ordinals ("2nd") | Ad hoc string slicing | One pure `ordinal(n)` in `ui/format.ts` | UI-SPEC lists it as a unit-tested helper |

**Key insight:** this phase is almost entirely recombination. Anything that looks new (movement, growth, containment, ranking by score) already exists as a pure function; the new code is registries, loops and glue plus three genuinely new pure modules (swallow resolution, decision, spawn).

## Common Pitfalls

### Pitfall 1: Hidden single-hole module state
**What goes wrong:** rivals jitter, teleport or carry nothing, or Play Again leaves stale state.
**Why:** `pitControl.ts` keeps one `lastHole`, `world.ts` keeps one `ring` and `ringAt`, `buildWorld` creates the ring at `START_RADIUS`, `resetPhysics` takes one `{x,z,radius}`, `physicsStats(props, ring)` reports one ring.
**How to avoid:** arrays indexed by hole id for `lastHole` and `ringAt`; `resetPitControl` clears all; `resetPhysics(starts)`; keep `ringRadius/ringX/ringZ` in `physicsStats` as ring 0 (tests read them) and add a ring count.
**Warning signs:** a rival's pit props are not carried when it moves (velocity measured against the wrong hole).

### Pitfall 2: Per-hole passes corrupt wobble and visit counts
**What goes wrong:** a too-big prop under hole A stops wobbling as soon as hole B's pass runs.
**Why:** `stepProp` sets `wobbleT[uid] = 0` when not resisting for the view it is given; `isIdleFar` returns false while `wobbleT !== 0`.
**How to avoid:** single pass, `isIdleFarAll(pb, uid, views)` true only when quiet **and** far from every hole. Keep `isIdleFar(pb, uid, view)` exported with identical semantics (tests call it), split into `isQuiet` + far check.

### Pitfall 3: Ownership leaks
**What goes wrong:** points credited to the wrong hole, or never; props fall forever when a hole is swallowed.
**How to avoid:** `propOwners` set on rest to pit, cleared on pit to rest and on reset (`resetProps`), reassigned to the killer on a kill; `retireLost` and `scoreFallen` credit `propOwners[uid]`, falling back to no credit when -1. Test: two holes over one prop, exactly one scores; kill with pit props in flight.

### Pitfall 4: Frame ordering
**What goes wrong:** a hole scores a prop on the same frame it is swallowed and the points vanish, or the player ends the round on a benchmark frame inconsistently.
**How to avoid:** the order in the diagram: move, rivals, ease, physics and scoring, hole-vs-hole, benchmarks, stage-up, tick. Views are built before physics from alive holes; a hole killed this frame leaves the view list next frame; its ring is disabled in the kill handler. `endRound` makes later `tickRound`/benchmark calls no-ops because they check `status === 'running'` [VERIFIED: packages/shared/src/round.ts:46-48,80-82].

### Pitfall 5: Determinism claims that cannot hold
**What goes wrong:** a test asserts exact rival positions after N frames and flakes.
**Why:** the AI is deterministic given inputs, but rival decisions read the physics world's prop phases and poses, and Rapier state carries over across `resetGame` within a file (bodies are reused).
**How to avoid:** test determinism at the pure level (same seed, same fake world, same decisions) and assert **properties** in integration (moved at least X, scored at least 1, stayed in bounds). Use a constant `RIVAL_SEED` (no epoch mixing) so pure-level reproducibility is trivial.

### Pitfall 6: Existing tests suddenly face rivals
**What goes wrong:** `stepGame`-driven tests (`physicsHole`, `reset`, `pause`, `stageUp`, `session`, `stageTuning`, `benchmark`, `stickState`, `physicsGating`, `physicsRest`, `physicsBootFailure`) get rivals that eat their isolated prop, change `remaining()`, or even swallow the player.
**How to avoid:** (a) spawn rivals in `startRound()` only (after `resetGame()`); `resetGame` and `toTitle` leave zero rivals, so every `resetGame`-only test and the Title scene are unaffected; (b) add a vitest setup file that sets the rival count to 0, and have rival tests opt in with `setRivalConfig`. `apps/client/vite.config.ts` has no `test` block today, so add `test: { setupFiles: [...] }` (import `defineConfig` from `vitest/config`; `**/*.config.*` is ignored by ESLint [VERIFIED: eslint.config.mjs ignores]).

### Pitfall 7: Client tests read `@gape/shared` from `dist`
**What goes wrong:** client tests fail or pass against stale shared code after editing `packages/shared/src`.
**Why:** `@gape/shared` resolves to `./dist/index.js` [VERIFIED: packages/shared/package.json exports]; turbo `test` has `dependsOn: ["^build"]` [VERIFIED: turbo.json], a filtered `pnpm --filter @gape/client test` does not.
**How to avoid:** every quick command that runs client tests after a shared edit starts with `pnpm --filter @gape/shared build`, or use root `pnpm test`.

### Pitfall 8: ESLint gates bite the obvious implementation
**What goes wrong:** lint errors in `packages/shared` (errors there, warnings in client).
**How to avoid:** `max-depth 2` (no for-if-if nesting; use early `continue` and helpers), `max-params 3` (ctx objects), 20 lines per function, 15 statements, complexity 12, 200 effective lines per file. Near-limit files today: `world.ts` (174 total lines), `propBodies.ts` (180), `session.ts` (189), `physicsConfig.ts`. Plan the splits up front (`rings.ts`, `capture.ts`, `holeSwallow.ts`, event/standings state out of `session.ts`). `swallowRules.ts` has little headroom (155 lines), so do not add multi-hole rules there; put them in `holes.ts`.

### Pitfall 9: Simulation tests need longer timeouts and one boot
**What goes wrong:** vitest's default 5 s timeout kills a 30-simulated-second round.
**How to avoid:** follow `physicsBudget.test.ts` (`beforeAll(bootPhysics)`, explicit `30_000` timeout, `resetGame()` per case). Rapier is built once per test file (`createPhysics` is idempotent); `vi.mock` applies to the whole file, so the failure-mode tests live in their own files (existing pattern).

### Pitfall 10: Shader edge cases
**What goes wrong:** garbage cut-outs from unused uniform slots, or a loop that fails to compile on a phone.
**How to avoid:** always gate with `uHoleCount` and `break`; clamp the count to `MAX_HOLES` in code, not only in config; keep the existing rule "smoothstep edges ascending, never a literal `0.0` upper edge" (a test enforces it); keep `#include <tonemapping_fragment>` and `<colorspace_fragment>` last. Dynamic indexing of a uniform array by a loop index is valid in GLSL ES 3.00; three 0.184 renders with WebGL2 only. [ASSUMED: all target phones expose WebGL2; the app already requires a working WebGL context via `canUseWebGL`.]

### Pitfall 11: Chip anchor direction
**What goes wrong:** chips sit below the hole instead of above, or drift at different stages.
**Why:** `viewReach` computes `fwd = { x: x / flat, z: z / flat }` and calls it the ground direction of screen-up, but it only uses `Math.abs(fwd.*)`, so its sign is never exercised [VERIFIED: apps/client/src/scene/cameraConfig.ts:37-47]. The camera sits at `+x, +z` (`CAMERA_OFFSET = { x: 18, y: 26, z: 18 }`) looking at the origin, so geometrically screen-up on the ground points away from the camera, `-(x, z) / flat`. [ASSUMED: derived from the camera geometry, not run.]
**How to avoid:** do not reuse that vector's sign. Find the rim top by projecting the centre and `centre + dir * radius` for the candidate direction and keep the one whose screen y is smaller, or assert in a unit test that the projected rim top is above the centre on screen at several radii (UI-SPEC lists a chip projection test).

### Pitfall 12: Spawn and teleport
**What goes wrong:** a rival ring "sweeps" props when placed far from where it was, or a rival spawns on a tall prop.
**How to avoid:** place rings with `placeHoleBody` at spawn (not `moveHoleBody`); `RING_TELEPORT = 2` treats a larger one-frame jump as a placement anyway [VERIFIED: physicsConfig.ts:94]. Rival speed times the clamped dt must stay under that: `speedForRadius(5.2)` is about 28.7 u/s and `MAX_DT = 0.05` gives 1.43 units, so keep `speed <= 1.25` in validation (1.25 x 1.43 = 1.79 < 2). All 25 road intersection centres are multiples of 28 from -56 to 56 [VERIFIED: ran `generateCity` zones through node this session], and the rules only place cones, litter and pebbles on intersections (`intersections: true` appears only on those road rules in `content/city.ts`), so spawns on them are clear of tall props; add a test that asserts it from `CITY.props`.

### Pitfall 13: HUD store churn
**What goes wrong:** the snapshot changes every frame, re-rendering React.
**Why:** `setHud` compares fields with `!==` [VERIFIED: apps/client/src/game/store.ts:71-74].
**How to avoid:** new fields are primitives or **stable object references** (the event object is created once per event; `place` once at round end). `Cue` becomes `'goal' | 'stage' | 'hole'` [VERIFIED current: `export type Cue = 'goal' | 'stage';`] and `cueKey` must add `eventSeq` or repeated identical messages are not re-announced. Extending `RoundEndReason` (`'timeout' | 'cleared'` today) to include `'swallowed'` touches `resultsHeading`/`resultsSubline` and their tests.

### Pitfall 14: Rivals draw and wake more than the player alone
**What goes wrong:** frame time grows with rivals even though props "far away" are skipped.
**Why:** props near any rival are awake; `visibleSlice` draws pit and displaced props wherever they are; `Props` repacks instance buffers whenever `poseState.version` changes, which is now nearly every frame.
**How to avoid:** the budget test must assert awake and visited counts (deterministic), not only times; watch `drawStats` in the DEV readout during the phone pass. The cost is bounded: only props near each rival are woken.

## Code Examples

### Rival config (shared)

```ts
// packages/shared/src/rivals.ts  (NEW values are design proposals; tuning numbers are [ASSUMED] until playtested)
export interface RivalConfig { count: number; aggression: number; speed: number }
export const MAX_RIVALS = 7;           // UI-SPEC: 7 colours, 8-hole shader limit
export const MAX_HOLES = MAX_RIVALS + 1;
export const DEFAULT_RIVAL_CONFIG: RivalConfig = { count: 3, aggression: 0.5, speed: 0.85 }; // from CONTEXT

/** Code constants: throw a named error at startup, like assertCityParams in city/zones.ts. */
export function assertRivalConfig(c: RivalConfig): void { /* count integer 0..MAX_RIVALS, aggression 0..1, speed in (0, 1.25] */ }

/** URL/untrusted input: never throws, clamps or falls back per field. */
export function sanitizeRivalConfig(raw: Partial<Record<keyof RivalConfig, number>>, base: RivalConfig): RivalConfig { /* ... */ return base; }
```

### Wiring the DEV override (client)

```ts
// apps/client/src/game/rivalTuning.ts  (dev flag injected so it is testable; import.meta.env.DEV only at the call site)
export function readUrlOverrides(search: string, dev: boolean): Partial<Record<keyof RivalConfig, number>> {
  if (!dev) return {};
  const q = new URLSearchParams(search);                       // client has DOM/Node typings; shared does not
  const num = (k: string): number | undefined => (q.has(k) ? Number(q.get(k)) : undefined);
  return { count: num('rivals'), aggression: num('aggr'), speed: num('speed') }; // sanitizeRivalConfig drops NaN/out-of-range
}
```

### Per-frame rival step (client)

```ts
// apps/client/src/game/rivalSystem.ts (sketch; split further to stay under 20 lines/function)
function steer(rival: Rival, dt: number): void {
  const dir = brainDir(rival);                                   // normalize(goal - pos) or zero
  const speed = speedForRadius(rival.growth.radius) * current().speed;
  rival.pos = stepHole(rival.pos, { keyDir: ZERO, target: null, stickDir: dir }, { speed, dt, bounds: PLAY_BOUNDS });
}
```

### Game-loop order (client)

```ts
export function stepGame(rawDt: number): void {
  if (round.state.status !== 'running') return;
  const dt = clampDt(rawDt, MAX_DT);
  movePlayer(dt);
  stepRivals(dt);              // decide at 5 Hz, steer, ease radii
  scoreProps(dt);              // views -> stepPhysics -> applyEaten per hole id
  applyHoleSwallows();         // resolveHoleSwallows -> gains, kills, ring off, pits to killer, toast, round end
  applyBenchmarks();           // player score only; may end the round 'cleared'
  noteStageUp(holeState.growth.tier);
  round.state = tickRound(round.state, dt);
  publishHud();
}
```

### Results additions (pure, UI-SPEC)

```ts
// apps/client/src/ui/format.ts  additions; ties share the better place (UI-SPEC)
export const ordinal = (n: number): string => { /* 1st 2nd 3rd 4th ... standard English rule incl. 11th-13th */ return `${n}`; };
export const placeLine = (rank: number, total: number): string => `${ordinal(rank)} of ${total}`;
// packages/shared/src/holes.ts:  rank = 1 + number of OTHER holes (alive or not) with a strictly higher growth.score
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single `uHoleCenter`/`uHoleRadius`/`uRimColor` uniforms | `uHoles[]`/`uRims[]` arrays + count, radius-sorted | This phase | Ground stays one draw call; tests asserting old uniform names need rewriting |
| `stepPhysics(view): number[]` of prop points | `stepPhysics(views): number[]` of points per hole id | This phase | Same summing consumers; one extra field `id` on `HoleView` |
| `RoundEndReason = 'timeout' \| 'cleared'` | adds `'swallowed'` | This phase | Results heading/subline and tests |
| Single ring created at boot | ring pool with enable/disable | This phase | Stable handles; no per-round creation |

**Deprecated/outdated:** none in the installed versions that affects this phase.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Tuning numbers: decision interval 0.2 s, sense `10 + 3 x radius`, flee buffer about 4 units, wander distance 12 to 24, hole-swallow bonus 10, speed cap 1.25, aggression linear in chase utility | Pattern 6, 7, Code Examples | Feel only; all are constants in one shared file and are retunable. Bonus 10 is a guess (first benchmark is 30 pts) |
| A2 | Phone performance with 3 and 6 rivals is acceptable | Summary, Pitfall 14 | Only desktop was measured (rings 0.04 ms each). Phone check is the end-of-phase human verification; Phase 5 owns the final gate |
| A3 | All target phones expose WebGL2, so dynamic uniform-array indexing in a fixed-bound loop compiles | Pitfall 10 | If a device fell back to a restricted driver the ground would fail to compile; mitigation is a loop with constant bound and `break` (already the plan) |
| A4 | Screen-up on the ground is `-(x, z) / flat` for the iso camera | Pitfall 11 | Chip placed on the wrong side; caught by the required projection unit test |
| A5 | Prop lookup cost (about 2,250 prop evaluations per second for 3 rivals) is negligible | Pattern 7 | Wrong only if chunks hold many more props than the 902-prop city; the budget test measures AI time |
| A6 | A pit prop touching a second hole's ring when two holes partially overlap is rare and harmless | Pattern 4 | Odd prop shove during hole overlaps; resolved when one hole swallows the other |
| A7 | "Nearest allowing hole wins a contested prop, lower id on ties" is acceptable fairness | Pattern 3 | Feel only: ties go to the player (id 0), otherwise the hole whose centre is closest to the prop takes it |

## Open Questions

1. **Does `RoundEndReason 'cleared'` still read right when rivals ate half the city?** (RESOLVED)
   - What we know: `allPropsGone()` ends the round with `'cleared'` and Results says "City cleared! You ate everything in sight." With rivals competing, the player may not have eaten everything.
   - Recommendation: keep the reason and heading unchanged (UI-SPEC does not change them; clearing 902 props within a round is very rare). Optional later copy tweak, not in scope.

2. **Seed policy for rival RNG: constant or mixed with the epoch?** (RESOLVED)
   - Recommendation: one constant `RIVAL_SEED`, each rival's stream is `mulberry32(RIVAL_SEED + id)`. Reproducibility in tests is then trivial; variety across rounds comes from the player's actions and physics, not the seed.

3. **Where do rivals spawn and what if `count > 4`?** (RESOLVED)
   - Recommendation: candidates are the road-intersection zone centres (`Zone.intersection === true`, 25 of them) minus those closer than a minimum distance to the player start (suggest 20). Assign by quadrant in a fixed order (+,+), (-,+), (-,-), (+,-), taking per quadrant the intersection nearest the origin that has both coordinates non-zero first (the four at (+-28, +-28), 39.6 from the start), then the next-nearest (56, 28) and (28, 56) by lower index for rivals 5 to 7. Pure function `pickSpawnPoints`, tested for spread and distinctness up to 7.

4. **Rival spawn timing: `resetGame` or `startRound`?** (RESOLVED)
   - Recommendation: `startRound()` calls `resetGame()` then spawns rivals from the current tuning and places their rings; `resetGame`/`toTitle` leave zero rivals. The Title scene never shows idle rivals, `resetGame`-only tests are untouched, and "config read at round start" holds.

5. **Is a HUD rival indicator needed?** (RESOLVED)
   - Recommendation: no (UI-SPEC autopilot A1).

6. **Should rivals get a stage-up pulse?** (RESOLVED)
   - Recommendation: no (UI-SPEC A9/A13); the shader's per-hole pulse slot (`w`) stays 0 for rivals, so adding it later is a one-line change.

7. **How should the toast decide "victim was on screen"?** (RESOLVED)
   - Recommendation: the chip driver records `onScreen[holeId]` each frame; `holeSwallow.ts` reads the previous frame's flag for the victim. Player events always toast.

8. **Does the budget test run through `stepGame` or `stepPhysics` directly?** (RESOLVED)
   - Recommendation: both. Keep `physicsBudget.test.ts` shape (direct `stepPhysics([views])` with the sweeping player plus parked/moving rival views) for the deterministic awake/visited bounds and the physics-step times, and add `rivalBudget.test.ts` driving real `stepGame` with 3 and 6 rivals for about 900 frames, asserting AI mean time (via an AI timing hook mirroring `physicsTiming.ts`), whole-frame mean, and awake/visited bounds scaled by `(1 + rivals)`. Set ceilings at several times the desktop measurement, as Phase 3 did.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | tests, build | yes | 22.23.5 | — |
| pnpm | workspace scripts | yes | 10.27.0 | — |
| Rapier wasm in node (`rapier3d-compat`) | physics integration and budget tests | yes | 0.21.0 | — (35 client test files incl. engine tests passed this session) |
| Real phone | final frame-rate and chip legibility checks | no (not in this environment) | — | Deferred to end-of-phase human verification (`human_verify_mode: end-of-phase`); Phase 5 owns the formal gate |

**Missing dependencies with no fallback:** none for automated work.
**Missing dependencies with fallback:** phone verification is a human checkpoint.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 (shared: node, `src/**/*.test.ts`; client: default node env, `src/__tests__/*`) |
| Config file | `/root/gape/packages/shared/vitest.config.ts`; client has none (uses `/root/gape/apps/client/vite.config.ts`, which gains a `test.setupFiles` entry in Wave 0) |
| Quick run command | `cd /root/gape && pnpm --filter @gape/shared build && pnpm --filter @gape/shared test && pnpm --filter @gape/client test -- <file>` |
| Full suite command | `cd /root/gape && pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build` (the CI order) |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AI-01 | Decision chooses best allowed prop by points per distance, wanders when none, flees a strictly larger near hole, chases a smaller one when aggression allows; aggression 0 never chases; schedule staggers rivals at 5 Hz; same seed gives same decisions | unit (shared) | `pnpm --filter @gape/shared test -- rivalAi` | Wave 0: `packages/shared/src/__tests__/rivalAi.test.ts` |
| AI-01 | Spawn points: distinct, one per quadrant first, at least the minimum distance from the player start, up to 7 | unit (shared) | `pnpm --filter @gape/shared test -- rivalSpawn` | Wave 0: `.../rivalSpawn.test.ts` |
| AI-01 | `chunkSpan` returns clamped column/row ranges covering a circle | unit (shared) | `pnpm --filter @gape/shared test -- cityChunks` | extend `cityChunks.test.ts` |
| AI-01 | With 3 rivals over about 30 simulated seconds every rival moves, stays inside `PLAY_BOUNDS`, and at least one scores; a rival forced to a stage threshold eases to that stage radius | integration (node + Rapier) | `pnpm --filter @gape/client test -- rivalRoam` | Wave 0: `apps/client/src/__tests__/rivalRoam.test.ts` |
| AI-02 | A rival parked on an isolated prop scores it exactly once, the prop is `gone` for the player, the player's score is unchanged; the reverse | integration | `pnpm --filter @gape/client test -- rivalCompete` | Wave 0: `.../rivalCompete.test.ts` |
| AI-02 | Two holes over one prop: exactly one scores (nearest, then lower id); ownership cleared on reset | integration | same file | Wave 0 |
| AI-02 | Active set: every prop skipped with several holes would have stayed at rest for every hole (soundness), prop near any hole is visited, far props are not | integration | `pnpm --filter @gape/client test -- physicsActiveSet` | extend existing `physicsActiveSet.test.ts` |
| AI-02 | Ring pool: N rings enabled, dead/unused disabled, reset re-enables and re-places, handles stable across rounds | integration | `pnpm --filter @gape/client test -- physicsHole reset` | extend `physicsHole.test.ts`, `reset.test.ts` |
| AI-03 | Containment strictness (equal radius no swallow, boundary `dist + r == R` swallows), gain `round(score/2) + bonus`, nested chain order, simultaneous independent pairs, dead holes ignored, standings ties share better place | unit (shared) | `pnpm --filter @gape/shared test -- holes` | Wave 0: `packages/shared/src/__tests__/holes.test.ts` |
| AI-03 | Player inside a larger rival: round ends `'swallowed'` that frame, swallowed-by name published, Results screen; player larger: rival `alive` false, ring disabled, gain applied, pit props reassigned, benchmark can trigger | integration | `pnpm --filter @gape/client test -- holeSwallow` | Wave 0: `.../holeSwallow.test.ts` |
| AI-03 | `endRound(state, 'swallowed')` ends a running or paused round | unit (shared) | `pnpm --filter @gape/shared test -- round` | extend `round.test.ts` |
| AI-03 | Results copy: `Swallowed by {Name}!` heading order, `Place` row (hidden at 0 rivals), `ordinal`, `placeLine`, toast text (one victim, n victims, rival event), `liveMessage` priority stage > swallow > goal, `cueKey` includes `eventSeq` | unit (client) | `pnpm --filter @gape/client test -- format` | extend `format.test.ts` |
| AI-04 | `assertRivalConfig` rejects count above 7, negative or non-integer count, aggression outside 0..1, speed outside (0, 1.25]; `sanitizeRivalConfig` never throws and clamps | unit (shared) | `pnpm --filter @gape/shared test -- rivals` | Wave 0: `.../rivals.test.ts` |
| AI-04 | URL override honoured only when `dev` is true; garbage ignored; changed config applies to the next `startRound` (count, speed ratio measured as displacement per frame) | unit + integration (client) | `pnpm --filter @gape/client test -- rivalTuning` | Wave 0: `.../rivalTuning.test.ts` |
| AI-04 | Budget: 3 and 6 rivals, mean physics step, mean AI time, whole-frame time, max awake and visited within bounds scaled by `(1 + rivals)`; rivals do not wake the whole city (`visited < placedProps.length / 2`) | integration (timing + deterministic counts) | `pnpm --filter @gape/client test -- rivalBudget physicsBudget` | Wave 0: `.../rivalBudget.test.ts`; extend `physicsBudget.test.ts` |
| AI-04 (UI) | Rival rim palette rules (7 colours, 3:1 ground rule, 4.5:1 vs hole, pairwise delta-E, no yellow), names list (7 unique, 4 to 8 chars, none a stage name) | unit (client) | `pnpm --filter @gape/client test -- palette format` | extend `palette.test.ts`, `format.test.ts` |
| AI-01..04 (render) | Shader array shape (`MAX_HOLES` interpolated from shared, count gate, ascending-edge smoothstep rule); chip projection (rim top above centre, hidden off screen, clamped, 8 px gap) | unit (client) | `pnpm --filter @gape/client test -- holeShader chipProjection` | rewrite `holeShader.test.ts`; Wave 0: `.../chipProjection.test.ts` |
| SC5 (phone fps) | Smooth frame rate with 3 rivals on a mid-range phone | manual | real device pass | human verification, end of phase |

### Sampling Rate

- **Per task commit:** `pnpm --filter @gape/shared build && pnpm --filter @gape/shared test && pnpm --filter @gape/client test -- <touched test files>`
- **Per wave merge:** `pnpm lint && pnpm typecheck && pnpm test`
- **Phase gate:** full CI order green (`lint`, `typecheck`, `test`, `test:coverage`, `build`) before `/gsd-verify-work`; shared coverage stays at or above 80% (new shared modules need their own tests; do not rely on existing coverage)

### Wave 0 Gaps

- [ ] `packages/shared/src/__tests__/{holes,rivals,rivalAi,rivalSpawn}.test.ts` for the four new shared modules
- [ ] `apps/client/src/__tests__/{rivalRoam,rivalCompete,holeSwallow,rivalTuning,rivalBudget,chipProjection}.test.ts`
- [ ] Client vitest setup file setting the rival count to 0 and the `test.setupFiles` entry in `apps/client/vite.config.ts`
- [ ] Update `physicsKit.ts` (`frames` passes `[{ id: 0, ... }]`) and the three direct `stepPhysics(...)` call sites in `physicsBudget.test.ts` and `physicsActiveSet.test.ts`
- [ ] Rewrite `holeShader.test.ts` assertions for the array uniforms (keep the numeric edge-order checks)
- [ ] A rival-aware test helper beside `physicsKit.ts` (place a rival over an isolated prop, run frames, read per-hole score)

## Security Domain

`security_enforcement` is on (absent or true), ASVS level 1, block on high [VERIFIED: /root/gape/.planning/config.json]. The phase adds no network, storage, auth or third-party surface; the only external input is the DEV URL query.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | single-player, no accounts |
| V3 Session Management | no | none |
| V4 Access Control | no | none |
| V5 Input Validation | yes | `assertRivalConfig` (throws on code constants at startup) and `sanitizeRivalConfig` (URL values: number parse, finite check, clamp/fallback, never throw); override honoured only when the injected `dev` flag is true; shader hole count clamped to `MAX_HOLES` in code |
| V6 Cryptography | no | none; no secrets, `Math.random` avoided in AI only for reproducibility, not security |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Hostile or malformed `?rivals=` query (huge or NaN count) causing an oversized loop or uniform overrun | Denial of service / Tampering | DEV-only gate, finite-number parse, clamp to 0..7, count clamped again where arrays are indexed |
| Rendering rival names or event text as HTML | Tampering (XSS) | Names come from a fixed constant list; chips and toasts are rendered as React text nodes or `textContent`, never `dangerouslySetInnerHTML` |
| Physics runaway (non-finite pose or body below the world) from more simultaneous holes | Denial of service | Existing `shouldRetire`/`KILL_Y`/`PIT_TIMEOUT` backstops in `retireLost` remain; ownership fallback to no credit never throws |
| Unbounded per-frame allocation from AI | Denial of service | Reused view pool and scratch vectors; at most 7 brains; decisions at 5 Hz |

## Sources

### Primary (HIGH confidence)
- Repo source read this session: `apps/client/src/{holeState.ts, physics/*, scene/*, game/*, ui/*, input/useHoleControls.ts, content/city.ts, App.tsx}`, `packages/shared/src/{stages, swallowRules, growth, movement, round, physicsConfig, footprint, vec2, index, city/chunks, city/types, city/zones}.ts`, `eslint.config.mjs`, `turbo.json`, `packages/shared/{package.json, vitest.config.ts, tsconfig.json}`
- `.planning/phases/04-rival-holes/{04-CONTEXT.md, 04-UI-SPEC.md}`, `ROADMAP.md` Phase 4, `REQUIREMENTS.md` AI-01..04, Phase 2 and 3 SUMMARY files
- Installed library source: `apps/client/node_modules/three/src/renderers/webgl/WebGLUniforms.js` (uniform array flattening), `@dimforge/rapier3d-compat/dist/dynamics/rigid_body.d.ts` (`setEnabled`)
- Experiments run this session (throwaway files, deleted): ring-count step cost; ring `setEnabled` toggle/place/move; `generateCity` intersection centres; full client suite (35 files, 290 tests, about 9 s)

### Secondary (MEDIUM confidence)
- Phase 3 SUMMARY plans 03-07 and 03-08 for the active-set and culling design intent

### Tertiary (LOW confidence)
- None (no web search was needed: no new library, API or package is introduced; all library behaviour was confirmed from installed source and by running it)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new dependencies; versions read from installed packages
- Architecture: HIGH, every integration point read and the risky mechanics (ring pool, uniform arrays, ring cost) exercised in the real engine or source
- Pitfalls: HIGH for ordering/ownership/test-environment issues (derived from the code read), MEDIUM for phone-side performance and AI tuning feel
- AI numbers and phone fps: MEDIUM-LOW, desktop-only, flagged in the Assumptions Log

**Research date:** 2026-12-15
**Valid until:** 2027-01-14 (stable: no moving external dependencies; invalidated only by edits to the files listed under Sources)
