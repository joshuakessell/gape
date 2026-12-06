---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
# Technology Stack

**Analysis Date:** 2026-12-06

## Languages

**Primary:**
- TypeScript 6.0.3 - All application and shared-package source: `apps/client/src/**/*.{ts,tsx}`, `apps/server/src/**/*.ts`, `packages/shared/src/**/*.ts`
- TSX (React JSX, `"jsx": "react-jsx"`) - Client UI and R3F scene: `apps/client/src/App.tsx`, `apps/client/src/scene/*.tsx`, `apps/client/src/Hud.tsx`

**Secondary:**
- CSS - Global styles and mobile touch handling: `apps/client/src/styles.css`
- GLSL (embedded in TS strings) - Hole cutout shader: `apps/client/src/scene/holeShader.ts`
- HTML - Vite entry document: `apps/client/index.html`
- Markdown - Project docs and phase plans: `README.md`, `docs/plans/phase-0.md`

## Runtime

**Environment:**
- Node.js: `engines.node` is `>=20.19` (`package.json`). The README states "Node ≥ 22" (`README.md`). The two are inconsistent; Node 22 is the documented target.
- Browser: client renders with WebGL via three.js; targets desktop and mobile browsers (touch handling via `touch-action:none` in `apps/client/src/styles.css`).
- Module system: ESM throughout (`"type": "module"` in every `package.json`).

**Package Manager:**
- pnpm 10.27.0 (declared via `packageManager` in `/home/claude/gape/package.json`)
- Workspace definition: `/home/claude/gape/pnpm-workspace.yaml` (`apps/*`, `packages/*`)
- Settings: `/home/claude/gape/.npmrc` (`auto-install-peers=true`, `strict-peer-dependencies=false`, `public-hoist-pattern[]=*three*` so three.js resolves to a single instance)
- Lockfile: present - `/home/claude/gape/pnpm-lock.yaml` (lockfileVersion 9.0)

## Monorepo Orchestration

- Turborepo 2.10.0 (devDependency in root `package.json`)
- Task graph: `/home/claude/gape/turbo.json`
  - `build`, `typecheck`, `test`, `test:coverage` depend on `^build` (upstream workspace builds first)
  - `dev` is non-cached and persistent
  - Build outputs: `dist/**`; coverage outputs: `coverage/**`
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

**Core (client):**
- React 19.2.7 (`react`, `react-dom`) - UI shell and HUD; HUD reads state via `useSyncExternalStore` (`apps/client/src/game/store.ts`)
- @react-three/fiber 9.6.1 - React renderer for three.js; `<Canvas>` in `apps/client/src/App.tsx`
- @react-three/drei 10.7.7 - R3F helpers: `OrthographicCamera` (`apps/client/src/scene/CameraRig.tsx`), `Stats` (`apps/client/src/App.tsx`)
- three 0.184.0 (`@types/three` 0.184.1) - 3D rendering engine

**Core (server):**
- @colyseus/core 0.17.44 - Room/Server runtime (`apps/server/src/index.ts`, `apps/server/src/rooms/MatchRoom.ts`). The `colyseus` meta-package is intentionally not used because its default uWebSockets transport pulls a git dependency (comment in `apps/server/src/index.ts`). No transport is attached yet (planned P2: `@colyseus/ws-transport`).

**Testing:**
- Vitest 4.1.9 - Unit tests for `@gape/shared`; config at `/home/claude/gape/packages/shared/vitest.config.ts` (`include: src/**/*.test.ts`)
- @vitest/coverage-v8 4.1.9 - Coverage provider; 80% thresholds for lines, functions, branches, statements

**Build/Dev:**
- Vite 8.1.0 - Dev server and bundler for the client; config at `/home/claude/gape/apps/client/vite.config.ts` (`server.host: true` for LAN/phone testing)
- @vitejs/plugin-react 6.0.3 - Vite React plugin
- TypeScript 6.0.3 - Type checking and `tsc` builds; base config `/home/claude/gape/tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters`)
- tsx 4.19.2 - Dev runner for the server (`tsx watch src/index.ts`)
- ESLint 9.39.4 (lockfile) with `@eslint/js` and typescript-eslint 8.62.0 (lockfile) - Config: `/home/claude/gape/eslint.config.mjs`
- Turborepo 2.10.0 - See Monorepo Orchestration above

