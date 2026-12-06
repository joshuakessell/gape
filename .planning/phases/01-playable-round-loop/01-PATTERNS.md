# Phase 1: Playable Round Loop - Pattern Map

**Mapped:** 2026-12-06
**Files analyzed:** 27 (new and modified)
**Analogs found:** 25 / 27 (all analogs are git-tracked source; `git ls-files` confirmed for `apps/` and `packages/shared`)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `packages/shared/src/round.ts` (new) | utility (pure rules) | transform | `packages/shared/src/growth.ts` | exact |
| `packages/shared/src/stick.ts` (new) | utility (pure math) | transform | `packages/shared/src/movement.ts` + `vec2.ts` | exact |
| `packages/shared/src/movement.ts` (mod: `MoveInput.stickDir`) | utility | transform | itself (lines 10-15, 41-59) | exact |
| `packages/shared/src/index.ts` (mod) | barrel | n/a | itself | exact |
| `packages/shared/src/__tests__/round.test.ts`, `stick.test.ts` (new) | test | transform | `__tests__/growth.test.ts` | exact |
| `apps/client/src/holeState.ts` (mod: `growth`, `stickDir`, `resetHole`, remove `radius`) | store (singleton) | event-driven | itself | exact |
| `apps/client/src/game/propsRuntime.ts` (mod: `resetProps`, drop `growth`) | store | CRUD | itself | exact |
| `apps/client/src/game/roundRuntime.ts` (new) | store (singleton) | event-driven | `game/propsRuntime.ts` (line 29 `growth` holder) | role-match |
| `apps/client/src/game/session.ts` (new) | service | event-driven | `input/useHoleControls.ts` `subscribeKeys` (subscribe/cleanup) + `game/store.ts` | role-match |
| `apps/client/src/game/store.ts` (mod: wider snapshot, `resetHud`) | store | pub-sub | itself | exact |
| `apps/client/src/game/swallowSystem.ts` (mod: return `{points, eaten}`) | service | batch | itself | exact |
| `apps/client/src/game/useGameLoop.ts` (new) | hook | event-driven (frame) | `input/useHoleControls.ts` `integrate` + `scene/Props.tsx` `SwallowSystem` | exact |
| `apps/client/src/input/useHoleControls.ts` (mod: keyboard only, stick) | hook | event-driven | itself | exact |
| `apps/client/src/input/TouchLayer.tsx` (new) | component | event-driven | `input/useHoleControls.ts` (listeners, cleanup) | partial |
| `apps/client/src/ui/{Title,Hud,PauseMenu,Results,ScreenRoot}.tsx` (new) | component | request-response (store read) | `apps/client/src/Hud.tsx` | exact |
| `apps/client/src/App.tsx`, `scene/Scene.tsx` (mod) | component | composition | themselves | exact |
| `apps/client/src/scene/{Hole,Ground,Props,CameraRig}.tsx` (mod) | component | frame render | themselves | exact |
| `apps/client/src/content/manifest.ts` + `PLAY_BOUNDS` (mod: bigger map/counts) | config | n/a | itself | exact |
| `apps/client/src/styles.css` (mod: tokens, safe areas) | config | n/a | itself | exact |
| `apps/client/index.html` (mod: `viewport-fit=cover`) | config | n/a | itself | exact |
| `apps/client/src/__tests__/session.test.ts` + client vitest (new, optional) | test | CRUD | `packages/shared/src/__tests__/growth.test.ts`, `packages/shared/vitest.config.ts` | role-match |
| `eslint.config.mjs` (mod: ignore `.claude/**`) | config | n/a | itself lines 22-29 | exact |
| `.github/workflows/ci.yml` (new) | config | n/a | none | no analog |

## Pattern Assignments

### `packages/shared/src/round.ts` (utility, transform)

**Analog:** `packages/shared/src/growth.ts` (1-37). Copy: `.js` relative imports, `/** */` rule docs, SCREAMING tunables, state interface plus pure functions returning NEW objects, tiny helpers (shared lint gates are errors: <=20 lines/function, <=15 statements, depth <=2, <=3 params).

