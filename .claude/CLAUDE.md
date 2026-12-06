<!-- GSD:project-start source:PROJECT.md -->

## Project

**gape**

gape is a browser-based 3D "hole eats the city" game with a fixed isometric (Diablo-style) camera, built for phones. You steer a hole through a dense, realistic city, swallowing props that fit, growing so that bigger things fit, and racing rival AI holes for the same food. The current milestone is a polished single-player demo; multiplayer comes after.

**Core Value:** On a phone, a round of gape feels great: you swallow your way through a believable city, the hole grows through clear size stages, and the countdown pressure of hitting the next points benchmark keeps you playing.

### Constraints

- **Platform**: Mobile browsers on phones — touch-first input, limited GPU and memory, thermal throttling.
- **Performance**: Smooth frame rate on a mid-range phone with a dense city, physics and several rival holes running at once.
- **Tech stack**: Stay on the existing R3F + three + `@gape/shared` architecture; game rules stay pure and testable in `packages/shared` so multiplayer can reuse them later.
- **Assets**: Art comes from Joshua's generated packs; new art is made with the same API, so asset formats and sizes must suit that pipeline.
- **Quality gates**: ESLint structural limits (max-lines 200, max-params 3, complexity 12) and 80% coverage in `packages/shared`.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- TypeScript 6.0.3 - All application and shared-package source: `apps/client/src/**/*.{ts,tsx}`, `apps/server/src/**/*.ts`, `packages/shared/src/**/*.ts`
- TSX (React JSX, `"jsx": "react-jsx"`) - Client UI and R3F scene: `apps/client/src/App.tsx`, `apps/client/src/scene/*.tsx`, `apps/client/src/Hud.tsx`
- CSS - Global styles and mobile touch handling: `apps/client/src/styles.css`
- GLSL (embedded in TS strings) - Hole cutout shader: `apps/client/src/scene/holeShader.ts`
- HTML - Vite entry document: `apps/client/index.html`
- Markdown - Project docs and phase plans: `README.md`, `docs/plans/phase-0.md`

## Runtime

- Node.js: `engines.node` is `>=20.19` (`package.json`). The README states "Node ≥ 22" (`README.md`). The two are inconsistent; Node 22 is the documented target.
- Browser: client renders with WebGL via three.js; targets desktop and mobile browsers (touch handling via `touch-action:none` in `apps/client/src/styles.css`).
- Module system: ESM throughout (`"type": "module"` in every `package.json`).
- pnpm 10.27.0 (declared via `packageManager` in `/home/claude/gape/package.json`)
- Workspace definition: `/home/claude/gape/pnpm-workspace.yaml` (`apps/*`, `packages/*`)
- Settings: `/home/claude/gape/.npmrc` (`auto-install-peers=true`, `strict-peer-dependencies=false`, `public-hoist-pattern[]=*three*` so three.js resolves to a single instance)
- Lockfile: present - `/home/claude/gape/pnpm-lock.yaml` (lockfileVersion 9.0)

## Monorepo Orchestration

- Turborepo 2.10.0 (devDependency in root `package.json`)
- Task graph: `/home/claude/gape/turbo.json`
- Root scripts (`/home/claude/gape/package.json`): `dev`, `build`, `typecheck`, `test`, `test:coverage`, `lint`, `dev:client`, `dev:server`

## Workspace Packages

| Package | Path | Status | Purpose |
|---------|------|--------|---------|
| `@gape/client` | `apps/client` | Active | Vite + React Three Fiber game client |
| `@gape/server` | `apps/server` | Compile-only stub | Colyseus match server |
| `@gape/shared` | `packages/shared` | Active | Pure TypeScript game logic shared by client and server; built to `dist/` |
| `@gape/content` | `packages/content` | Placeholder | `package.json` only (asset manifest planned for P1) |
| `@gape/tooling` | `packages/tooling` | Placeholder | `package.json` and README only |
| `@gape/e2e` | `packages/e2e` | Placeholder | `package.json` and README only |

## Frameworks

