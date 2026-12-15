# Phase 2: Physical Swallowing & Size Stages - Pattern Map

**Mapped:** 2026-12-15
**Files analyzed:** 36 new/modified/deleted
**Analogs found:** 33 / 36 (all analog paths verified git-tracked; no gitignored mirrors involved)

Paths are relative to /root/gape. Shared imports use `.js` extensions; client imports omit them. Named exports only, `import type` for types. Lint caps: 200 lines per file, 20 per function, max-params 3 (errors in shared, warnings in apps).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `packages/shared/src/stages.ts` (new) | utility/config | transform | `packages/shared/src/tiers.ts` + `growth.ts` | role-match |
| `packages/shared/src/swallowRules.ts` (new) | utility | transform | `packages/shared/src/footprint.ts` | exact |
| `packages/shared/src/physicsConfig.ts` (new) | config | none | `packages/shared/src/round.ts` (DEFAULT_ROUND_CONFIG) | role-match |
| `packages/shared/src/growth.ts` (mod) | model | transform | itself | exact |
| `packages/shared/src/tiers.ts` (mod/keep) | config | none | itself | exact |
| `packages/shared/src/manifest.ts` (mod: drop `topple`) | model | none | itself | exact |
| `packages/shared/src/layout.ts` (mod: non-overlap pass) | utility | transform | itself | exact |
| `packages/shared/src/index.ts` (mod) | config | none | itself | exact |
| `packages/shared/src/swallow.ts`, `swallowStep.ts` + tests (delete) | utility | transform | n/a | n/a |
| `packages/shared/src/__tests__/{stages,swallowRules,physicsConfig}.test.ts` (new) | test | n/a | `__tests__/footprint.test.ts`, `growth.test.ts` | exact |
| `packages/shared/src/__tests__/{growth,layout}.test.ts` (rewrite) | test | n/a | themselves | exact |
| `apps/client/src/physics/rapierLoader.ts` (new) | service | async/lazy load | `apps/client/src/ui/webgl.ts` (async-free probe) | partial |
| `apps/client/src/physics/world.ts` (new) | service | event-driven (stepped) | `game/swallowSystem.ts` | role-match |
| `apps/client/src/physics/holeBody.ts` (new) | service | transform | `scene/Hole.tsx` (reads growth.radius) | partial |
| `apps/client/src/physics/propBodies.ts` (new) | service | CRUD/stepped | `game/propsRuntime.ts` + `swallowSystem.ts` | role-match |
| `apps/client/src/physics/poses.ts` (new) | utility | transform | `scene/propTransforms.ts` | role-match |
| `apps/client/src/game/propsRuntime.ts` (mod) | store | CRUD | itself | exact |
| `apps/client/src/game/gameLoop.ts` (mod) | controller | request-response/stepped | itself | exact |
| `apps/client/src/game/session.ts` (mod) | service | event-driven | itself (`noteExtension`/`extensionSeq`) | exact |
| `apps/client/src/game/store.ts` (mod) | store | pub-sub | itself | exact |
| `apps/client/src/game/swallowSystem.ts` (delete) | service | | | |
| `apps/client/src/content/manifest.ts` (mod: drop `topple`) | config | | itself | exact |
| `apps/client/src/scene/Props.tsx`, `propGeometry.ts`, `propTransforms.ts` (mod/delete) | component | transform | themselves | exact |
| `apps/client/src/scene/Hole.tsx`, `Ground.tsx`, `holeShader.ts` (mod: pulse) | component | per-frame read | themselves | exact |
| `apps/client/src/scene/CameraRig.tsx`, `cameraConfig.ts` (mod) | component/config | per-frame read | themselves | exact |
| `apps/client/src/ui/Hud.tsx`, `format.ts`, `styles.css` (mod: StageBanner) | component | pub-sub | `Hud.tsx` Timer `+Ns` extension | exact |
| `apps/client/src/ui/Title.tsx`, `main.tsx` (mod: lazy load, Loading...) | component | event-driven | themselves | exact |
| `apps/client/src/holeState.ts` (opt: `speedForRadius`) | utility | | itself | exact |
| `apps/client/src/__tests__/{physicsRest,physicsHole,physicsGating,stageUp,stageTuning,physicsLoader}.test.ts` (new) | test | | `__tests__/benchmark.test.ts`, `reset.test.ts` | role-match |
| `apps/client/src/__tests__/{reset,benchmark,manifest}.test.ts` (rewrite/update) | test | | themselves | exact |

