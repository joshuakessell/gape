---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
<!-- refreshed: 2026-12-06 -->
# Architecture

**Analysis Date:** 2026-12-06

## System Overview

```text
┌──────────────────────────────────────────────────────────────────┐
│                 Client  `apps/client` (Vite + React 19 + R3F)    │
├────────────────┬─────────────────────┬───────────────────────────┤
│ React shell    │ R3F scene           │ Input                     │
│ `src/main.tsx` │ `src/scene/*.tsx`   │ `src/input/useHoleControls.ts` │
│ `src/App.tsx`  │ (useFrame loops)    │                           │
│ `src/Hud.tsx`  │                     │                           │
└───────┬────────┴─────────┬───────────┴─────────────┬─────────────┘
        │ useSyncExternal  │ mutable per-frame state │
        ▼ Store            ▼                         ▼
┌──────────────────────┐ ┌──────────────────────────────────────────┐
│ HUD store            │ │ Glue state singleton `src/holeState.ts`  │
│ `src/game/store.ts`  │ │ Content data `src/content/manifest.ts`   │
└──────────────────────┘ │ Game loop `src/game/swallowSystem.ts`,  │
                         │   `src/game/propsRuntime.ts`             │
                         └───────────────────┬──────────────────────┘
                                             │ imports pure logic
                                             ▼
┌──────────────────────────────────────────────────────────────────┐
│ `packages/shared` (`@gape/shared`) — pure TS, renderer-free      │
│ vec2 · footprint · movement · controls · tiers · layout ·        │
│ swallow · swallowStep · growth · manifest (types)                │
└──────────────────────────────────────────────────────────────────┘
                                             ▲ imports pure logic
┌──────────────────────────────────────────────────────────────────┐
│ Server `apps/server` (Colyseus 0.17 stub, compile-only in P0)    │
│ `src/index.ts` → `Server.define('match', MatchRoom)`             │
│ `src/rooms/MatchRoom.ts` (lifecycle logs only; no schema/tick)   │
└──────────────────────────────────────────────────────────────────┘
```

No network traffic exists yet. The client is a fully local, single-player render and input loop; the server does not accept game messages or sync state.

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| React root | Mounts `<App/>` into `#root` under `StrictMode` | `apps/client/src/main.tsx` |
| App shell | Owns the R3F `<Canvas>` (dpr `[1, 1.5]`, `<Stats>` in DEV) and HUD overlay | `apps/client/src/App.tsx` |
| Scene composition | Lights, camera rig, ground, props, hole; wires tap-to-move handler | `apps/client/src/scene/Scene.tsx` |
| Input | Keyboard listeners, tap/click target, per-frame `stepHole` integration | `apps/client/src/input/useHoleControls.ts` |
| Glue state | Mutable singleton (`pos`, `radius`, `pressed`, `target`), play bounds, hole speed | `apps/client/src/holeState.ts` |
| Camera | Orthographic fixed-offset camera that lerps to the hole each frame | `apps/client/src/scene/CameraRig.tsx` |
| Ground | Large plane with shader cutout; writes `uHoleCenter` uniform per frame | `apps/client/src/scene/Ground.tsx`, `apps/client/src/scene/holeShader.ts` |
| Hole mesh | Torus rim that follows `holeState.pos` | `apps/client/src/scene/Hole.tsx` |
| Props rendering | Instanced meshes per prop def; calls swallow step each frame | `apps/client/src/scene/Props.tsx`, `apps/client/src/scene/propGeometry.ts`, `apps/client/src/scene/propTransforms.ts` |
| Swallow system | Per-frame: advances each prop's motion, applies score/growth on swallow | `apps/client/src/game/swallowSystem.ts` |
| Prop runtime | Deterministic placement (seed 1337) and per-prop motion map | `apps/client/src/game/propsRuntime.ts` |
| HUD store | External store (`getHud`/`subscribeHud`/`setHud`) read via `useSyncExternalStore` | `apps/client/src/game/store.ts`, `apps/client/src/Hud.tsx` |
| Content data | Prop archetypes (`MANIFEST`) typed by shared `ContentManifest` | `apps/client/src/content/manifest.ts` |
| Pure game logic | Movement clamp, footprint containment, swallow classification, tiers, growth, layout RNG | `packages/shared/src/*.ts` |
| Match server | Colyseus `Server` bootstrap and `MatchRoom` lifecycle stub | `apps/server/src/index.ts`, `apps/server/src/rooms/MatchRoom.ts` |

## Pattern Overview

**Overall:** Layered monorepo: a pure, framework-free logic package (`@gape/shared`) consumed by a React Three Fiber client and a Colyseus server stub.

**Key Characteristics:**
- Pure functions in `packages/shared` take plain data (`Vec2`, `Disc`, `PropQuery`) and return new values; they have no renderer or DOM dependency and are unit-tested under `packages/shared/src/__tests__/`.
- The client separates two state domains on purpose: per-frame simulation state lives in mutable singletons (`holeState`, `propRuntime`, `placedProps`) mutated inside `useFrame`; UI-facing state lives in an external store (`game/store.ts`) that only pushes on change.
- Dependency direction is one-way: `apps/* → packages/shared`. `packages/shared` imports nothing from the apps.
- Build order is enforced by Turborepo (`turbo.json` `dependsOn: ["^build"]`), so `@gape/shared` is compiled to `dist/` before client and server consume it through its `exports` map.

## Layers

**Pure domain (`@gape/shared`):**
- Purpose: Deterministic, testable game rules and math.
- Location: `packages/shared/src/`
- Contains: `vec2.ts`, `footprint.ts` (`fitsInHole`, `containment`), `movement.ts` (`clampToBounds`, `desiredDir`, `clampDt`, `stepHole`), `controls.ts` (`isMoveKey`, `keysToDir`), `tiers.ts` (`TIERS`, `tierAt`, `advanceTier`), `layout.ts` (`mulberry32`, `placeProps`), `swallow.ts` (`classifySwallow`), `swallowStep.ts` (`stepProp` motion state machine), `growth.ts` (`initialGrowth`, `applyEaten`, `itemsToGrowAt`), `manifest.ts` (types only).
- Depends on: nothing outside the package.
- Used by: `apps/client` (input, swallow system, layout) and `apps/server` (declared dependency, not yet imported).

**Content data (client):**
- Purpose: Concrete prop catalogue typed against the shared schema.
- Location: `apps/client/src/content/manifest.ts`
- Contains: the `MANIFEST` constant with six prop archetypes (`pebble`, `cone`, `bin`, `lamp`, `crate`, `kiosk`).
- Depends on: `ContentManifest` type from `@gape/shared`.
- Used by: `apps/client/src/game/propsRuntime.ts`, `apps/client/src/game/swallowSystem.ts`.

**Game runtime (client):**
- Purpose: Owns the live simulation for the single local player.
- Location: `apps/client/src/game/` and `apps/client/src/holeState.ts`
- Contains: prop placement and motion map, swallow/score step, HUD store.
- Depends on: `@gape/shared`, content manifest, `holeState`.
- Used by: scene components (`Props.tsx`, `Hud.tsx`).

**Rendering (client):**
- Purpose: Translate state to Three.js objects each frame.
- Location: `apps/client/src/scene/`
- Contains: R3F components and GLSL/geometry helpers.
- Depends on: `holeState`, `game/*`, `@react-three/fiber`, `@react-three/drei`, `three`.
- Used by: `apps/client/src/App.tsx`.

**Input (client):**
- Purpose: Convert keyboard and pointer events into hole motion.
- Location: `apps/client/src/input/useHoleControls.ts`
- Depends on: `holeState`, `@gape/shared` (`keysToDir`, `stepHole`, `clampDt`).
- Used by: `apps/client/src/scene/Scene.tsx` (hook call; per-frame `useFrame` integration lives here).

**Server (stub):**
- Purpose: Future authoritative match host.
- Location: `apps/server/src/`
- Contains: `Server` instance, `match` room definition, port resolution from `PORT` (default `2567`).
- Depends on: `@colyseus/core`, `@gape/shared` (declared, unused).
- Used by: nothing at runtime beyond `pnpm dev:server` / `start`.

## Data Flow

### Primary Frame Path (client)

1. `useHoleControls` reads `holeState.pressed` (keyboard) or `holeState.target` (tap) and calls `keysToDir` / `desiredDir`, then `stepHole` with a `clampDt`-guarded `dt` (`apps/client/src/input/useHoleControls.ts`).
2. The new position is written back into `holeState.pos`, clamped to `PLAY_BOUNDS` (`apps/client/src/holeState.ts`).
3. `Props` `useFrame` calls `stepSwallow(dt)`, which builds a `{ center: holeState.pos, r: holeState.radius }` disc and advances each prop through `stepProp` (`apps/client/src/scene/Props.tsx:28`, `apps/client/src/game/swallowSystem.ts:30`).
4. A swallow applies `applyEaten` to `growth.state` and updates `holeState.radius`; when it changed growth, `setHud` pushes the snapshot to the store (`apps/client/src/scene/Props.tsx:29`).
5. `CameraRig`, `Ground`, and `Hole` `useFrame` callbacks read `holeState.pos` and update camera target, shader uniform `uHoleCenter`, and the rim mesh position (`apps/client/src/scene/CameraRig.tsx`, `Ground.tsx`, `Hole.tsx`).
6. `Hud` re-renders only when `setHud` changes score or tier, via `useSyncExternalStore` (`apps/client/src/Hud.tsx:6`).

### Tap-to-Move

1. Ground `onPointerDown` receives a `ThreeEvent`; `onGroundPointerDown` stores `e.point` in `holeState.target` (`apps/client/src/input/useHoleControls.ts`).
2. A keydown clears `holeState.target` so keyboard input cancels tap-seek.

### Server Path (not yet active)

1. `apps/server/src/index.ts` creates `new Server()`, defines `'match'`, and calls `listen(port)`.
2. Joins and leaves log only (`apps/server/src/rooms/MatchRoom.ts`). No state or messages flow between client and server in Phase 0.

**State Management:**
- Per-frame simulation: mutable singletons (`holeState`, `placedProps`, `propRuntime`, `growth`). Never stored in React state.
- UI: external store in `apps/client/src/game/store.ts`, consumed via `useSyncExternalStore`.
- Server: none yet; P2 plans schema state on `MatchRoom`.

## Key Abstractions

**Disc:**
- Purpose: 2D circle used for hole and footprint checks.
- Definition: `packages/shared/src/footprint.ts`
- Pattern: Plain object `{ center: Vec2, r: number }`; containment rule is `dist(centers) + obj.r ≤ hole.r`.

**PropDef / PlacedProp / PropMotion:**
- Purpose: Catalogue entry, placed instance, and per-instance motion state.
- Examples: `packages/shared/src/manifest.ts` (`PropDef`), `packages/shared/src/layout.ts` (`PlacedProp`), `packages/shared/src/swallowStep.ts` (`PropMotion`, phase `'idle' | 'sinking' | 'toppling' | 'settled' | 'gone'`).
- Pattern: Data-only interfaces; behavior lives in exported functions.

**Ctx-object parameter packing:**
- Purpose: Keep functions within the three-parameter limit set by the project quality gates.
- Examples: `StepCtx` in `apps/client/src/game/swallowSystem.ts`, `StepCtx`/`MoveInput` in `packages/shared/src/movement.ts`, `StepInput` in `packages/shared/src/swallowStep.ts`.
- Pattern: `fn(state, { ...config })`.

**Growth tiers:**
- Purpose: Hole size progression.
- Examples: `packages/shared/src/tiers.ts` (`TIERS`, `tierAt`, `advanceTier`), `packages/shared/src/growth.ts`.
- Pattern: Static table lookup; `isMaxTier` guards the top.

**Shader cutout:**
- Purpose: Draw the hole without CSG geometry.
- Examples: `apps/client/src/scene/holeShader.ts` used by `apps/client/src/scene/Ground.tsx`.
- Pattern: Uniform `uHoleCenter` updated per frame from `holeState.pos`.

## Entry Points

**Client browser entry:**
- Location: `apps/client/index.html` → `apps/client/src/main.tsx`
- Triggers: Vite dev server (`pnpm dev:client`) or static build served from `apps/client/dist`.
- Responsibilities: Mount React root and CSS (`apps/client/src/styles.css`).

**Server entry:**
- Location: `apps/server/src/index.ts`
- Triggers: `pnpm dev:server` (`tsx watch`) or `node dist/index.js` after `build`.
- Responsibilities: Build `Server`, register `MatchRoom`, listen on `PORT` or `2567`.

**Test entries:**
- Location: `packages/shared/src/__tests__/*.test.ts` run by Vitest (`pnpm --filter @gape/shared test`).

## Architectural Constraints

- **Threading:** Single-threaded. Client logic runs on the browser main thread inside R3F's render loop. Server is a single Node process; no worker threads.
- **Global state:** Module-level singletons in `apps/client/src/holeState.ts` (`holeState`, `PLAY_BOUNDS`), `apps/client/src/game/propsRuntime.ts` (`placedProps`, `propRuntime`, `growth`), `apps/client/src/game/store.ts` (`snapshot`, `listeners`). These are shared across all components and are not reset between mounts.
- **Circular imports:** None detected between the packages. Within the client, `scene/*` imports `game/*` and `holeState`, and `input/*` imports `holeState`; neither `game/*` nor `holeState` imports from `scene/*`.
- **Build ordering:** `apps/*` cannot be built before `packages/shared/dist` exists; `turbo` handles this via `^build`. Running `tsc` directly in an app without building shared will fail.
- **Renderer boundary:** `packages/shared` must stay free of `three`, React, and DOM types so the server can import it. Keep that rule when adding logic.
- **Determinism:** Prop layout uses a seeded PRNG (`mulberry32`, seed `1337` in `apps/client/src/game/propsRuntime.ts`). Any change to placement order changes the world.

## Anti-Patterns

### React state for per-frame values

**What happens:** Writing hole position, prop phase, or other per-frame values through `useState`/`setState`.
**Why it's wrong:** Triggers React re-renders every frame; the project treats this as the primary R3F perf cliff (see the comment in `apps/client/src/holeState.ts`).
**Do this instead:** Mutate the singleton inside `useFrame` (as `CameraRig.tsx`, `Hole.tsx`, `Ground.tsx` do), and push only changed HUD values through `setHud` (`apps/client/src/game/store.ts`).

### Game rules inside React components

**What happens:** Putting swallow, growth, or movement math into `.tsx` files.
**Why it's wrong:** Breaks the TDD-first, renderer-free split and prevents reuse by the server.
**Do this instead:** Add the rule as a pure function in `packages/shared/src/` with a test in `packages/shared/src/__tests__/`, then call it from `apps/client/src/game/` or `input/`.

### Importing app code from shared

**What happens:** `packages/shared` importing from `apps/client` or `apps/server`.
**Why it's wrong:** Reverses the dependency direction and makes the server pull in client code.
**Do this instead:** Move the shared type or function into `packages/shared/src/` and import it from both apps.

## Error Handling

**Strategy:** Defensive guards at boundaries; no error channel between layers.

**Patterns:**
- Input sanitization: `clampDt` caps frame delta to avoid teleporting after tab refocus (`packages/shared/src/movement.ts`, used in `apps/client/src/input/useHoleControls.ts`).
- Port validation with fallback and warning: `apps/server/src/index.ts`.
- Non-null assertion on a definition lookup in `apps/client/src/game/swallowSystem.ts` (`DEFS.get(placed.defId)!`), which assumes manifest ids are consistent.
- Startup failure sets `process.exitCode = 1` in `apps/server/src/index.ts`.
- Missing `#root` throws in `apps/client/src/main.tsx`.

## Cross-Cutting Concerns

**Logging:** `console.log` / `console.warn` / `console.error` with a `[gape]` or `[match]` prefix (`apps/server/src/index.ts`, `apps/server/src/rooms/MatchRoom.ts`). No logging library.
**Validation:** Hand-written checks at input boundaries (`isMoveKey`, port parsing). No schema validator.
**Authentication:** Not implemented.

---

*Architecture analysis: 2026-12-06*
