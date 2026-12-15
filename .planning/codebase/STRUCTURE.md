---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
# Codebase Structure

**Analysis Date:** 2026-12-06

## Directory Layout

```
gape/
├── apps/
│   ├── client/                  # Vite + React 19 + R3F browser game (→ Vercel later)
│   │   ├── index.html           # Vite HTML entry
│   │   ├── vite.config.ts       # Vite + React plugin, server.host enabled for LAN
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── main.tsx         # React root, StrictMode
│   │       ├── App.tsx          # <Canvas> + <Stats> + <Hud>
│   │       ├── Hud.tsx          # HUD overlay (score/tier)
│   │       ├── holeState.ts     # Mutable per-frame singleton
│   │       ├── styles.css
│   │       ├── vite-env.d.ts
│   │       ├── content/         # Concrete game content
│   │       │   └── manifest.ts  # MANIFEST: prop archetypes
│   │       ├── game/            # Non-render game runtime
│   │       │   ├── propsRuntime.ts
│   │       │   ├── store.ts     # HUD external store
│   │       │   └── swallowSystem.ts
│   │       ├── input/
│   │       │   └── useHoleControls.ts
│   │       └── scene/           # R3F components and render helpers
│   │           ├── Scene.tsx
│   │           ├── CameraRig.tsx
│   │           ├── Ground.tsx
│   │           ├── Hole.tsx
│   │           ├── Props.tsx
│   │           ├── holeShader.ts
│   │           ├── propGeometry.ts
│   │           └── propTransforms.ts
│   └── server/                  # Colyseus 0.17 match server stub (→ Fly.io later)
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts         # Server bootstrap
│           └── rooms/
│               └── MatchRoom.ts # Room stub (P2 adds schema, tick)
├── packages/
│   ├── shared/                  # Pure TS game logic, TDD'd, used by client and server
│   │   ├── vitest.config.ts
│   │   ├── tsconfig.json
│   │   ├── tsconfig.build.json  # Emits dist/ for workspace consumers
│   │   └── src/
│   │       ├── index.ts         # Barrel re-export
│   │       ├── vec2.ts
│   │       ├── footprint.ts
│   │       ├── movement.ts
│   │       ├── controls.ts
│   │       ├── tiers.ts
│   │       ├── layout.ts
│   │       ├── manifest.ts      # ContentManifest types only
│   │       ├── swallow.ts
│   │       ├── swallowStep.ts
│   │       ├── growth.ts
│   │       └── __tests__/       # Vitest specs, one per module
│   ├── content/                 # Placeholder (README only; asset manifest lands P1)
│   ├── tooling/                 # Placeholder (README only)
│   └── e2e/                     # Placeholder (README only)
├── docs/
│   └── plans/
│       └── phase-0.md           # Phase 0 implementation plan
├── .planning/
│   └── codebase/                # Generated codebase maps (this directory)
├── package.json                 # Root scripts, devDependencies (eslint, turbo, typescript)
├── pnpm-workspace.yaml          # Workspace globs: apps/*, packages/*
├── pnpm-lock.yaml
├── turbo.json                   # Task graph (build, dev, typecheck, test, test:coverage)
├── tsconfig.base.json           # Shared compiler options (strict, noUnusedLocals, etc.)
├── eslint.config.mjs            # Flat ESLint config for the repo
├── .npmrc
├── .env.example                 # Template only; .env is gitignored
├── .gitignore
└── README.md
```

## Directory Purposes

**`apps/client/src/scene/`:**
- Purpose: Everything that renders into the R3F `<Canvas>`.
- Contains: Function components using `useFrame`, shader source, geometry and transform helpers for instanced props.
- Key files: `apps/client/src/scene/Scene.tsx` (composition root), `apps/client/src/scene/Props.tsx` (instanced props and per-frame swallow call), `apps/client/src/scene/CameraRig.tsx`.

**`apps/client/src/game/`:**
- Purpose: Client-side simulation that is not tied to a specific render component.
- Contains: Prop placement and motion store (`propsRuntime.ts`), swallow step (`swallowSystem.ts`), HUD external store (`store.ts`).
- Key files: `apps/client/src/game/swallowSystem.ts`.

**`apps/client/src/input/`:**
- Purpose: Keyboard and pointer input to hole motion.
- Contains: One hook, `useHoleControls.ts`, which also runs the per-frame movement integration.

**`apps/client/src/content/`:**
- Purpose: Game data constants. Placeholder primitives until GLB assets arrive in P1.
- Contains: `manifest.ts`.

**`packages/shared/src/`:**
- Purpose: Renderer-free game rules. The only package imported by both apps.
- Contains: Flat modules, each with an exported function set and types. `index.ts` re-exports all modules.
- Key files: `movement.ts`, `footprint.ts`, `swallowStep.ts`, `layout.ts`.

**`packages/shared/src/__tests__/`:**
- Purpose: Unit tests for each shared module.
- Contains: `<module>.test.ts` files (`controls`, `footprint`, `growth`, `layout`, `movement`, `swallow`, `swallowStep`, `tiers`, `vec2`).

**`apps/server/src/rooms/`:**
- Purpose: Colyseus room definitions.
- Contains: `MatchRoom.ts` only.

**`packages/content/`, `packages/tooling/`, `packages/e2e/`:**
- Purpose: Reserved for later phases. Each has only a `package.json` and a `README.md`.
- Generated: No
- Committed: Yes