## Pattern Assignments

### `packages/shared/src/stages.ts` (utility, transform)

**Analog:** `packages/shared/src/tiers.ts` (readonly table with index+name) and `growth.ts` (pure functions, `.js` imports).

Table style to copy (`tiers.ts` 10-16):
```typescript
export const TIERS: readonly Tier[] = [
  { index: 0, name: 'pothole' },
  ...
];
```
`STAGES` follows the same shape with `threshold`, `radius`, `maxClassRank`; use RESEARCH.md "Shared constants" draft (`stageForScore`, `stageAllows`, `easeRadius`). Types: `PropClass` from `./manifest.js`. Keep `TIERS` names (`ui/format.ts` line 3 imports it) either unchanged or derived from `STAGES`; update the stale comment in `tiers.ts` lines 7-9 (says growth advances by item count). Functions must be under 20 lines (shared lint is an error). Tunables as `SCREAMING_SNAKE_CASE` constants.

### `packages/shared/src/swallowRules.ts` (utility, transform)

**Analog:** `packages/shared/src/footprint.ts` (whole file, 22 lines).
```typescript
import type { Vec2 } from './vec2.js';
import { dist2 } from './vec2.js';
/** The swallow rule: object fits when dist(centers) + obj.r <= hole.r. */
export function fitsInHole(hole: Disc, obj: Disc): boolean {
  return dist2(hole.center, obj.center) + obj.r <= hole.r;
}
```
Pure, JSDoc one-liners explaining the rule, `dist2` from `./vec2.js` for the over-opening distance. Implement `lowestPointY`, `nextPhase`, `scoreDepth`, wobble schedule per RESEARCH.md. Note `footprint.ts` `fitsInHole`/`containment` stay (tests keep passing), `containment` becomes unused.

### `packages/shared/src/physicsConfig.ts` (config)

**Analog:** `packages/shared/src/round.ts` lines 16-21 (`DEFAULT_ROUND_CONFIG` as one named constant object) and the `holeState.ts` convention of `SCREAMING_SNAKE_CASE` tunables. Export `interactionGroups(m, f)` returning `((m << 16) | f) >>> 0`, group bits `GROUND`, `PROP`, `RIM`, `REST_GROUPS`, `PIT_GROUPS`, gravity, `STEP`, `MAX_SUBSTEPS`, ring/wobble/clamp constants, per-class density/friction. No three/Rapier imports (shared must stay engine-free).

### `packages/shared/src/growth.ts` (model, transform)

**Current** (lines 4-9, 16-37): `GrowthState { radius, score, tier, eatenThisTier }`, `applyEaten` grows by item count. **Change to** `{ radius, score, tier }`; `applyEaten = add points, tier = stageForScore(score)`, radius NOT changed here (eased in `gameLoop`); keep `initialGrowth(radius)` signature (used by `holeState.ts` lines 1,23,31). Remove `itemsToGrowAt`, `eatenThisTier`, `GROW_FACTOR`. Callers constructing growth literals: `benchmark.test.ts` lines 18, 22 (`{ ...holeState.growth, radius: 0.01 }`, still valid).

### `packages/shared/src/layout.ts` (utility, transform)

**Analog:** itself. `placeOne` (lines 30-35) consumes the shared `rng` stream; add a bounded retry loop (about 20 tries) inside `placeOne`/`placeProps` that rejects positions with `dist < r_a + r_b + 0.1` against already-placed props (needs the def radii; pass `defs` via `PlaceCtx` so `max-params` 3 holds). Retains `mulberry32` and uid order. Existing test (`__tests__/layout.test.ts`, 52 lines) PropDef literals include `topple`; remove it there. Real-manifest zero-overlap test goes in `apps/client/src/__tests__/manifest.test.ts`.

### `packages/shared/src/manifest.ts` + `apps/client/src/content/manifest.ts`