## Key Dependencies

**Critical:**
- `three` 0.184.0 - Entire 3D pipeline; must remain a single instance across R3F and drei (enforced by `.npmrc` hoist)
- `@react-three/fiber` 9.6.1 - Bridges React state to the render loop; the project's rule is that per-frame state is mutated in `useFrame` refs, not React `setState`, per `docs/plans/phase-0.md`
- `@colyseus/core` 0.17.44 - Server-side networking foundation; authoritative tick and state sync are not yet implemented
- `@gape/shared` (workspace) - Holds movement, containment, tier, and swallow logic used by both client and server (`packages/shared/src/`)

**Infrastructure:**
- `@types/node` 22.10.x - Server Node typings (`apps/server/package.json`)
- `@types/react` 19.2.17, `@types/react-dom` 19.2.3 - React typings
- `zustand` - Present in `pnpm-lock.yaml` only as a transitive dependency (of R3F/drei). The source does not import it directly; the HUD store is hand-rolled in `apps/client/src/game/store.ts`. The phase plan mentions zustand 5.0, but it is not a declared dependency.
- `turbo` 2.10.0, `eslint` 9.39.4, `typescript-eslint` 8.62.0 - Root devDependencies (lockfile versions; manifests specify caret ranges)

**Planned, not yet present:**
- Rapier (physics, P6), powerups (P7), asset pipeline in `packages/content` (P1). None are declared in any `package.json`.

## Configuration

**Environment:**
- Only one environment variable is read by source code: `PORT` (`apps/server/src/index.ts`), defaulting to `2567` when unset or invalid.
- `import.meta.env.DEV` is used to show the FPS overlay (`apps/client/src/App.tsx`). This is Vite-provided, not a user-set variable.
- `/home/claude/gape/.env.example` documents `PORT=2567` for the server. The `.env` and `.env.*` files are git-ignored (`/home/claude/gape/.gitignore`). No `.env` file is present in the repository.
- Client has no environment variables defined.

**Build:**
- `/home/claude/gape/tsconfig.base.json` - Shared compiler options; extended by each workspace `tsconfig.json`
- `/home/claude/gape/apps/client/tsconfig.json` - `noEmit`, DOM libs, `react-jsx`
- `/home/claude/gape/packages/shared/tsconfig.build.json` - Emits `dist/` consumed by workspace dependents
- `/home/claude/gape/apps/client/vite.config.ts`, `/home/claude/gape/packages/shared/vitest.config.ts`, `/home/claude/gape/turbo.json`, `/home/claude/gape/eslint.config.mjs`
- Client build script: `tsc -p tsconfig.json && vite build`
- Server build script: `tsc -p tsconfig.json`; run with `node dist/index.js`

**Lint gates (`eslint.config.mjs`):** max 20 lines per function, max 3 params, max depth 2, max 200 lines per file, max 15 statements, complexity 12. Errors in `packages/shared/src`; warnings in `apps/**/src`; relaxed in tests.

## Platform Requirements

**Development:**
- Node.js 22 (documented) or >=20.19 (engines)
- pnpm 10.27.0
- A modern browser with WebGL for the client
- Phone testing over LAN via the URL Vite prints (`apps/client/vite.config.ts`)

**Production (planned, not configured in repo):**
- Client: static hosting on Vercel ("→ Vercel later" in `README.md`). No `vercel.json` is present.
- Server: Fly.io ("→ Fly.io later" in `README.md`). No `fly.toml` or Dockerfile is present. Server currently listens on a plain TCP port via `Server.listen(port)`.
- No CI configuration is present (no `.github/workflows/`).

---

*Stack analysis: 2026-12-06*