```typescript
import { TIERS } from './tiers.js';
/** Running state of one hole's score and growth. */
export interface GrowthState { radius: number; score: number; tier: number; eatenThisTier: number; }
const BASE_ITEMS = 8;
/** Fresh growth state at a starting radius. */
export function initialGrowth(radius: number): GrowthState {
  return { radius, score: 0, tier: 0, eatenThisTier: 0 };
}
```
Guard-clause style from `movement.ts` 48-51 (`clampDt`: `if (dt < 0) return 0;`). `tickRound`/`applyScore` should follow RESEARCH Pattern 1 sketch (no-op unless `status === 'running'`, `MAX_CHAIN` loop). Export `DEFAULT_ROUND_CONFIG` as the single tunables object (D-03). Do not throw.

### `packages/shared/src/stick.ts` (utility, transform)

**Analog:** `movement.ts` + `vec2.ts` (use `Vec2` where `z` means screen-down for screen vectors; document that).
```typescript
import type { Vec2 } from './vec2.js';
import { add, len, normalize, scale, sub } from './vec2.js';
/** Pure one-step integrate along the desired direction, then clamp. */
export function stepHole(pos: Vec2, input: MoveInput, ctx: StepCtx): Vec2 {
  const dir = desiredDir(pos, input);
  const next = add(pos, scale(dir, stepLen(pos, input, ctx)));
  return clampToBounds(next, ctx.bounds);
}
```
Pass config as an object (`StepCtx` style) to stay at <=3 params. `normalize` already returns zero for zero-length.

### `packages/shared/src/movement.ts` (modify)

Extend `MoveInput` (lines 10-15) with `stickDir: Vec2`; `desiredDir` (41-45) and `stepLen` (54-59) both repeat the `keyDir.x !== 0 || keyDir.z !== 0` check, so factor one `hasDir(v)` helper and make stick win first. Update `movement.test.ts` callers (every existing `MoveInput` literal needs the field, or make it optional).

### `packages/shared/src/index.ts`

Append `export * from './round.js';` and `export * from './stick.js';` (existing lines 1-10 pattern).

### `packages/shared/src/__tests__/round.test.ts`, `stick.test.ts`

**Analog:** `__tests__/growth.test.ts`.
```typescript
import { describe, expect, it } from 'vitest';
import { applyEaten, initialGrowth, itemsToGrowAt } from '../growth.js';
describe('growth', () => {
  it('starts at the given radius, tier 0, zero score', () => {
    expect(initialGrowth(1.5)).toEqual({ radius: 1.5, score: 0, tier: 0, eatenThisTier: 0 });
  });
```
Import with `.js`; loops for monotonicity (see "never advances past the final tier" loop). Keep 80% coverage gate green.

### `apps/client/src/holeState.ts` (modify)

**Analog:** itself (1-29). Replace `radius: number` (line 10, 17) with `growth: GrowthState` and add `stickDir: Vec2`; add `START_RADIUS = 1.5` constant and `resetHole()` mutating in place.
```typescript
export const holeState: HoleState = {
  pos: { x: 0, z: 0 },
  radius: 1.5,            // REMOVE; becomes growth: initialGrowth(START_RADIUS)
  pressed: new Set<string>(),
  target: null,
};
```
Readers of `holeState.radius` to rewrite to `holeState.growth.radius`: `scene/Hole.tsx:14`, `scene/Ground.tsx:20`, `game/swallowSystem.ts:16,31`, `game/propsRuntime.ts:29`. Also `PLAY_BOUNDS` (line 23) is the map-size knob (D-04; research suggests about 36).

### `apps/client/src/game/propsRuntime.ts` (modify)

Add `resetProps()` that mutates each `propRuntime` entry IN PLACE (never recreate the Map; `Archetype` holds references). Remove the `growth` export (line 29). Init pattern to reuse:
```typescript
export const propRuntime = new Map<number, PropMotion>(
  placedProps.map((p): [number, PropMotion] => [p.uid, { phase: 'idle', t: 0 }]),
);
```
Reset: `for (const m of propRuntime.values()) { m.phase = 'idle'; m.t = 0; }`.

### `apps/client/src/game/roundRuntime.ts` (new)

**Analog:** `propsRuntime.ts` line 29 holder pattern: `export const growth: { state: GrowthState } = { state: initialGrowth(...) };` becomes `export const round: { state: RoundState } = { state: initialRound(ROUND_CONFIG) };`.

### `apps/client/src/game/session.ts` (new)