**`docs/plans/`:**
- Purpose: Phase planning documents.
- Contains: `phase-0.md`.

**`.planning/codebase/`:**
- Purpose: Output of codebase mapping for GSD commands.
- Generated: Yes
- Committed: Per project policy (not gitignored)

## Key File Locations

**Entry Points:**
- `apps/client/src/main.tsx`: Browser entry, mounts React.
- `apps/client/index.html`: HTML shell that loads `main.tsx`.
- `apps/server/src/index.ts`: Server entry.

**Configuration:**
- `package.json`: Root scripts (`dev`, `build`, `typecheck`, `test`, `lint`).
- `turbo.json`: Task pipeline with `^build` dependencies.
- `tsconfig.base.json`: Base TypeScript options extended by each package.
- `apps/client/vite.config.ts`: Vite configuration.
- `eslint.config.mjs`: Lint rules.
- `pnpm-workspace.yaml`: Workspace membership.
- `.env.example`: Env var template (copy to `.env`, never commit `.env`).

**Core Logic:**
- `packages/shared/src/movement.ts`: Hole movement and clamping.
- `packages/shared/src/footprint.ts`: Containment rule.
- `packages/shared/src/swallowStep.ts`: Prop motion state machine.
- `packages/shared/src/layout.ts`: Seeded prop placement.
- `apps/client/src/game/swallowSystem.ts`: Per-frame swallow orchestration.
- `apps/client/src/holeState.ts`: Shared mutable glue state.

**Testing:**
- `packages/shared/src/__tests__/`: All unit tests.
- `packages/shared/vitest.config.ts`: Vitest configuration.

## Naming Conventions

**Files:**
- React components: PascalCase `.tsx` (`Scene.tsx`, `CameraRig.tsx`, `Hud.tsx`, `App.tsx`).
- Non-component TypeScript modules: camelCase `.ts` (`holeState.ts`, `swallowSystem.ts`, `propsRuntime.ts`, `useHoleControls.ts`).
- Shared package modules: camelCase `.ts` (`footprint.ts`, `swallowStep.ts`).
- Server rooms: PascalCase `.ts` (`MatchRoom.ts`).
- Tests: `<module>.test.ts` inside `__tests__/`.

**Directories:**
- Lowercase single words (`scene`, `game`, `input`, `content`, `rooms`).
- Workspace packages: `apps/<name>` and `packages/<name>`, scoped as `@gape/<name>`.

**Identifiers:**
- Prop ids are lowercase strings (`pebble`, `cone`, `bin`, `lamp`, `crate`, `kiosk`) matching `apps/client/src/content/manifest.ts`.
- Constants in SCREAMING_SNAKE_CASE (`PLAY_BOUNDS`, `HOLE_SPEED`, `MAX_DT`, `TIERS`).

## Where to Add New Code

**New pure game rule (movement, scoring, tiers, layout):**
- Implementation: `packages/shared/src/<topic>.ts`
- Export it from `packages/shared/src/index.ts`
- Test: `packages/shared/src/__tests__/<topic>.test.ts`

**New R3F visual element:**
- Implementation: `apps/client/src/scene/<Name>.tsx`, then add it to `apps/client/src/scene/Scene.tsx`.
- Per-frame logic: read from `holeState` or the relevant singleton inside `useFrame`; do not use React state.

**New client game system (per-frame orchestration):**
- Implementation: `apps/client/src/game/<name>System.ts`, called from a `useFrame` in a scene component.

**New prop archetype:**
- Data: add an entry to `MANIFEST.props` in `apps/client/src/content/manifest.ts`.
- Behavior: none needed if the existing shape/topple/class fields cover it.

**New input binding:**
- Implementation: `apps/client/src/input/useHoleControls.ts`. Add key codes to `isMoveKey` / `KEY_VECTORS` in `packages/shared/src/controls.ts` if they are movement keys.

**New HUD element:**
- Component: `apps/client/src/Hud.tsx`. Store data: `apps/client/src/game/store.ts` via `setHud` (extend `HudSnapshot` and the setter).

**New server room or message handler (P2+):**
- Room: `apps/server/src/rooms/<Name>Room.ts`, register in `apps/server/src/index.ts` with `gameServer.define(...)`.
- Any rule both sides need goes into `packages/shared/src/` first.

**Shared UI or cross-app helper:**
- Pure: `packages/shared/src/`. Browser-only: `apps/client/src/`. Server-only: `apps/server/src/`.

**Content assets (P1+):**
- Planned home: `packages/content/`, currently a README placeholder.

## Special Directories

**`apps/client/dist/`, `apps/server/dist/`, `packages/shared/dist/`:**
- Purpose: Build output consumed through package `exports` and `start` scripts.
- Generated: Yes
- Committed: No (`dist/` is gitignored)

**`.turbo/`:**
- Purpose: Turborepo task cache.
- Generated: Yes
- Committed: No (gitignored)

**`node_modules/`:**
- Purpose: pnpm install output, linked per workspace.
- Generated: Yes
- Committed: No (gitignored)

**`coverage/`:**
- Purpose: Vitest coverage output from `test:coverage`.
- Generated: Yes
- Committed: No (gitignored)

**`.claude/`:**
- Purpose: Installed tooling configuration. Excluded from this map by request.

---

*Structure analysis: 2026-12-06*