Remove `topple` (manifest.ts lines 15-16; every row in client manifest lines 8-13). `PropClass` stays a closed union; `CLASS_ORDER` in `stages.ts` is the extension point. Row format to keep:
```typescript
{ id: 'crate', shape: 'box', class: 'large', footprintRadius: 1.0, height: 1.8, points: 12, color: '#b5651d', spawnCount: 20, maxInstances: 20 },
```

### `packages/shared/src/index.ts`

Pattern (lines 1-12): one `export * from './x.js';` per module. Add `stages`, `swallowRules`, `physicsConfig`; remove `swallow` and `swallowStep` last.

### Shared tests (`stages`, `swallowRules`, `physicsConfig`)

**Analog:** `packages/shared/src/__tests__/growth.test.ts` and `footprint.test.ts`.
```typescript
import { describe, expect, it } from 'vitest';
import { applyEaten, initialGrowth } from '../growth.js';
describe('growth', () => { it('...', () => { ... expect(...) }); });
```
Import the module with `.js` from `../`. Coverage threshold 80% applies to shared. Boundary tests: `stageForScore` over `[0,23,24,89,90,...]`.

### `apps/client/src/physics/rapierLoader.ts` (service, lazy load)

**Analog:** no real async analog; use RESEARCH.md loader snippet verbatim (`cached ??= import(...)`). Project rules: no try/catch, async via promise chaining with `.catch`. Only file allowed to name the runtime package (guard test greps `apps/client/src`). Other physics files use `import type * as RapierNs from '@dimforge/rapier3d-compat'` and receive the module as an argument. Add dependency: `pnpm --filter @gape/client add @dimforge/rapier3d-compat@^0.21.0` and commit lockfile (`apps/client/package.json` dependencies block currently lines 11-18).

### `apps/client/src/physics/world.ts`, `holeBody.ts`, `propBodies.ts` (service, stepped)

**Analog for module-singleton style:** `game/swallowSystem.ts` lines 1-33: module-level constants (`DEFS = new Map(MANIFEST.props.map(...))`, frozen `NONE` empty array returned to avoid per-frame allocation), small helper taking a `StepCtx` object (keeps `max-params` 3), one exported step function returning `readonly number[]`:
```typescript
const NONE: readonly number[] = Object.freeze([]);
export function stepSwallow(dt: number): readonly number[] {
  const ctx: StepCtx = { dt, hole: { center: holeState.pos, r: holeState.growth.radius } };
  let scored: number[] | null = null;
  for (const placed of placedProps) {
    const points = advanceProp(placed, propRuntime.get(placed.uid)!, ctx);
    if (points > 0) (scored ??= []).push(points);
  }
  return scored ?? NONE;
}
```
Replace with `stepPhysics(dt): readonly number[]` with identical contract (shared `NONE` when nothing scored) and a no-op returning `NONE` until Rapier is ready (keeps `session.test.ts`, `pause.test.ts` green). Rapier calls from RESEARCH.md "World, ring, props" section. Per-frame: no allocation, no logging. Keep each file under 200 lines; split ring (holeBody) from props (propBodies); ring array-ready for Phase 4.

### `apps/client/src/physics/poses.ts` (utility, transform)

**Analog:** `scene/propTransforms.ts` (module-level `HIDDEN = 0.0001` hide trick, per-uid write helpers). Float32Array `7*N` pose buffer seeded from `placedProps` (`y = height/2`, quaternion from `rotationY`). Owned/exported via `propsRuntime` so scene never imports Rapier. Guard writes with `Number.isFinite`.

### `apps/client/src/game/propsRuntime.ts` (store, CRUD)

**Current** lines 5-13, 28-45. Keep `SEED`, `placedProps`, `propsByDef` (groupByDef lines 15-26) unchanged. Change `propRuntime` to `Map<number, { phase: 'rest' | 'pit' | 'gone' }>`; replace `allPropsGone` loop with a `remaining` counter (`remaining === 0`); `resetProps` must mutate in place (comment lines 36-39: Map, objects, `placedProps` keep identity; tests assert it). `PropMotion` type from shared goes away with `swallowStep.ts`, so define the new phase type locally or in `swallowRules.ts`.

### `apps/client/src/game/gameLoop.ts` (controller, stepped)

