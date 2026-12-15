---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
# Codebase Concerns

**Analysis Date:** 2026-12-06

Scope: whole repository (`apps/client`, `apps/server`, `packages/shared`, `packages/content|e2e|tooling` placeholders, `docs/plans/phase-0.md`, root config). Read-only analysis. Dependencies were not installed and no tests, lint, or typecheck were run, so the runtime claims below are from source reading only and are marked where unverified.

## Tech Debt

**Unused `PropDef.class` field (documented gating that does not exist):**
- Issue: The manifest comment says the size class "gates which props a given hole tier can swallow", but nothing reads `class`. Swallow eligibility is decided only by geometry in `classifySwallow`. A grep for `.class` across `apps/` and `packages/` finds no consumers.
- Files: `packages/shared/src/manifest.ts`, `apps/client/src/content/manifest.ts`, `packages/shared/src/swallow.ts`
- Impact: Content authors will expect tier gating that silently does nothing. P1 content (all six archetypes are currently present) may be balanced around a rule that is not enforced.
- Fix approach: Either implement tier gating in `swallow.ts`/`swallowStep.ts` (requires passing the tier into `StepInput`) or delete the field and comment so the design is explicit.

**Two sources of truth for hole radius:**
- Issue: `growth.state.radius` (in `apps/client/src/game/propsRuntime.ts`) and `holeState.radius` (in `apps/client/src/holeState.ts`) are kept in sync only by `applyScore` in `apps/client/src/game/swallowSystem.ts`. Nothing else writes `growth.state` and the two can drift if a future feature resizes one directly.
- Files: `apps/client/src/game/swallowSystem.ts`, `apps/client/src/game/propsRuntime.ts`, `apps/client/src/holeState.ts`
- Impact: Ground shader, rim torus, and swallow math read `holeState.radius`, while HUD tier and growth read `growth.state`. A divergence would show up as a rim/collision mismatch.
- Fix approach: Make `holeState.radius` a derived read from `growth.state.radius` (or move the growth state into `holeState`).

**`maxInstances` is not checked against `spawnCount`:**
- Issue: `Archetype` in `apps/client/src/scene/Props.tsx` sizes the `InstancedMesh` with `maxInstances` but writes `list.length` (from `spawnCount`) into it. No validation enforces `spawnCount <= maxInstances`. All current entries are equal, so this is latent.
- Files: `apps/client/src/scene/Props.tsx`, `apps/client/src/content/manifest.ts`
- Impact: A future manifest edit that raises `spawnCount` past `maxInstances` writes out of the instance buffer range.
- Fix approach: Validate in `placeProps` (`packages/shared/src/layout.ts`) or in a manifest test, and throw with the archetype id.

**Global mutable singletons with no reset path:**
- Issue: `holeState`, `placedProps`, `propRuntime`, `growth`, and the HUD `snapshot` in `apps/client/src/game/store.ts` are module-level. Nothing resets them. A round cannot restart without a page reload, and eaten props stay `gone` permanently (no respawn).
- Files: `apps/client/src/holeState.ts`, `apps/client/src/game/propsRuntime.ts`, `apps/client/src/game/store.ts`
- Impact: Blocks P3 lobby/rounds and makes component-level tests stateful. Module state also survives partial HMR in ways that are hard to reason about.
- Fix approach: Gather the mutable state into one `createMatchState()` factory and pass it through a React context or a store, so it can be reset per match.

**Layout seed lives only in the client:**
- Issue: `SEED = 1337` is a constant in `apps/client/src/game/propsRuntime.ts`. The server (`apps/server`) has no access to the same placement, and the comment in that file says "same seed → same scatter on every load" only for this client.
- Files: `apps/client/src/game/propsRuntime.ts`, `packages/shared/src/layout.ts`
- Impact: When P2 adds an authoritative server, a seed mismatch or an independent layout would make server and client disagree about which props exist.
- Fix approach: Move the seed and the call to `placeProps(MANIFEST, PLAY_BOUNDS, SEED)` into `packages/shared` so both sides import one definition.

**Dead or unused exports:**
- Issue: `containment` in `packages/shared/src/footprint.ts` is exported and tested but unused by app code. `TIERS` entries carry an `index` that duplicates array position (enforced only by a test).
- Files: `packages/shared/src/footprint.ts`, `packages/shared/src/tiers.ts`
- Impact: Low. Increases surface area of the shared package that P2 must keep stable.
- Fix approach: Remove `containment` or wire it to a HUD/visual use; keep `index` only if other code needs it.

