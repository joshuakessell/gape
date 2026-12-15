---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
# Coding Conventions

**Analysis Date:** 2026-12-06

## Naming Patterns

**Files:**
- Modules in `packages/shared/src/` and `apps/client/src/` use lowerCamelCase: `swallowStep.ts`, `footprint.ts`, `holeState.ts`, `propTransforms.ts`, `useHoleControls.ts`.
- React components use PascalCase filenames: `apps/client/src/App.tsx`, `apps/client/src/Hud.tsx`, `apps/client/src/scene/Hole.tsx`, `apps/client/src/scene/CameraRig.tsx`.
- Server room classes use PascalCase: `apps/server/src/rooms/MatchRoom.ts`.
- Test files are `<module>.test.ts` inside a `__tests__/` directory: `packages/shared/src/__tests__/swallow.test.ts` tests `packages/shared/src/swallow.ts`.
- Entry barrels are `index.ts` (`packages/shared/src/index.ts`, `apps/server/src/index.ts`).

**Functions:**
- camelCase verbs for behavior: `classifySwallow`, `fitsInHole`, `applyEaten`, `itemsToGrowAt`, `clampDt`, `keysToDir`, `stepHole`.
- React hooks use the `use` prefix: `useHoleControls` in `apps/client/src/input/useHoleControls.ts`.
- Event handlers are named `on<Event>`: `onGroundPointerDown`, `onKey`, `onJoin`, `onLeave`, `onCreate` (`apps/server/src/rooms/MatchRoom.ts`).
- Subscription helpers are named `subscribe<Thing>` and return an unsubscribe function: `subscribeHud` in `apps/client/src/game/store.ts`, `subscribeKeys` in `apps/client/src/input/useHoleControls.ts`.
- Getter/setter pairs for external stores use `get<Thing>` / `set<Thing>`: `getHud` / `setHud` in `apps/client/src/game/store.ts`.
- Pure geometry helpers are short and unprefixed: `add`, `sub`, `scale`, `len`, `dist2`, `normalize` in `packages/shared/src/vec2.ts`.

**Variables:**
- camelCase for locals and module-level `let` state: `let snapshot` in `apps/client/src/game/store.ts`.
- SCREAMING_SNAKE_CASE for tunable constants: `HOLE_SPEED`, `MAX_DT`, `PLAY_BOUNDS` in `apps/client/src/holeState.ts`; `MANIFEST` in `apps/client/src/content/manifest.ts`.
- Short math names are normal in geometry code: `x`, `z`, `r`, `dt`, `a`, `b`.

**Types:**
- PascalCase for interfaces and type aliases: `Vec2`, `Disc`, `PropQuery`, `HudSnapshot`, `Tier`, `Bounds`, `MoveInput`, `SwallowVerdict`.
- Prefer `interface` for object shapes (`packages/shared/src/vec2.ts`, `packages/shared/src/tiers.ts`); use `type` for unions and aliases (`export type SwallowVerdict = 'swallow' | 'topple' | 'none';` in `packages/shared/src/swallow.ts`, `type Listener = () => void;` in `apps/client/src/game/store.ts`).
- Shared data structures carry explicit `readonly` arrays where mutation is not intended: `export const TIERS: readonly Tier[]` in `packages/shared/src/tiers.ts`.
- Use `import type { ... }` for type-only imports (enforced by `verbatimModuleSyntax` in `tsconfig.base.json`).

## Code Style

**Formatting:**
- No Prettier or Biome config is present. Formatting is by convention:
  - Single quotes for strings in TypeScript (`packages/shared/src/swallow.ts`, `apps/client/src/input/useHoleControls.ts`).
  - Semicolons on all statements.
  - 2-space indentation.
  - Trailing commas in multi-line literals and parameter-free objects.
  - Lines are generally kept under ~120 characters; long test assertions in `packages/shared/src/__tests__/swallow.test.ts` are the upper end.
- Use the same style in new files. JSX attributes use double quotes only where the JSX already does.

**Linting:**
- ESLint flat config at `eslint.config.mjs`, built on `@eslint/js` recommended and `typescript-eslint` recommended.
- Structural complexity gates are enforced via `eslint.config.mjs`:
  - `max-lines-per-function`: 20 (skip blank lines and comments, IIFEs included).
  - `max-params`: 3.
  - `max-depth`: 2.
  - `max-lines`: 200 per file.
  - `max-statements`: 15 per function.
  - `complexity`: 12.
- Gate severity by location:
  - `packages/shared/src/**/*.ts` (excluding tests): **error**.
  - `apps/**/src/**/*.{ts,tsx}`: **warn** (JSX-heavy code is allowed to be longer).
  - Test files under `__tests__/` and `*.test.ts`: gates disabled for length and statements.
- Run with `pnpm lint` (root script `eslint .`).
- Compiler strictness in `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnusedLocals`, `noUnusedParameters`. Array and record indexing returns `T | undefined`; handle it, e.g. `TIERS[hud.tier]?.name ?? ''` in `apps/client/src/Hud.tsx`.
- Use `override` on subclass members (required by `noImplicitOverride`), as in `apps/server/src/rooms/MatchRoom.ts`.

## Import Organization

**Order (observed):**
1. Package imports (`@gape/shared`, `react`, `@react-three/fiber`, `vitest`).
2. Relative imports for sibling modules, most local last (`import { HOLE_SPEED, ... } from '../holeState';`).