- React 19.2.7 (`react`, `react-dom`) - UI shell and HUD; HUD reads state via `useSyncExternalStore` (`apps/client/src/game/store.ts`)
- @react-three/fiber 9.6.1 - React renderer for three.js; `<Canvas>` in `apps/client/src/App.tsx`
- @react-three/drei 10.7.7 - R3F helpers: `OrthographicCamera` (`apps/client/src/scene/CameraRig.tsx`), `Stats` (`apps/client/src/App.tsx`)
- three 0.184.0 (`@types/three` 0.184.1) - 3D rendering engine
- @colyseus/core 0.17.44 - Room/Server runtime (`apps/server/src/index.ts`, `apps/server/src/rooms/MatchRoom.ts`). The `colyseus` meta-package is intentionally not used because its default uWebSockets transport pulls a git dependency (comment in `apps/server/src/index.ts`). No transport is attached yet (planned P2: `@colyseus/ws-transport`).
- Vitest 4.1.9 - Unit tests for `@gape/shared`; config at `/home/claude/gape/packages/shared/vitest.config.ts` (`include: src/**/*.test.ts`)
- @vitest/coverage-v8 4.1.9 - Coverage provider; 80% thresholds for lines, functions, branches, statements
- Vite 8.1.0 - Dev server and bundler for the client; config at `/home/claude/gape/apps/client/vite.config.ts` (`server.host: true` for LAN/phone testing)
- @vitejs/plugin-react 6.0.3 - Vite React plugin
- TypeScript 6.0.3 - Type checking and `tsc` builds; base config `/home/claude/gape/tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters`)
- tsx 4.19.2 - Dev runner for the server (`tsx watch src/index.ts`)
- ESLint 9.39.4 (lockfile) with `@eslint/js` and typescript-eslint 8.62.0 (lockfile) - Config: `/home/claude/gape/eslint.config.mjs`
- Turborepo 2.10.0 - See Monorepo Orchestration above

## Key Dependencies

- `three` 0.184.0 - Entire 3D pipeline; must remain a single instance across R3F and drei (enforced by `.npmrc` hoist)
- `@react-three/fiber` 9.6.1 - Bridges React state to the render loop; the project's rule is that per-frame state is mutated in `useFrame` refs, not React `setState`, per `docs/plans/phase-0.md`
- `@colyseus/core` 0.17.44 - Server-side networking foundation; authoritative tick and state sync are not yet implemented
- `@gape/shared` (workspace) - Holds movement, containment, tier, and swallow logic used by both client and server (`packages/shared/src/`)
- `@types/node` 22.10.x - Server Node typings (`apps/server/package.json`)
- `@types/react` 19.2.17, `@types/react-dom` 19.2.3 - React typings
- `zustand` - Present in `pnpm-lock.yaml` only as a transitive dependency (of R3F/drei). The source does not import it directly; the HUD store is hand-rolled in `apps/client/src/game/store.ts`. The phase plan mentions zustand 5.0, but it is not a declared dependency.
- `turbo` 2.10.0, `eslint` 9.39.4, `typescript-eslint` 8.62.0 - Root devDependencies (lockfile versions; manifests specify caret ranges)
- Rapier (physics, P6), powerups (P7), asset pipeline in `packages/content` (P1). None are declared in any `package.json`.

## Configuration

- Only one environment variable is read by source code: `PORT` (`apps/server/src/index.ts`), defaulting to `2567` when unset or invalid.
- `import.meta.env.DEV` is used to show the FPS overlay (`apps/client/src/App.tsx`). This is Vite-provided, not a user-set variable.
- `/home/claude/gape/.env.example` documents `PORT=2567` for the server. The `.env` and `.env.*` files are git-ignored (`/home/claude/gape/.gitignore`). No `.env` file is present in the repository.
- Client has no environment variables defined.
- `/home/claude/gape/tsconfig.base.json` - Shared compiler options; extended by each workspace `tsconfig.json`
- `/home/claude/gape/apps/client/tsconfig.json` - `noEmit`, DOM libs, `react-jsx`
- `/home/claude/gape/packages/shared/tsconfig.build.json` - Emits `dist/` consumed by workspace dependents
- `/home/claude/gape/apps/client/vite.config.ts`, `/home/claude/gape/packages/shared/vitest.config.ts`, `/home/claude/gape/turbo.json`, `/home/claude/gape/eslint.config.mjs`
- Client build script: `tsc -p tsconfig.json && vite build`
- Server build script: `tsc -p tsconfig.json`; run with `node dist/index.js`