**Non-null assertions on lookups:**
- Issue: `DEFS.get(placed.defId)!` in `apps/client/src/game/swallowSystem.ts` and `propRuntime.get(placed.uid)!` in `apps/client/src/game/swallowSystem.ts` and `apps/client/src/scene/Props.tsx` assume the maps are complete.
- Files: `apps/client/src/game/swallowSystem.ts`, `apps/client/src/scene/Props.tsx`
- Impact: Low now (maps are built from the same arrays). Becomes a runtime `TypeError` if placement and runtime maps ever diverge.
- Fix approach: Build the lookups from one source, or throw an explicit error when missing.

## Known Bugs and Functional Gaps

**Toppled props do not turn toward their facing direction:**
- Symptoms: `writeToppling` in `apps/client/src/scene/propTransforms.ts` sets `rotation.x` after `rotation.set(0, rotationY, 0)`, so every prop falls toward world +z relative to its own rotation, regardless of where it was placed. Toppled tall props (`lamp`, `bin`, `cone`) lie flat without changing footprint.
- Files: `apps/client/src/scene/propTransforms.ts`, `apps/client/src/scene/propGeometry.ts`
- Trigger: Hole partially under a `topple: true` prop.
- Workaround: None. Visual only; swallow logic is unaffected.

**`gone` props never restore and `gone` swallows never reset:**
- Symptoms: After a prop is swallowed, `propRuntime` keeps `phase: 'gone'` for the life of the page. The `stepProp` default branch returns `gone` for any unknown phase, which would silently hide a prop if a new phase is added and not handled.
- Files: `packages/shared/src/swallowStep.ts`, `apps/client/src/game/propsRuntime.ts`
- Trigger: Normal play; the default branch triggers on any future phase name not covered by the switch.
- Workaround: Reload the page.

**Growth past the top tier keeps counting:**
- Symptoms: `applyEaten` in `packages/shared/src/growth.ts` stops growing at the last tier but still increments `eatenThisTier` without bound. Harmless for display, but the counter is meaningless past the cap.
- Files: `packages/shared/src/growth.ts`
- Trigger: Eat more props than needed to reach `abyss`.
- Workaround: None needed.

## Security Considerations

**Scoring and swallow are fully client-side:**
- Risk: `stepSwallow` in `apps/client/src/game/swallowSystem.ts` computes points and growth locally. Once P2 networks the game, a modified client can report any score or grow instantly.
- Files: `apps/client/src/game/swallowSystem.ts`, `packages/shared/src/swallowStep.ts`, `packages/shared/src/growth.ts`
- Current mitigation: None needed yet (no networking exists in the repo).
- Recommendations: Keep the shared step functions as the rule source, but run them only on the server in P2. The client should render server state and send only movement intent.

**Match server accepts unauthenticated input and logs it raw:**
- Risk: `MatchRoom.onCreate` in `apps/server/src/rooms/MatchRoom.ts` logs the full `options` object supplied by the client. `onJoin` and `onLeave` log `sessionId`. No auth, origin check, or rate limit exists. The stub is attached to the default `Server` in `apps/server/src/index.ts` (listens on all interfaces).
- Files: `apps/server/src/rooms/MatchRoom.ts`, `apps/server/src/index.ts`
- Current mitigation: Stub only, no message handlers registered.
- Recommendations: Before P2, validate `options` against a schema, stop logging client-supplied objects, add a join token, and set an explicit origin allow-list.

**Dev server exposed on the LAN:**
- Risk: `server: { host: true }` in `apps/client/vite.config.ts` binds the Vite dev server to all interfaces with no auth. Acceptable for the phone test in the Phase 0 plan but easy to forget on shared networks.
- Files: `apps/client/vite.config.ts`
- Current mitigation: Development only; `vite build` output is unaffected.
- Recommendations: Make the host an opt-in flag (for example `VITE_HOST=1`).

**Environment file handling:**
- Risk: `.env.example` declares only `PORT=2567`. Nothing in `apps/server/src/index.ts` loads a `.env` file, so the documented variable only works when exported manually. `.gitignore` correctly excludes `.env` and `.env.*`.
- Files: `.env.example`, `apps/server/src/index.ts`, `.gitignore`
- Current mitigation: No secrets exist yet.
- Recommendations: Document the manual export or add a loader when real secrets appear.

## Performance Bottlenecks