**Analog:** itself, lines 18-26. Replace line 22:
```typescript
for (const points of stepSwallow(dt)) holeState.growth = applyEaten(holeState.growth, points);
```
with: ease radius (`easeRadius(radius, STAGES[tier].radius, dt)`), `stepPhysics(dt)`, then the same `for ... applyEaten` loop; compare `tier` before/after and call `noteStageUp()` once per frame (two-stage jump = one event). Keep order: move, physics/score, `applyBenchmarks`, `tickRound`, `publishHud`. `applyBenchmarks` (lines 10-15) keeps `allPropsGone()`. Watch complexity cap and the 15-statement cap; extract a helper like `applyScores(points)`.

### `apps/client/src/game/session.ts` (service, event-driven)

**Analog:** `extensionSeq` pattern (lines 24-38, 52-65, 69-77):
```typescript
let extensionSeq = 0;
export function noteExtension(count: number): void {
  if (count <= 0) return;
  extensionSeq += 1; ...
}
// publishHud: extensionSeq, extensionSeconds,
// resetGame: extensionSeq = 0;
```
Add `stageSeq` + `noteStageUp(tier)` the same way (also sets rim pulse value / calls `navigator.vibrate?.()` if used), include in `publishHud` and zero in `resetGame`. Add `resetPhysics()` to the `resetGame` list (lines 69-77, "the single reset list", FND-01) next to `resetProps()`; no-op if not loaded. `startRound` (80-86) gets `playWhenReady()` variant. File is 146 lines; stay under 200.

### `apps/client/src/game/store.ts` (store, pub-sub)

Add `stageSeq: number` and `physics: 'loading' | 'ready' | 'error'` to `HudSnapshot` (lines 15-27) and `INITIAL_HUD` (29-41). `differs()` iterates keys, so no other change. Note `reset.test.ts`/`session.test.ts` may compare snapshots; update.

### `apps/client/src/scene/Props.tsx` (component, transform)

**Analog:** itself lines 12-22 (`writeInstances`) and `Archetype` (24-36). Swap `writeForPhase(scratch, ...)` for pose-buffer read:
```typescript
mesh.setMatrixAt(i, m.compose(pos.set(x, y, z), quat.set(qx, qy, qz, qw), phase === 'gone' ? ZERO_ISH : ONE));
```
Module-scratch `Vector3/Quaternion/Matrix4` like the existing `const scratch = new Object3D()` (line 10). Keep `instanceMatrix.needsUpdate` (set only when something changed). `propGeometry.ts` lines 8-10: drop `.translate(0, h / 2, 0)` (centred geometry matches Rapier colliders). `propTransforms.ts`: delete sinking/toppling; keep `HIDDEN` scale idea for gone props.

### `apps/client/src/scene/Hole.tsx`, `Ground.tsx`, `holeShader.ts` (rim pulse)

**Analog:** `Hole.tsx` lines 11-17 (per-frame `useFrame`, reads `holeState.growth.radius`, mutates the mesh; no React state). Add a decaying `pulse` module value read in the same `useFrame` (scale tube or `uPulse` uniform). `Ground.tsx` `syncUniforms` (lines 10-15) is the pattern for any new uniform: read directly off `mat.uniforms`, extend `HoleUniforms` and `makeHoleUniforms` in `holeShader.ts`. Ground `SIZE` (line 7) may need enlarging for Abyss view (Pitfall 11).

### `apps/client/src/scene/CameraRig.tsx`, `cameraConfig.ts`

**Analog:** itself. `cameraConfig.ts` lines 7-14: `VIEW_UNITS_SHORT_SIDE = 18`, `zoomForViewport(w, h)`. Add `viewUnitsForRadius(r) = 18 * (r/1.5)^0.7` and give `zoomForViewport` an optional radius param defaulting to start radius so `cameraConfig.test.ts` stays valid (node-testable: no three imports in this file). In `CameraRig.tsx` replace the declarative `zoom={zoom}` (lines 33-36, 47) with imperative `cam.zoom = ...; cam.updateProjectionMatrix()` inside the existing `useFrame` (`followHole`, lines 18-28) only when changed.

### `apps/client/src/ui/Hud.tsx`, `format.ts`, `styles.css` (StageBanner)