## Platform Requirements

- Node.js 22 (documented) or >=20.19 (engines)
- pnpm 10.27.0
- A modern browser with WebGL for the client
- Phone testing over LAN via the URL Vite prints (`apps/client/vite.config.ts`)
- Client: static hosting on Vercel ("→ Vercel later" in `README.md`). No `vercel.json` is present.
- Server: Fly.io ("→ Fly.io later" in `README.md`). No `fly.toml` or Dockerfile is present. Server currently listens on a plain TCP port via `Server.listen(port)`.
- No CI configuration is present (no `.github/workflows/`).

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- Modules in `packages/shared/src/` and `apps/client/src/` use lowerCamelCase: `swallowStep.ts`, `footprint.ts`, `holeState.ts`, `propTransforms.ts`, `useHoleControls.ts`.
- React components use PascalCase filenames: `apps/client/src/App.tsx`, `apps/client/src/Hud.tsx`, `apps/client/src/scene/Hole.tsx`, `apps/client/src/scene/CameraRig.tsx`.
- Server room classes use PascalCase: `apps/server/src/rooms/MatchRoom.ts`.
- Test files are `<module>.test.ts` inside a `__tests__/` directory: `packages/shared/src/__tests__/swallow.test.ts` tests `packages/shared/src/swallow.ts`.
- Entry barrels are `index.ts` (`packages/shared/src/index.ts`, `apps/server/src/index.ts`).
- camelCase verbs for behavior: `classifySwallow`, `fitsInHole`, `applyEaten`, `itemsToGrowAt`, `clampDt`, `keysToDir`, `stepHole`.
- React hooks use the `use` prefix: `useHoleControls` in `apps/client/src/input/useHoleControls.ts`.
- Event handlers are named `on<Event>`: `onGroundPointerDown`, `onKey`, `onJoin`, `onLeave`, `onCreate` (`apps/server/src/rooms/MatchRoom.ts`).
- Subscription helpers are named `subscribe<Thing>` and return an unsubscribe function: `subscribeHud` in `apps/client/src/game/store.ts`, `subscribeKeys` in `apps/client/src/input/useHoleControls.ts`.
- Getter/setter pairs for external stores use `get<Thing>` / `set<Thing>`: `getHud` / `setHud` in `apps/client/src/game/store.ts`.
- Pure geometry helpers are short and unprefixed: `add`, `sub`, `scale`, `len`, `dist2`, `normalize` in `packages/shared/src/vec2.ts`.
- camelCase for locals and module-level `let` state: `let snapshot` in `apps/client/src/game/store.ts`.
- SCREAMING_SNAKE_CASE for tunable constants: `HOLE_SPEED`, `MAX_DT`, `PLAY_BOUNDS` in `apps/client/src/holeState.ts`; `MANIFEST` in `apps/client/src/content/manifest.ts`.
- Short math names are normal in geometry code: `x`, `z`, `r`, `dt`, `a`, `b`.
- PascalCase for interfaces and type aliases: `Vec2`, `Disc`, `PropQuery`, `HudSnapshot`, `Tier`, `Bounds`, `MoveInput`, `SwallowVerdict`.
- Prefer `interface` for object shapes (`packages/shared/src/vec2.ts`, `packages/shared/src/tiers.ts`); use `type` for unions and aliases (`export type SwallowVerdict = 'swallow' | 'topple' | 'none';` in `packages/shared/src/swallow.ts`, `type Listener = () => void;` in `apps/client/src/game/store.ts`).
- Shared data structures carry explicit `readonly` arrays where mutation is not intended: `export const TIERS: readonly Tier[]` in `packages/shared/src/tiers.ts`.
- Use `import type { ... }` for type-only imports (enforced by `verbatimModuleSyntax` in `tsconfig.base.json`).

## Code Style