**Full instance rewrite every frame:**
- Problem: `Archetype` in `apps/client/src/scene/Props.tsx` calls `writeInstances` in `useFrame`, rewriting every instance matrix and setting `instanceMatrix.needsUpdate = true` every frame even when nothing has moved.
- Files: `apps/client/src/scene/Props.tsx`, `apps/client/src/scene/propTransforms.ts`
- Cause: No dirty tracking. Around 104 instances total (sum of `spawnCount` in `apps/client/src/content/manifest.ts`), each uploaded each frame.
- Improvement path: Track a per-archetype dirty flag set by `stepSwallow` when any prop changes phase, and skip the upload otherwise. Verify on an Android device against the 60fps goal in `docs/plans/phase-0.md` (not measured here).

**Shader grid uses `fwidth` on every pixel:**
- Problem: `gridFactor` in `apps/client/src/scene/holeShader.ts` calls `fwidth` per fragment on a full-screen ground plane.
- Files: `apps/client/src/scene/holeShader.ts`
- Cause: Procedural grid, computed everywhere.
- Improvement path: Low priority; measure before changing.

**Unverified frame ordering:**
- Problem: `SwallowSystem`, the `Archetype` writers, and `useHoleControls` each register `useFrame` callbacks, and the relative order determines whether the hole, the swallow check, and the instance upload see the same frame's state. The order was not verified at runtime here.
- Files: `apps/client/src/scene/Props.tsx`, `apps/client/src/input/useHoleControls.ts`, `apps/client/src/scene/Scene.tsx`
- Cause: Callbacks are registered by component mount order.
- Improvement path: Run a single system per frame that updates the hole, then props, then renders. Confirm current behavior in the browser before changing.

## Fragile Areas

**Swallow state machine (`packages/shared/src/swallowStep.ts`):**
- Files: `packages/shared/src/swallowStep.ts`, `packages/shared/src/swallow.ts`
- Why fragile: Three phases (`idle`, `toppling`, `settled`) with re-entry rules (`fromSettled` can jump straight to `sinking`) and a commit-on-sink design. A small change to any transition can cause double-scoring or stuck props.
- Safe modification: Change only with a new test in `packages/shared/src/__tests__/swallowStep.test.ts`; keep `stepProp` pure.
- Test coverage: 10 tests cover the main transitions, including settled re-swallow. Not covered: sinking props when the hole moves away mid-animation, and scoring with multiple props in one frame.

**Hand-synced swallow and render:**
- Files: `apps/client/src/game/swallowSystem.ts`, `apps/client/src/scene/propTransforms.ts`, `apps/client/src/scene/Props.tsx`
- Why fragile: Logical phase (`PropMotion`) and visual transform are computed in different files and must agree on what `sinking`/`toppling`/`settled` mean. Nothing enforces it.
- Safe modification: Change the phase enum and the transform writer in the same commit; add a test for `writeForPhase` when a client test runner exists.

**Mixed magic numbers across client files:**
- Files: `apps/client/src/game/swallowSystem.ts` (`sinkTime: 0.5`, `toppleTime: 0.4`), `apps/client/src/scene/propTransforms.ts` (`HIDDEN = 0.0001`, `* 3` sink depth), `apps/client/src/holeState.ts` (`HOLE_SPEED`, `MAX_DT`)
- Why fragile: Timing and visual constants live in different modules and are not linked. Changing the sink depth or the topple angle does not update the timing.
- Safe modification: Collect animation constants in one config module.

## Scaling Limits

**Single-player only, one set of module-level state:**
- Current capacity: One local hole, about 104 props (`spawnCount` sum), one `InstancedMesh` per archetype.
- Limit: The module singletons (see Tech Debt) and client-side authority make multi-hole play impossible without a rewrite of `apps/client/src/game/`.
- Scaling path: P2 moves state into the server `MatchRoom` schema, with the client mirroring it. Use the shared step functions in `packages/shared` on the server.

**Hard-coded play area and growth:**
- Current capacity: `PLAY_BOUNDS` is ±24 (`apps/client/src/holeState.ts`). A fully grown `abyss` hole at 1.5 × 1.6^4 ≈ 9.8 radius can overhang the edge because only the center is clamped (`clampToBounds` in `packages/shared/src/movement.ts`).
- Limit: Overhang past the play area is not prevented; the ground plane size is derived from `PLAY_BOUNDS` plus 8 in `apps/client/src/scene/Ground.tsx`.
- Scaling path: Clamp the hole edge (center within `halfW - r`) or document overhang as intended.

## Dependencies at Risk

**Very recent major versions pinned by caret:**
- Risk: `typescript ^6.0.3`, `vite ^8.1.0`, `three ^0.184.0`, `@react-three/fiber ^9.6.1`, `vitest ^4.1.9`, `turbo ^2.10.0` are current-major releases. The phase plan states they were verified in 2026-06; breaking minor changes may appear before the lockfile is refreshed.
- Files: `package.json`, `apps/client/package.json`, `apps/server/package.json`, `packages/shared/package.json`, `pnpm-lock.yaml`
- Impact: Builds may break on fresh installs if the lockfile is ignored. The lockfile is present, so impact is limited.
- Migration plan: Keep `pnpm install --frozen-lockfile` in any CI and review upgrades deliberately.