**Analog:** `store.ts` (named get/set, subscribers) and `useHoleControls.ts` `subscribeKeys` (subscribe helper returns unsubscribe, used as effect cleanup).
```typescript
function subscribeKeys(): () => void {
  const clear = (): void => holeState.pressed.clear();
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  return () => { window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear); };
}
```
Implement `subscribeAutoPause()` identically shaped; `resetGame()` lists every singleton reset (`resetHole`, `resetProps`, round, `resetHud`, `epoch++`). Single writer of screen/status.

### `apps/client/src/game/store.ts` (modify)

**Analog:** itself (1-27). Keep stable snapshot identity and early-return on no change; widen compare to ALL fields (Pitfall 10) and add unconditional `resetHud()`.
```typescript
export function setHud(score: number, tier: number): void {
  if (score === snapshot.score && tier === snapshot.tier) return;
  snapshot = { score, tier };
  for (const listener of listeners) listener();
}
```
Switch to `setHud(patch: Partial<HudSnapshot>)` with a field-by-field equality loop (max-params and complexity warn limits apply).

### `apps/client/src/game/swallowSystem.ts` (modify)

**Analog:** itself. Remove local `applyScore` (14-17) and the `growth` import; have `advanceProp` accumulate `{ points, eaten }` instead of writing growth; `stepSwallow` reads `holeState.growth.radius` (line 31). Keep `StepCtx` object-param pattern and `CONFIG = { sinkTime: 0.5, toppleTime: 0.4 }`.

### `apps/client/src/game/useGameLoop.ts` (new)

**Analog:** `useHoleControls.ts` `integrate` (41-45) and `Props.tsx` `SwallowSystem` (27-32). Copy:
```typescript
function integrate(rawDt: number): void {
  const dt = clampDt(rawDt, MAX_DT);
  const input: MoveInput = { keyDir: keysToDir(holeState.pressed), target: holeState.target };
  holeState.pos = stepHole(holeState.pos, input, { speed: HOLE_SPEED, dt, bounds: PLAY_BOUNDS });
}
```
and `useFrame((_, dt) => { if (stepSwallow(dt)) setHud(...) })`. One `useFrame`, gated on `round.state.status === 'running'`, order move, swallow (then `applyEaten` + `applyScore`), `tickRound`, publish. Remove `SwallowSystem` from `Props.tsx` (lines 26-32, 51) and `useFrame(... integrate)` from `useHoleControls`. Mount once in `Scene`.

### `apps/client/src/input/useHoleControls.ts` (modify)

Keep `onKey`/`subscribeKeys` (12-39). Delete `onGroundPointerDown` (7-10) and its return value; `Scene.tsx:10,16` and `Ground.tsx` `onPointerDown` prop (10-12, 29) drop with it (D-06). Zero `stickDir` in the `clear` handler.

### `apps/client/src/input/TouchLayer.tsx` (new)

**Analog (partial):** listener plus cleanup discipline from `subscribeKeys`; ref-based direct writes per CONTEXT (no React state per move). Skeleton in RESEARCH "Touch layer skeleton". Named export, `import type`, no default export. Write `holeState.stickDir` from `screenToGround(stickVector(...))`; zero on `pointerup`/`pointercancel`/`lostpointercapture`/unmount.

### `apps/client/src/ui/*.tsx` (new)

**Analog:** `apps/client/src/Hud.tsx` (1-16).
```tsx
import { TIERS } from '@gape/shared';
import { useSyncExternalStore } from 'react';
import { getHud, subscribeHud } from './game/store';
export function Hud() {
  const hud = useSyncExternalStore(subscribeHud, getHud);
  const tierName = TIERS[hud.tier]?.name ?? '';
  return (<div className="hud"> ... </div>);
}
```
Imports from `ui/` use `../game/store` (no extension, no barrels). Handle `TIERS[...]` as possibly undefined (`?? ''`). Buttons call `session.ts` only. Move/replace `Hud.tsx` into `ui/` and update `App.tsx` import (line 3). UI-SPEC names the folder `apps/client/src/ui/`.

### `apps/client/src/App.tsx` / `scene/Scene.tsx` (modify)

`App.tsx` renders `<Canvas>` then `<Hud />` as a sibling (lines 9-15): put `ScreenRoot` (title/hud/pause/results) and `TouchLayer` in the same sibling slot. `Scene.tsx` composes children; add `useGameLoop()` where `useHoleControls()` is called (line 10).

