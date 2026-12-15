# Walking Skeleton — gape

**Phase:** 1
**Generated:** 2026-12-06
**Kind:** Brownfield walking skeleton. An earlier scaffold (fixed iso camera, shader-cutout hole, swallow-and-grow loop, `@gape/shared` with 59 passing tests) already ships on `main`, outside this roadmap. This skeleton is the thinnest end-to-end *round loop* built on top of that code, plus the CI gate. It does not re-scaffold the app.

## Capability Proven End-to-End

On a phone or desktop browser, a player taps **Play** on the Title screen, plays a 60-second round (swallowing and the clock run only while the round runs), sees **Results** with score, stage and time survived when the timer hits zero, and taps **Play Again** to start a fresh round with no page reload; every pull request runs lint, typecheck, unit tests and build in CI.

Delivered in wave 1 by plan `01-01` (tracer task, plus Back to Title and double-tap guards) and plan `01-08` (CI gate), which run in parallel. The tracer's automated proof is a node-environment Vitest test that drives Title → Play → countdown → Results → Play Again through the real shared rules, session module, game loop and HUD store. Plan `01-02` (wave 2) moves hole movement into the same gated step, so from then on the hole also moves only while the round runs.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Existing Vite 8 + React 19 + React Three Fiber 9 + three 0.184 (no change) | Locked by PROJECT.md ("stay on the web stack"); the core already runs on it |
| Game rules | Pure TypeScript in `@gape/shared` (`round.ts` now, `stick.ts` in plan 01-04), unit-tested, 80% coverage gate, lint gates as errors | Rules must stay renderer-free so a future server can reuse them (CLAUDE.md constraint) |
| Data layer | **Not applicable.** No database, no persistence, no network calls | Client-only single-player demo; all state lives in memory and a reload starts fresh |
| Auth | **Not applicable.** No accounts | Accounts are out of scope (REQUIREMENTS.md Out of Scope) |
| Server / API | **Not applicable.** `apps/server` stays a compile-only stub and is not used | Multiplayer is v2; the round loop is client-only |
| Runtime state | Per-frame mutable singletons (`holeState`, `propRuntime`, `session.round`) mutated inside one gated simulation step `stepGame` registered with `useFrame(..., -1)` in `Scene.tsx` (plan 01-01 gates swallowing and the clock; plan 01-02 adds hole movement at the front); React only reads an external HUD store via `useSyncExternalStore` | Existing project rule: no React state per frame; one loop makes move → swallow → score → tick ordering explicit and makes pause a status check |
| File names vs 01-PATTERNS.md | PATTERNS.md proposed `game/roundRuntime.ts` and `game/useGameLoop.ts`; the plans use `game/session.ts` (the `round` holder lives with the only module allowed to change it) and `game/gameLoop.ts` (a plain `stepGame` function registered once in `Scene.tsx`, not a hook) | A plain function can be called directly by node-environment tests without React, and keeping the round holder in `session.ts` keeps the single-writer rule in one file |
| Transitions ("routing") | No URL router. The visible screen (`title` / `playing` / `paused` / `results`) is derived from `round.state.status` inside `apps/client/src/game/session.ts`, the only module allowed to change round status or reset state | One writer means pause, results and Play Again cannot drift; later phases (physics bodies, rivals) add one line each to `resetGame()` |
| Reset | `resetGame()` in `session.ts` is the single explicit reset list (round, hole, props, epoch for the camera snap); singletons are mutated in place, never re-created, and the layout seed stays fixed | FND-01; components hold references to `propRuntime`/`placedProps`; same seed makes "back to start state" exact |
| Hole size | One value, `holeState.growth.radius`, read by the ground shader, the rim mesh and the swallow check (plan 01-02) | FND-02; deleting the second field turns any stale reader into a compile error |
| UI | DOM overlays above the canvas under `apps/client/src/ui/`, plain CSS with custom-property tokens from 01-UI-SPEC.md; z-order: canvas, touch layer (10), HUD (20), screens (30) | Text and buttons are cheaper and crisper as DOM; no UI library needed |
| Input | Keyboard (WASD/arrows) for desktop dev; a DOM Pointer Events floating stick for phones mapped through the iso camera angles in `@gape/shared` (steering model in plan 01-04, touch layer in plan 01-09) | D-06; the stick math is unit-testable without three |
| Testing | Vitest in `@gape/shared` (existing, coverage gate) and in `@gape/client` (new, node environment, session/reset/pause end-to-end tests) | FND-01 "repeatedly" and the tracer need an automated end-to-end check without a browser |
| Deployment | GitHub Actions `CI` workflow (plan 01-08) on every pull request and on pushes to `main` (install with frozen lockfile, lint, typecheck, test, test:coverage, build), actions pinned to commit SHAs, read-only token. Local run: `pnpm dev:client`, open the printed LAN URL on a phone on the same Wi-Fi | FND-03; static hosting (Vercel) is not needed for the demo yet |
| Directory layout | `packages/shared/src` (rules) · `apps/client/src/game` (session, loop, store, runtimes) · `apps/client/src/input` (keyboard, stick) · `apps/client/src/scene` (R3F rendering) · `apps/client/src/ui` (DOM screens) · `apps/client/src/content` (manifest) | Matches the existing layering; renderer-free code never imports from `scene/` or `ui/` |

## Stack Touched in Phase 1

- [x] Project scaffold — already present (pnpm 10.27 workspaces, Turborepo, Vite, ESLint, Vitest in shared). This phase adds the client test runner (plan 01-01), the `.claude/**` lint ignore and CI (plan 01-08).
- [x] Routing — no URL routes (single-screen game). The screen flow Title → Playing → (Paused) → Results → Play Again / Back to Title is owned by `session.ts`.
- [ ] Database — **not applicable**: client-only demo with no persistence. Nothing is read from or written to storage.
- [x] UI — Play, Play Again, Back to Title (plan 01-01) and Pause, Resume, Quit to Title (plan 01-05) are wired to `session.ts` transitions; the HUD reads the store.
- [x] Deployment — CI on pull requests plus the documented local run (`pnpm dev:client`, LAN URL for phones) in README.md (plan 01-08).

## Out of Scope (Deferred to Later Slices)

- Rigid-body physics and size-gated swallowing (Phase 2)
- City layout of roads, blocks and parks, and prop placement rules (Phase 3)
- Rival AI holes (Phase 4)
- Real 3D assets, asset pipeline, load-time and full-round performance hardening, static hosting (Phase 5)
- Multiplayer, server tick, lobbies (v2)
- Sound, haptics, powerups, multiple maps (v2 polish)
- Accounts, leaderboards, monetization (out of scope for the demo)
- A per-round random prop layout (same seed every round in Phase 1)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without changing its decisions:

- Phase 2: props are rigid bodies that tip and fall in; the hole grows through size stages that gate what it can swallow (reset list gains physics bodies)
- Phase 3: a dense city of roads, sidewalks, parks and lots with props placed where they belong
- Phase 4: rival holes that roam, compete and grow (reset list gains rivals)
- Phase 5: Joshua's real assets replace primitives; fast first load and a smooth full round on a phone