**Broad hoisting in `.npmrc`:**
- Risk: `public-hoist-pattern[]=*three*` hoists every package whose name contains "three" to the root, and `strict-peer-dependencies=false` hides peer mismatches.
- Files: `.npmrc`
- Impact: Can mask duplicate-instance problems in R3F/three (the stated reason for the rule) and makes the dependency graph harder to audit.
- Migration plan: Narrow the pattern to `three` and `@types/three` once the dependency tree is confirmed.

## Missing Critical Features

**No automated CI:**
- Problem: No `.github/` directory exists. Nothing runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, or the coverage threshold on push or PR.
- Blocks: Reliable merges; the 80% coverage gate in `packages/shared/vitest.config.ts` is only enforced when someone runs it locally.

**No client or server runtime tests:**
- Problem: Test files exist only in `packages/shared/src/__tests__/` (9 files). `apps/client` and `apps/server` have no test script and no tests. `packages/e2e`, `packages/tooling`, and `packages/content` are empty placeholders.
- Blocks: Regression checks for rendering, input, and the HUD; no end-to-end check of the swallow loop in the browser.

## Test Coverage Gaps

**Client swallow loop and input:**
- What's not tested: `stepSwallow` and `applyScore` in `apps/client/src/game/swallowSystem.ts`, placement determinism in `apps/client/src/game/propsRuntime.ts`, `writeForPhase` in `apps/client/src/scene/propTransforms.ts`, and keyboard/pointer handling in `apps/client/src/input/useHoleControls.ts`.
- Files: `apps/client/src/game/swallowSystem.ts`, `apps/client/src/game/propsRuntime.ts`, `apps/client/src/scene/propTransforms.ts`, `apps/client/src/input/useHoleControls.ts`
- Risk: The integration between shared logic and the client (for example, that growth reaches `holeState.radius`) can break unnoticed.
- Priority: High

**Manifest invariants:**
- What's not tested: `spawnCount <= maxInstances`, unique `id`s, valid `shape` values, and that every `defId` in placed props exists in the manifest.
- Files: `apps/client/src/content/manifest.ts`, `packages/shared/src/layout.ts`
- Risk: Content edits fail at runtime instead of at test time.
- Priority: High

**Server stub:**
- What's not tested: `apps/server/src/index.ts` port parsing (`PORT` fallback logic) and room lifecycle logging.
- Files: `apps/server/src/index.ts`, `apps/server/src/rooms/MatchRoom.ts`
- Risk: Low now; becomes important when P2 adds handlers.
- Priority: Low

## Documentation Drift

**Stale phase labels and version statements:**
- `README.md` still titles the work "Phase 0" and says Node ≥ 22, while `package.json` declares `engines.node >=20.19`.
- `apps/client/index.html` title reads "gape — Phase 0" although Phase 1 changes (manifest props, instanced rendering, growth) are merged per git history.
- `README.md` says `packages/content` holds the asset manifest "lands P1", but the manifest actually lives in `apps/client/src/content/manifest.ts` (type in `packages/shared/src/manifest.ts`).

**Plan references that do not exist in code:**
- `docs/plans/phase-0.md` names `tierAt`, `isMaxTier`, and `advanceTier` in `packages/shared/src/tiers.ts`. Only `TIERS` exists.
- The plan lists `zustand` as a pinned dependency and `eslint.config.js`. The repo has no zustand (`apps/client/src/game/store.ts` is hand-rolled) and the config is `eslint.config.mjs`.
- The plan includes `<AdaptiveDpr>` in `App.tsx`. `apps/client/src/App.tsx` uses a fixed `dpr={[1, 1.5]}` with no `AdaptiveDpr`.

## Lint Enforcement

**Client and server code is only warned:**
- Issue: `eslint.config.mjs` applies the Phase 0 quality gates (function length, params, depth, complexity) as errors only for `packages/shared/src/**`. Everything under `apps/**/src/**` is `warn`, so `pnpm lint` passes with violations in app code.
- Files: `eslint.config.mjs`
- Impact: Long functions and deep nesting in the client accumulate without failing the build.
- Fix approach: Promote the gates to errors for `apps/server/src/**` (small surface) and review warnings in `apps/client/src/**` before promoting.

---

*Concerns audit: 2026-12-06*