### `apps/client/src/scene/CameraRig.tsx` (modify)

Epoch snap and responsive zoom. Existing frame code (18-25) uses a lerp: `cam.position.lerp(desired, 1 - Math.exp(-FOLLOW * dt));` add `if (epoch !== lastEpoch) cam.position.copy(desired)`. Replace hard-coded `zoom={22}` (line 27) with `useThree(s => s.size)`-derived zoom plus `updateProjectionMatrix()`. Keep module-level scratch vectors.

### `apps/client/src/scene/Hole.tsx`, `Ground.tsx`

Only the radius read changes: `Hole.tsx:14 const r = holeState.radius;` and `Ground.tsx:20 u.uHoleRadius.value = holeState.radius;` become `holeState.growth.radius`. `Ground.tsx:8` `SIZE` derives from `PLAY_BOUNDS`, so enlarging bounds propagates automatically.

### `apps/client/src/scene/Props.tsx` (modify)

Drop `growth`, `setHud`, `stepSwallow` imports and `SwallowSystem` (6-8, 26-32, 51). `Archetype`/`writeInstances` stay. Keep `maxInstances === spawnCount` when raising counts in `content/manifest.ts` (CONCERNS: not validated).

### `apps/client/src/styles.css` and `index.html`

`styles.css`: keep `canvas { touch-action: none; }` and `body` background `#1a1f2b`; extend the existing `.hud` block (29-48) with tokens, safe-area `max(12px, env(safe-area-inset-*, 0px))` padding, `pointer-events: none` with buttons opting in (existing `.hud` already uses `pointer-events: none; user-select: none;`). Animate only transform/opacity. `index.html` line 5: append `, viewport-fit=cover`; line 10 title still says "Phase 0".

### `eslint.config.mjs` (modify)

Add `'.claude/**'` to the first `ignores` array (lines 22-29, after `'**/*.d.ts'`). Land before the CI workflow.

### `apps/client` vitest (optional) and `session.test.ts`

**Analog:** `packages/shared/vitest.config.ts` and `growth.test.ts` structure. Add `test` script and `vitest` devDependency (`^4.1.9`) to `apps/client/package.json` (scripts currently `dev/build/typecheck/preview`, lines 6-11); node environment; import modules with no extension (client style) but note test files in client may need `.js`-free imports. Root `pnpm test` is `turbo run test`, so the script must be named `test`.

## Shared Patterns

### Per-frame state vs UI state
**Source:** `holeState.ts` header comment (3-7) and `game/store.ts` (1-4). Mutate singletons in `useFrame`; publish to the store only when a displayed value changes. Apply to `useGameLoop`, `session`, `TouchLayer`.

### Subscribe/cleanup
**Source:** `useHoleControls.ts` 23-39. Every listener returns an unsubscribe usable as `useEffect(fn, [])` (StrictMode double-invokes effects). Apply to auto-pause, resize/orientation stick clearing, TouchLayer.

### Pure-rule lint gates
**Source:** `eslint.config.mjs` 5-12, 33-38. Shared files: errors. Client: warnings. New shared code must pass: functions <=20 lines, <=3 params (object args like `StepCtx`), depth <=2.

### Import conventions
Shared: `./x.js` and `import type`; client: extensionless, named exports, concrete files (no barrels); `noUncheckedIndexedAccess` means `list[i]!` or `?? fallback` (see `Props.tsx:17` and `Hud.tsx:7`).

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `.github/workflows/ci.yml` | config | n/a | No `.github/` exists; use RESEARCH "CI workflow" block (least-privilege `permissions`, `pull_request` trigger, `--frozen-lockfile`, then `pnpm lint`, `typecheck`, `test`, `test:coverage`, `build`). Confirm action tags at execution time. |
| `TouchLayer.tsx` DOM pointer handling | component | event-driven | No DOM pointer code exists; only the R3F `onPointerDown` (being removed). Use RESEARCH Pattern 5. |

## Metadata

**Analog search scope:** `apps/client/src/**`, `packages/shared/src/**`, `eslint.config.mjs`, `apps/client/package.json`
**Files scanned:** about 30 (all client and shared source read in full)
**Pattern extraction date:** 2026-12-06