Grouping is not enforced by a tool; follow the pattern above by hand.

**Path Aliases:**
- None configured. Cross-package imports use the workspace name `@gape/shared`. Inside a package, relative paths are used.

**Extensions in relative imports differ by package:**
- `packages/shared/src/` and `apps/server/src/` use explicit `.js` extensions because of ESM output: `import { dist2 } from './vec2.js';` (`packages/shared/src/swallow.ts`), `import { MatchRoom } from './rooms/MatchRoom.js';` (`apps/server/src/index.ts`).
- `apps/client/src/` omits extensions: `import { Hud } from './Hud';` (`apps/client/src/App.tsx`).
- Follow the local package style when adding files.

**Barrel files:**
- `packages/shared/src/index.ts` re-exports every public module with `export * from './<module>.js';`. New shared modules must be added here to be importable as `@gape/shared`.
- Client code does not use barrels; it imports from concrete files.

## Error Handling

**Patterns:**
- Pure logic does not throw. It returns a discriminated value or a clamped result: `classifySwallow` returns `'swallow' | 'topple' | 'none'`, `normalize` returns `{ x: 0, z: 0 }` for zero-length input (`packages/shared/src/vec2.ts`), `clampDt` bounds time steps.
- Guard clauses with early return are the norm: `if (score === snapshot.score && tier === snapshot.tier) return;` in `apps/client/src/game/store.ts`; `if (!isMoveKey(e.code)) return;` in `apps/client/src/input/useHoleControls.ts`.
- Startup invariants throw synchronously: `if (!root) throw new Error('missing #root element');` in `apps/client/src/main.tsx`.
- Invalid external input degrades with a warning, not a failure: an invalid `PORT` falls back to `2567` with `console.warn` in `apps/server/src/index.ts`.
- Async startup uses promise chaining with a `.catch` that logs and exits: `apps/server/src/index.ts`.
- `try`/`catch` is not used in the current source.

## Logging

**Framework:** `console` only. No logger library is present.

**Patterns:**
- Prefix server log lines with a bracketed tag: `[gape]` in `apps/server/src/index.ts`, `[match]` in `apps/server/src/rooms/MatchRoom.ts`.
- Use `console.log` for lifecycle events, `console.warn` for recoverable config issues, `console.error` for fatal startup failures.
- The client does not log. Do not add per-frame logging; the render loop runs inside `useFrame` (see `apps/client/src/input/useHoleControls.ts`).

## Comments

**When to Comment:**
- Explain the why, especially for non-obvious decisions and workarounds. Examples: the three.js hoisting note in `.npmrc`, the `setHud` change-detection comment in `apps/client/src/game/store.ts`, the focus-loss key clearing comment in `apps/client/src/input/useHoleControls.ts`.
- Mark future work with a phase tag: `// P2: define schema state, ...` in `apps/server/src/rooms/MatchRoom.ts`. Phase tags refer to the roadmap in `README.md` and `docs/plans/phase-0.md`.
- Do not restate what the code does.

**JSDoc/TSDoc:**
- Use `/** ... */` on exported functions and interfaces to describe behavior and rules: `/** Fully inside the hole → swallow. ... */` in `packages/shared/src/swallow.ts`; `/** A point/vector on the ground plane (xz; y is up and intentionally absent). */` in `packages/shared/src/vec2.ts`.
- Use `//` line comments for file-level context at the top of a module, e.g. `apps/client/src/game/store.ts`.
- No `@param`/`@returns` tags are used.

## Function Design

**Size:**
- Keep functions under 20 lines of logic. Extract helpers when a function grows, e.g. `discsOverlap` extracted from `classifySwallow` in `packages/shared/src/swallow.ts`.
- React components may exceed this (warn-level only), but extract subcomponents and hooks for logic.

**Parameters:**
- Maximum 3 parameters (`max-params`). Above that, pass an object: `stepHole(pos, input, { speed, dt, bounds })` in `apps/client/src/input/useHoleControls.ts`; `classifySwallow(hole, prop)` takes two object arguments.
- Use named interfaces for object parameters (`PropQuery`, `MoveInput`, `Bounds`).

**Return Values:**
- Return new objects for value types. Shared geometry is immutable: `add`, `sub`, `scale` return new `Vec2` values (`packages/shared/src/vec2.ts`).
- Mutable state lives in explicit module-level stores (`apps/client/src/holeState.ts`, `apps/client/src/game/store.ts`) and is updated through named setters.
- Subscription functions return an unsubscribe callback, which is used directly as a React effect cleanup (`useEffect(subscribeKeys, [])`).

## Module Design

**Exports:**
- Named exports only. No default exports in the source tree, except the Vite and ESLint config files (`vite.config.ts`, `eslint.config.mjs`).
- Export interfaces and pure functions from `packages/shared/src/` modules; keep helpers like `discsOverlap` and `integrate` module-private.

**Barrel Files:**
- Only `packages/shared/src/index.ts` and `apps/server/src/index.ts` exist. `packages/shared/src/index.ts` is the public surface of the shared package.

**Where logic lives:**
- Pure, renderer-free, testable logic goes in `packages/shared/src/`. Client and server consume it via `@gape/shared`.
- Client-only state, rendering, and input live in `apps/client/src/`. Keep physics and containment math out of React components.

---

*Convention analysis: 2026-12-06*