**Analog:** `Hud.tsx` Timer extension pop (lines 20-28): keyed element replays animation:
```tsx
{hud.extensionSeq > 0 && (
  <span key={hud.extensionSeq} className="hud__extension">+{hud.extensionSeconds}s</span>
)}
```
Add `StageBanner` the same way keyed on `hud.stageSeq`, text `Stage up! {stageName(hud.tier)}`, `pointer-events: none`. Chip already re-pops (line 50 `key={hud.tier}`). `format.ts`: `stageName`/`stageAria` (lines 15-23) and `liveMessage` for announcement. CSS: copy `.hud__extension` rules (grep `hud__extension` ~line 359), reuse keyframes `pop`, `float-up`, `fade` (lines 424-458), and add the banner class to the `prefers-reduced-motion` block (lines 460-470) with `animation: fade 100ms linear`.

### `apps/client/src/ui/Title.tsx`, `main.tsx` (lazy load)

**Analog:** `Title.tsx` lines 15-33 (`onClick={startRound}`; focus-on-mount effect). Read `physics` status via the HUD store/`useSyncExternalStore` pattern used by `ScreenRoot.tsx`; label button `Loading...` and disable while loading, retry on error. `main.tsx` lines 9-13: after `createRoot(...).render(...)`, add `(window.requestIdleCallback ?? setTimeout)(() => void ensurePhysics())` using promise chaining with `.catch`, no try/catch.

### Client tests

**Analog:** `__tests__/benchmark.test.ts` and `reset.test.ts`: `const DT = 1/32;`, `resetGame(); startRound();` setup helpers, assertions via `getHud()` and `round.state`, `import ... from '../game/...'`. For Rapier tests add `beforeAll(async () => { R = await loadRapier(); })`, assert outcomes within step budgets, not exact positions (A8). `reset.test.ts` currently uses `stepSwallow`, `propRuntime` phases `gone/sinking/settled/idle` and 8 `applyEaten` calls; rewrite for new phases. `benchmark.test.ts` sets `m.phase = 'gone'` for cleared ending; keep working with the new `remaining` counter (expose a test hook or decrement via the same function physics uses). Shared dist is stale in client tests: run `pnpm --filter @gape/shared build` first (Pitfall 10).

## Shared Patterns

### Module singletons, no React state per frame
**Source:** `apps/client/src/holeState.ts` lines 3-26, `game/session.ts` lines 20-26. All simulation state (physics handles, pose buffer, pulse) lives in module-level mutable objects mutated only inside `stepGame`; UI gets numbers via `publishHud` -> `setHud`.

### Reset in place
**Source:** `game/propsRuntime.ts` lines 36-45, `holeState.ts` lines 29-34, `session.ts` `resetGame` lines 68-77. Reset mutates existing objects (identity preserved) and is extended by adding one call to `resetGame`. Physics bodies are disabled/enabled, never recreated.

### Allocation-free per-frame returns
**Source:** `game/swallowSystem.ts` lines 8, 25-33 (frozen `NONE`, lazy array `scored ??= []`). Reuse for `stepPhysics`.

### Pure rules in shared with explicit `.js` imports and tests
**Source:** `packages/shared/src/footprint.ts`, `growth.ts`, `__tests__/growth.test.ts`. Shared must not import three, React, DOM or Rapier.

### Keyed-element HUD animation + reduced-motion fallback
**Source:** `ui/Hud.tsx` lines 20-28, 50; `styles.css` lines 316-331, 424-470.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `apps/client/src/physics/rapierLoader.ts` | service | async lazy import | No dynamic import or async startup exists; use RESEARCH.md snippet |
| `apps/client/src/physics/world.ts` / `holeBody.ts` | service | physics stepping | No physics code exists; use RESEARCH.md Rapier snippets (probed) |
| Rapier integration test helpers | test | physics | Only node unit tests exist; build a small "world + advance N steps" helper per RESEARCH.md Wave 0 |

## Metadata

**Analog search scope:** `apps/client/src/**`, `packages/shared/src/**` (all tracked files, 3774 total lines; `git ls-files` confirmed no capabilities mirrors in the repo)
**Files scanned:** about 45
**Pattern extraction date:** 2026-12-15