- No Prettier or Biome config is present. Formatting is by convention:
- Use the same style in new files. JSX attributes use double quotes only where the JSX already does.
- ESLint flat config at `eslint.config.mjs`, built on `@eslint/js` recommended and `typescript-eslint` recommended.
- Structural complexity gates are enforced via `eslint.config.mjs`:
- Gate severity by location:
- Run with `pnpm lint` (root script `eslint .`).
- Compiler strictness in `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnusedLocals`, `noUnusedParameters`. Array and record indexing returns `T | undefined`; handle it, e.g. `TIERS[hud.tier]?.name ?? ''` in `apps/client/src/Hud.tsx`.
- Use `override` on subclass members (required by `noImplicitOverride`), as in `apps/server/src/rooms/MatchRoom.ts`.

## Import Organization

- None configured. Cross-package imports use the workspace name `@gape/shared`. Inside a package, relative paths are used.
- `packages/shared/src/` and `apps/server/src/` use explicit `.js` extensions because of ESM output: `import { dist2 } from './vec2.js';` (`packages/shared/src/swallow.ts`), `import { MatchRoom } from './rooms/MatchRoom.js';` (`apps/server/src/index.ts`).
- `apps/client/src/` omits extensions: `import { Hud } from './Hud';` (`apps/client/src/App.tsx`).
- Follow the local package style when adding files.
- `packages/shared/src/index.ts` re-exports every public module with `export * from './<module>.js';`. New shared modules must be added here to be importable as `@gape/shared`.
- Client code does not use barrels; it imports from concrete files.

## Error Handling

- Pure logic does not throw. It returns a discriminated value or a clamped result: `classifySwallow` returns `'swallow' | 'topple' | 'none'`, `normalize` returns `{ x: 0, z: 0 }` for zero-length input (`packages/shared/src/vec2.ts`), `clampDt` bounds time steps.
- Guard clauses with early return are the norm: `if (score === snapshot.score && tier === snapshot.tier) return;` in `apps/client/src/game/store.ts`; `if (!isMoveKey(e.code)) return;` in `apps/client/src/input/useHoleControls.ts`.
- Startup invariants throw synchronously: `if (!root) throw new Error('missing #root element');` in `apps/client/src/main.tsx`.
- Invalid external input degrades with a warning, not a failure: an invalid `PORT` falls back to `2567` with `console.warn` in `apps/server/src/index.ts`.
- Async startup uses promise chaining with a `.catch` that logs and exits: `apps/server/src/index.ts`.
- `try`/`catch` is not used in the current source.

## Logging

- Prefix server log lines with a bracketed tag: `[gape]` in `apps/server/src/index.ts`, `[match]` in `apps/server/src/rooms/MatchRoom.ts`.
- Use `console.log` for lifecycle events, `console.warn` for recoverable config issues, `console.error` for fatal startup failures.
- The client does not log. Do not add per-frame logging; the render loop runs inside `useFrame` (see `apps/client/src/input/useHoleControls.ts`).

## Comments

- Explain the why, especially for non-obvious decisions and workarounds. Examples: the three.js hoisting note in `.npmrc`, the `setHud` change-detection comment in `apps/client/src/game/store.ts`, the focus-loss key clearing comment in `apps/client/src/input/useHoleControls.ts`.
- Mark future work with a phase tag: `// P2: define schema state, ...` in `apps/server/src/rooms/MatchRoom.ts`. Phase tags refer to the roadmap in `README.md` and `docs/plans/phase-0.md`.
- Do not restate what the code does.
- Use `/** ... */` on exported functions and interfaces to describe behavior and rules: `/** Fully inside the hole → swallow. ... */` in `packages/shared/src/swallow.ts`; `/** A point/vector on the ground plane (xz; y is up and intentionally absent). */` in `packages/shared/src/vec2.ts`.
- Use `//` line comments for file-level context at the top of a module, e.g. `apps/client/src/game/store.ts`.
- No `@param`/`@returns` tags are used.

## Function Design

- Keep functions under 20 lines of logic. Extract helpers when a function grows, e.g. `discsOverlap` extracted from `classifySwallow` in `packages/shared/src/swallow.ts`.
- React components may exceed this (warn-level only), but extract subcomponents and hooks for logic.
- Maximum 3 parameters (`max-params`). Above that, pass an object: `stepHole(pos, input, { speed, dt, bounds })` in `apps/client/src/input/useHoleControls.ts`; `classifySwallow(hole, prop)` takes two object arguments.
- Use named interfaces for object parameters (`PropQuery`, `MoveInput`, `Bounds`).
- Return new objects for value types. Shared geometry is immutable: `add`, `sub`, `scale` return new `Vec2` values (`packages/shared/src/vec2.ts`).
- Mutable state lives in explicit module-level stores (`apps/client/src/holeState.ts`, `apps/client/src/game/store.ts`) and is updated through named setters.
- Subscription functions return an unsubscribe callback, which is used directly as a React effect cleanup (`useEffect(subscribeKeys, [])`).

## Module Design

- Named exports only. No default exports in the source tree, except the Vite and ESLint config files (`vite.config.ts`, `eslint.config.mjs`).
- Export interfaces and pure functions from `packages/shared/src/` modules; keep helpers like `discsOverlap` and `integrate` module-private.
- Only `packages/shared/src/index.ts` and `apps/server/src/index.ts` exist. `packages/shared/src/index.ts` is the public surface of the shared package.
- Pure, renderer-free, testable logic goes in `packages/shared/src/`. Client and server consume it via `@gape/shared`.
- Client-only state, rendering, and input live in `apps/client/src/`. Keep physics and containment math out of React components.

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

```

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

- Pure functions in `packages/shared` take plain data (`Vec2`, `Disc`, `PropQuery`) and return new values; they have no renderer or DOM dependency and are unit-tested under `packages/shared/src/__tests__/`.
- The client separates two state domains on purpose: per-frame simulation state lives in mutable singletons (`holeState`, `propRuntime`, `placedProps`) mutated inside `useFrame`; UI-facing state lives in an external store (`game/store.ts`) that only pushes on change.
- Dependency direction is one-way: `apps/* → packages/shared`. `packages/shared` imports nothing from the apps.
- Build order is enforced by Turborepo (`turbo.json` `dependsOn: ["^build"]`), so `@gape/shared` is compiled to `dist/` before client and server consume it through its `exports` map.

## Layers

- Purpose: Deterministic, testable game rules and math.
- Location: `packages/shared/src/`
- Contains: `vec2.ts`, `footprint.ts` (`fitsInHole`, `containment`), `movement.ts` (`clampToBounds`, `desiredDir`, `clampDt`, `stepHole`), `controls.ts` (`isMoveKey`, `keysToDir`), `tiers.ts` (`TIERS`, `tierAt`, `advanceTier`), `layout.ts` (`mulberry32`, `placeProps`), `swallow.ts` (`classifySwallow`), `swallowStep.ts` (`stepProp` motion state machine), `growth.ts` (`initialGrowth`, `applyEaten`, `itemsToGrowAt`), `manifest.ts` (types only).
- Depends on: nothing outside the package.
- Used by: `apps/client` (input, swallow system, layout) and `apps/server` (declared dependency, not yet imported).
- Purpose: Concrete prop catalogue typed against the shared schema.
- Location: `apps/client/src/content/manifest.ts`
- Contains: the `MANIFEST` constant with six prop archetypes (`pebble`, `cone`, `bin`, `lamp`, `crate`, `kiosk`).
- Depends on: `ContentManifest` type from `@gape/shared`.
- Used by: `apps/client/src/game/propsRuntime.ts`, `apps/client/src/game/swallowSystem.ts`.
- Purpose: Owns the live simulation for the single local player.
- Location: `apps/client/src/game/` and `apps/client/src/holeState.ts`
- Contains: prop placement and motion map, swallow/score step, HUD store.
- Depends on: `@gape/shared`, content manifest, `holeState`.
- Used by: scene components (`Props.tsx`, `Hud.tsx`).
- Purpose: Translate state to Three.js objects each frame.
- Location: `apps/client/src/scene/`
- Contains: R3F components and GLSL/geometry helpers.
- Depends on: `holeState`, `game/*`, `@react-three/fiber`, `@react-three/drei`, `three`.
- Used by: `apps/client/src/App.tsx`.
- Purpose: Convert keyboard and pointer events into hole motion.
- Location: `apps/client/src/input/useHoleControls.ts`
- Depends on: `holeState`, `@gape/shared` (`keysToDir`, `stepHole`, `clampDt`).
- Used by: `apps/client/src/scene/Scene.tsx` (hook call; per-frame `useFrame` integration lives here).
- Purpose: Future authoritative match host.
- Location: `apps/server/src/`
- Contains: `Server` instance, `match` room definition, port resolution from `PORT` (default `2567`).
- Depends on: `@colyseus/core`, `@gape/shared` (declared, unused).
- Used by: nothing at runtime beyond `pnpm dev:server` / `start`.

## Data Flow

### Primary Frame Path (client)

### Tap-to-Move

### Server Path (not yet active)

- Per-frame simulation: mutable singletons (`holeState`, `placedProps`, `propRuntime`, `growth`). Never stored in React state.
- UI: external store in `apps/client/src/game/store.ts`, consumed via `useSyncExternalStore`.
- Server: none yet; P2 plans schema state on `MatchRoom`.

## Key Abstractions

- Purpose: 2D circle used for hole and footprint checks.
- Definition: `packages/shared/src/footprint.ts`
- Pattern: Plain object `{ center: Vec2, r: number }`; containment rule is `dist(centers) + obj.r ≤ hole.r`.
- Purpose: Catalogue entry, placed instance, and per-instance motion state.
- Examples: `packages/shared/src/manifest.ts` (`PropDef`), `packages/shared/src/layout.ts` (`PlacedProp`), `packages/shared/src/swallowStep.ts` (`PropMotion`, phase `'idle' | 'sinking' | 'toppling' | 'settled' | 'gone'`).
- Pattern: Data-only interfaces; behavior lives in exported functions.
- Purpose: Keep functions within the three-parameter limit set by the project quality gates.
- Examples: `StepCtx` in `apps/client/src/game/swallowSystem.ts`, `StepCtx`/`MoveInput` in `packages/shared/src/movement.ts`, `StepInput` in `packages/shared/src/swallowStep.ts`.
- Pattern: `fn(state, { ...config })`.
- Purpose: Hole size progression.
- Examples: `packages/shared/src/tiers.ts` (`TIERS`, `tierAt`, `advanceTier`), `packages/shared/src/growth.ts`.
- Pattern: Static table lookup; `isMaxTier` guards the top.
- Purpose: Draw the hole without CSG geometry.
- Examples: `apps/client/src/scene/holeShader.ts` used by `apps/client/src/scene/Ground.tsx`.
- Pattern: Uniform `uHoleCenter` updated per frame from `holeState.pos`.

## Entry Points

- Location: `apps/client/index.html` → `apps/client/src/main.tsx`
- Triggers: Vite dev server (`pnpm dev:client`) or static build served from `apps/client/dist`.
- Responsibilities: Mount React root and CSS (`apps/client/src/styles.css`).
- Location: `apps/server/src/index.ts`
- Triggers: `pnpm dev:server` (`tsx watch`) or `node dist/index.js` after `build`.
- Responsibilities: Build `Server`, register `MatchRoom`, listen on `PORT` or `2567`.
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

### Game rules inside React components

### Importing app code from shared

## Error Handling

- Input sanitization: `clampDt` caps frame delta to avoid teleporting after tab refocus (`packages/shared/src/movement.ts`, used in `apps/client/src/input/useHoleControls.ts`).
- Port validation with fallback and warning: `apps/server/src/index.ts`.
- Non-null assertion on a definition lookup in `apps/client/src/game/swallowSystem.ts` (`DEFS.get(placed.defId)!`), which assumes manifest ids are consistent.
- Startup failure sets `process.exitCode = 1` in `apps/server/src/index.ts`.
- Missing `#root` throws in `apps/client/src/main.tsx`.

## Cross-Cutting Concerns

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
