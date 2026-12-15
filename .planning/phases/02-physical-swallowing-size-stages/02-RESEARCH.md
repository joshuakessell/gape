# Phase 2: Physical Swallowing & Size Stages - Research

**Researched:** 2026-12-15
**Domain:** Rigid-body physics (Rapier WASM) on a phone-first R3F game, plus a score-threshold size-stage table
**Confidence:** HIGH on the Rapier API and the hole-body design (probed against the real 0.21.0 package in this session); MEDIUM on tuning numbers and phone cost (need a phone playtest)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Physics engine and integration**
- Use Rapier through `@dimforge/rapier3d-compat` (0.21.x) directly, not the `@react-three/rapier` components; one physics-world module in the client game layer is stepped from the existing `stepGame`, so pause, reset, the cleared ending and the single game step keep working unchanged. — **Reversibility:** one-way — new runtime WASM dependency; every prop body, the hole's rim and the swallow pipeline are built on its API.
- The hole works as an opening plus a rim: the ground is one fixed collider; a prop whose centre is over the hole's opening and whose size class the current stage allows stops colliding with the ground (collision groups) and is held only by a kinematic ring of rim colliders that follows the hole. Props that fit drop through the opening, props wider than the opening rest on the rim, and props partly over the edge tip in. — **Reversibility:** costly — scoring, stage gating and Phase 4 rival holes (each needs its own opening and rim) all build on this model.
- A prop scores when its body falls below a depth threshold under the ground; it is then removed from the simulation and hidden. This replaces the scripted sinking/toppling state machine. — **Reversibility:** costly — the scoring path, the cleared-ending check and the HUD all read it.
- The physics WASM is loaded lazily after the title screen renders, so first load is not blocked; Play waits for it only if it is not ready yet.

**Size stages and gating**
- Keep the five stages already shown in the HUD: Pothole, Manhole, Sinkhole, Crater, Abyss.
- Stages advance on score thresholds (points), not on item counts.
- Each stage allows the size classes up to its rank: Pothole small; Manhole adds medium; Sinkhole adds large; Crater adds huge; Abyss swallows everything, including any bigger class Phase 3 adds (for example buildings). The class list stays extensible.
- The hole radius is one discrete value per stage from a stage table in `@gape/shared`, eased up over about half a second at stage-up; `growth.radius` stays the single source of truth (FND-02) and the rim colliders follow it.
- Thresholds and radii are tuned so every class is reachable in a Relaxed round on the current 260-prop map; all of it lives in one config with unit tests.

**Too-big props**
- A prop above the stage's allowed class never loses ground support: while the hole is under it, it wobbles (small alternating impulses) so it visibly resists, and the same prop becomes swallowable once the stage allows its class and it fits.

**Stage-up feedback**
- Stage-up shows a rim pulse at the hole, the radius easing up, the HUD stage chip popping to the new name, and a short non-blocking banner (for example "Stage up! Manhole") in the bold, playful Phase 1 style.
- The camera eases out at each stage so the bigger hole and its next targets stay framed, tuned for portrait first.

**Decided autonomously**
- [Physics] Q: "Timestep?" → Selected: "Fixed 1/60 s with an accumulator, at most 3 substeps per frame" — internal to the physics module.
- [Physics] Q: "Collider shapes?" → Selected: "box → cuboid, cylinder → cylinder, cone → cone, uniform density tuned per class" — data in one place.
- [Physics] Q: "Rim collider build?" → Selected: "ring of about 24–32 short kinematic segments positioned each frame, rebuilt when the radius changes" — internal to the hole body.
- [Physics] Q: "Sleeping?" → Selected: "Rapier sleeping on, props start asleep and wake when the hole reaches them" — a flag.
- [Rendering] Q: "How do instanced meshes get body poses?" → Selected: "keep one InstancedMesh per archetype and write instance matrices from body translation and rotation each frame" — same component, new source.
- [Rules] Q: "Where do the rules live?" → Selected: "stage table, class gating, over-opening test and scored-depth test as pure functions in `@gape/shared` with unit tests; Rapier integration tests in client vitest (node) via rapier3d-compat" — follows RND-05 pattern.
- [Reset] Q: "How does Play Again reset physics?" → Selected: "every prop body goes back to its seeded pose with zero velocity, asleep, collision groups restored; hole rim rebuilt at start radius" — extends the existing resetGame list.
- [Cleanup] Q: "What happens to the scripted topple path?" → Selected: "retire the `topple` flag, `stepProp` sinking/toppling machine and their transforms once physics replaces them" — dead code removal.

### Claude's Discretion
- Exact stage thresholds, radii, ease and banner timings, wobble strength, density, friction, restitution, collision group layout, depth threshold.
- Whether to add a haptic tap (`navigator.vibrate`) on stage-up and a one-time "Too big, grow first!" hint per round.

### Deferred Ideas (OUT OF SCOPE)
- Stage-up sound (v2, POL-01).
- Rival holes using the same opening-plus-rim model (Phase 4): build the hole body so more than one can exist.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PHY-01 | Props are rigid bodies that rest, tip and tumble realistically | Dynamic bodies with cuboid/cylinder/cone colliders; created asleep via `sleep()` after the first step; wobble kicks via `applyImpulseAtPoint`; seeded layout needs a separation pass (18% of props overlap today). See Hole Body Model, Pitfalls 2 and 3 |
| PHY-02 | Props over the hole's opening fall in under physics; props larger than the opening catch on the rim | Opening + flush kinematic ring + collision groups, probed: fitting props score in 20-60 steps; a 2x2 crate over a 0.9 radius opening rests on the ring at y=0.90 and is never scored; growing the ring lets a rim-caught kiosk fall in. See Hole Body Model |
| GRW-01 | The hole advances through distinct size stages as it scores | `STAGES` table (threshold, radius, class rank) + `stageForScore` + `easeRadius` in `@gape/shared`. See Stage Table |
| GRW-02 | Each prop belongs to a size class; the hole only swallows classes its stage allows | `PropDef.class` already exists; `stageAllows(stage, cls)`; the check gates the rest -> pit transition. See Stage Table |
| GRW-03 | Clear feedback when the hole reaches a new stage | `stageSeq` in the HUD snapshot, banner, chip pop (chip is already keyed on tier), rim pulse, radius ease, camera ease, optional haptic. See Stage-up Feedback |
| GRW-04 | Too-big props visibly resist (wobble or block) | Disallowed-class props never leave `REST` groups; alternating edge impulses while the hole centre is under them; calibrated numbers in Pitfall 6. See Wobble |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Read from `/root/gape/.claude/CLAUDE.md` (the file sits under `.claude/`, not the repo root). Treated with the same authority as locked decisions.

- Stay on the existing R3F + three + `@gape/shared` architecture. Game rules stay pure and testable in `packages/shared` so multiplayer can reuse them. `packages/shared` must not import three, React or DOM types, and must not import app code.
- Per-frame simulation state lives in module singletons mutated inside the game step, never in React state. UI state goes through the external store (`game/store.ts`) which only notifies on change.
- Quality gates (ESLint): `max-lines` 200, `max-params` 3, `complexity` 12, plus `max-lines-per-function` 20, `max-depth` 2, `max-statements` 15. These are **errors** in `packages/shared/src/**` and **warnings** in `apps/**/src/**`. Tests are relaxed on length rules. 80% coverage thresholds (lines, functions, branches, statements) in `packages/shared`.
- Naming: lowerCamelCase module files, PascalCase components, `SCREAMING_SNAKE_CASE` tunables, tests as `__tests__/<module>.test.ts`. Named exports only. Use `import type` (`verbatimModuleSyntax`). `packages/shared` imports use explicit `.js` extensions; `apps/client` omits extensions. New shared modules must be added to `packages/shared/src/index.ts`.
- `noUncheckedIndexedAccess` is on: indexed reads are `T | undefined`.
- No per-frame logging in the client. No `try/catch` in current source; async startup uses promise chaining with `.catch`.
- Comments explain why, not what; mark future work with a phase tag.
- Node 22 documented target; pnpm 10.27.0; CI runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage`, `pnpm build` with a frozen lockfile (so the lockfile change must be committed).
- GSD workflow enforcement: edits happen through a GSD command (this research is read-only apart from this file).

## Summary

Rapier `@dimforge/rapier3d-compat` 0.21.0 does everything the locked design needs and was probed end to end in Node 22 and in the repo's own vitest 4.1.9. The "opening + flush kinematic ring" model works: put the ground, the props and the ring on three collision-group bits; a prop whose centre is over the opening and whose class is allowed swaps its collider from "collides with ground" to "collides with rim"; the ring is one kinematic body with about 32 cuboid colliders whose tops sit exactly at ground level and whose walls go 8 units down. Props narrower than the opening fall through (scored 20-60 steps later at 60 Hz), props wider than the opening stay on the ring at rest height, and the ring can be resized in place (`setHalfExtents` + `setTranslationWrtParent`) at about 0.3 ms per frame while a rim-caught kiosk then drops in. I prototyped the whole loop on the seeded 260-prop map (a serpentine sweep at 12 u/s): about 0.2 ms average per step in Node (worst single step 1-8 ms), no props lost under the ground, and 1-4 props per sweep scored while more than half a radius from the hole centre.

Three problems the plan must design for, none of which the CONTEXT decisions anticipated: (1) **restoring ground collision can pop a prop** that is partly below ground, so restoration is gated on an exact "lowest point is above ground" test (a pure function, below); (2) **a fast kinematic wall launches props and strands falling props** when the hole moves 12 u/s, so committed (below-ground) props are carried with the hole's velocity, their vertical speed is clamped, and the ring is moved by interpolation per substep; (3) **props created `asleep` all wake on the first `world.step()`**, so the physics module must step once then call `sleep()`, and reset must do modify -> one step -> `sleep()`. Also, 34 pairs (48 props, 18%) of the current seeded layout overlap, so the layout needs a deterministic separation pass before bodies are created.

The WASM chunk is the real cost: a dynamic `import()` produces a separate 4.34 MB / 1.64 MB gzip / 1.20 MB brotli chunk (the current whole client app is 1.09 MB / 299 kB gzip), with a 2 kB entry change. It must be imported in exactly one module that nothing imports statically. Stage tuning below keeps every class reachable: with thresholds 0 / 24 / 90 / 200 / 380 points, the points still available in allowed classes at each stage entry are 4.7x to 9.2x what is needed to reach the next stage.

**Primary recommendation:** Build a `physics/` folder in the client (loader, world, hole ring, prop bodies, pose buffer) that is stepped only from `stepGame`; put the stage table, class gating, `nextPhase` transition, `lowestPointY`, `scoreDepth`, collision-group constants and the layout separation in `@gape/shared` as pure, unit-tested functions; keep scored props `setEnabled(false)` (not removed) so reset is the same code path as creation; and treat the three Pitfalls above as acceptance tests.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Stage table, class gating, stage-for-score, radius ease | `@gape/shared` (pure rules) | — | Must be reusable by the future server and unit-testable without a renderer (RND-05 pattern) |
| Over-opening / phase transition / scored-depth / lowest-point rules, collision-group constants, wobble schedule | `@gape/shared` (pure rules) | — | Same reason; Rapier only executes the decisions |
| Rigid-body world, hole ring, prop bodies, stepping, scoring events | Browser client (`apps/client/src/physics`, called from `game/gameLoop.ts`) | — | Rapier is a browser/WASM dependency; shared must stay free of it |
| Prop pose buffer and instance matrices | Browser client (game layer writes, `scene/Props.tsx` reads) | — | Keeps the scene free of Rapier; lets the Title render seeded poses before WASM loads |
| Lazy WASM load and "Play waits" | Browser client (loader + `ui/Title.tsx`) | — | Code-splitting is a client bundler concern |
| Stage-up feedback (banner, chip, rim pulse, haptic) | Browser client (`ui/Hud.tsx`, `scene/Hole.tsx`/`Ground`) | `game/session.ts` (publishes `stageSeq`) | Visuals are client; the session owns HUD publication |
| Camera ease-out per stage | Browser client (`scene/CameraRig.tsx`, `cameraConfig.ts`) | `@gape/shared` radius | Derived from `growth.radius`, no new state |
| Deterministic layout with no initial overlaps | `@gape/shared` (`layout.ts`) | client `propsRuntime.ts` | Seeded pure function, shared with a future server |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@dimforge/rapier3d-compat` | 0.21.0 (latest, modified 2026-09-25) [VERIFIED: npm registry, `npm view` this session] | 3D rigid-body physics, WASM inlined as base64 | Locked by CONTEXT.md. Official Dimforge JS bindings, ESM `module` + CJS `main` + types in `dist/rapier.d.ts`. `sideEffects: false`, no install scripts. |

### Supporting
None new. Everything else is the existing stack (three 0.184.0, R3F 9.6.1, vitest 4.1.9, Vite 8.1.0). Do not add `@react-three/rapier` (rejected by CONTEXT.md).

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `rapier3d-compat` (base64 WASM in JS) | `@dimforge/rapier3d` + a Vite WASM plugin | Locked decision is compat. The plain `.wasm` is 3.08 MB raw and 0.85 MB brotli versus a 1.20 MB brotli JS chunk, so about 30% less transfer and no base64 decode, at the cost of a WASM/top-level-await plugin. Revisit in Phase 5 (MOB-04) only. [VERIFIED: measured this session] |
| Fully per-frame kinematic prop animation | Physics | Rejected by CONTEXT.md |

**Installation:**
```bash
pnpm --filter @gape/client add @dimforge/rapier3d-compat@^0.21.0
# commit pnpm-lock.yaml: CI runs `pnpm install --frozen-lockfile`
```
`^0.21.0` on a 0.x version resolves to `>=0.21.0 <0.22.0`, which is the right pin for a library that breaks on minors.

**Version verification:** `npm view @dimforge/rapier3d-compat version` returned `0.21.0`; versions list ends `... 0.19.3, 0.20.0, 0.21.0`; `time.created` 2021-01-07; maintainer `sebcrozet`; repository `github.com/dimforge/rapier`. The lockfile already contains `@dimforge/rapier3d-compat@0.12.0` as a transitive dependency of `@types/three@0.184.1` (pnpm-lock.yaml lines 190, 1694, 2061) [VERIFIED: grep]. pnpm will install both versions side by side; the client resolves its own direct dependency at 0.21.0, so there is no conflict.

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `@dimforge/rapier3d-compat` | npm | ~6 yrs (created 2021-01-07), 0.21.0 published 2026-09-25 | unknown: the legitimacy seam reported `weeklyDownloads: null` because `api.npmjs.org` is blocked by this sandbox's proxy (HTTP 403) | github.com/dimforge/rapier | SUS (only reason: `unknown-downloads`) | Flagged — planner must add a `checkpoint:human-verify` |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** `@dimforge/rapier3d-compat` [WARNING: flagged as suspicious — verify before using.] The flag is an environment artifact (download statistics could not be fetched), not a package signal: no `postinstall` script (`npm view ... scripts.postinstall` printed nothing; I also installed with `--ignore-scripts` and the `package.json` has no `scripts` key), the name is the one CONTEXT.md locks, it is the package rapier.rs documents for bundler-free use, and an older version of the same package is already in the lockfile. The `checkpoint:human-verify` should be a trivial confirmation (exact name `@dimforge/rapier3d-compat`, resolved version 0.21.x, repository dimforge/rapier) and can be auto-approved in autopilot.

## Architecture Patterns

### System Architecture Diagram

```
 touch / keys ──► readMoveInput ─┐
                                 ▼
 Scene useFrame(-1) ─► stepGame(rawDt)  [only while round is running]
                          │ 1. clampDt, stepHole  ─► holeState.pos
                          │ 2. growth.radius = easeRadius(radius, STAGES[tier].radius, dt)
                          │ 3. stepPhysics(dt)  (no-op until WASM ready)
                          │      ├─ ring.resize if radius changed; ring target = holeState.pos
                          │      ├─ per prop (cached pose for sleepers):
                          │      │     nextPhase(rest|pit) -> swap collider groups, wakeUp
                          │      │     rest + class too big + under hole -> wobble kick
                          │      ├─ accumulator: ≤3 substeps of 1/60; ring lerped per substep;
                          │      │     committed props carried at hole velocity, vy clamped
                          │      ├─ read poses of awake bodies -> pose buffer (Float32Array)
                          │      └─ props below scoreDepth -> setEnabled(false), phase 'gone'
                          │            returns points[]  (shared NONE array when empty)
                          │ 4. for p of points: growth = applyEaten(growth, p)  (score, tier)
                          │       tier changed -> noteStageUp (stageSeq++, pulse, haptic)
                          │ 5. applyBenchmarks (+ cleared when remaining === 0), tickRound, publishHud
                          ▼
   render frame:  Props.tsx reads pose buffer ─► InstancedMesh matrices (one per archetype)
                  Hole.tsx / Ground shader read growth.radius + pulse
                  CameraRig reads growth.radius -> zoom
                  Hud.tsx reads snapshot: chip(tier), banner(stageSeq)

 Title renders first ─► idle callback ─► import('@dimforge/rapier3d-compat') ─► init() ─► createPhysics()
 Play pressed before ready ─► button shows "Loading..." ─► startRound() when ready
```

### Hole Body Model (the design, with probe evidence)

**Colliders and groups** (Rapier interaction groups are a u32: membership in the 16 high bits, filter in the 16 low bits; a pair interacts iff `(a>>16 & b) != 0 && (b>>16 & a) != 0`) [CITED: rapier.rs/docs/user_guides/javascript/colliders; also in `dist/geometry/interaction_groups.d.ts`].

| Collider | Membership | Filter | Notes |
|----------|-----------|--------|-------|
| Ground slab (fixed cuboid, top at y=0) | `GROUND` (bit 0) | `PROP` | half-extents about 48 x 0.5 x 48 so the ring at the map edge stays on it |
| Boundary walls (4 fixed cuboids, tall) | `GROUND` | `PROP` | keeps knocked props on the slab |
| Prop in phase `rest` | `PROP` (bit 1) | `GROUND | PROP` | collides with ground and other props, ignores the ring |
| Prop in phase `pit` | `PROP` | `RIM | PROP` | ignores ground, held by the ring |
| Ring segments (one kinematic body) | `RIM` (bit 2; hole k uses bit `2+k` for Phase 4) | `PROP` | ring friction low (0.1-0.3) so a prop on the rim slides off |

Constants: `interactionGroups(m, f) = ((m << 16) | f) >>> 0` (the `>>> 0` keeps it an unsigned u32 when a high bit is set). Probed values: rest `0x00020003`, pit `0x00020006` (hex of `PIT`=0x20006 confirmed via `collisionGroups().toString(16)` = `20006`).

**Ring geometry.** One `kinematicPositionBased` body with N=32 cuboid colliders attached with local transforms (not 32 bodies). Segment i at angle `θ=i/N·2π`: centre `((R+t/2)cosθ, -D/2, (R+t/2)sinθ)`, rotation about Y by `-θ`, half extents `(t/2, D/2, L)` with `L = π(R+t/2)/N · 1.2` (about 20% overlap, no gaps). **Top face exactly at y=0** (flush with the ground), `t`=0.8, `D`=8. Flush top means: a prop resting on the ring is at ground height, so re-enabling ground collision later is invisible, and `rest` props never feel the ring. Probed: the ring sits at the expected radii (point tests at x=1.4: 0 ring hits, x=1.6: 1 ring hit, y=-3).

**Behaviour, probed (gravity -9.81 unless noted; opening R, prop centre offset from the hole centre):**

| Case | Result |
|------|--------|
| pebble / cone / bin / crate (2x2) over R=1.5, centred | all fall; centre passes `-height` after 20 / 33 / n.a. / 44 steps |
| crate 2x2, opening R=0.9 (narrower than the prop) | rests on the ring at y=0.900, then sleeps; never scored |
| kiosk 3.6 wide, R=1.5 | rests on the ring at y=1.500 |
| crate R=1.5, offset 1.2 | straddles the circular opening and stays up (its base chord is still supported); offset 0.6 tips and wedges diagonally at y=0.22 until the hole grows |
| lamp R=1.5, offset 1.4 (centre 0.1 inside the edge) | tips in and falls (centre y -23 at step 240) |
| crate R=2.9 / kiosk R=4.0 / bin R=2.1 / cone R=1.5, offsets from 0 to near R (gravity -20) | all scored within 22-146 steps; large offsets take longer because the prop tips in |
| ring grown R=1.5 -> 3.6 over 30 steps with a kiosk on it | kiosk falls to y=-6.2; 30 steps of resize+step cost 10.3 ms total |

**Consequences for the plan:** the `rest -> pit` trigger is exactly the CONTEXT rule (centre inside the opening and class allowed). "Larger than the opening catches on the rim" and "fits and falls" are emergent, not coded. Allowed-class props never catch on the rim at a stage's resting radius with the table below (the radii are 1.5-2x the top allowed class); the rim catch is visible (a) mid-ease right after a stage-up, because class allowance flips instantly while the radius takes about half a second, (b) for off-centre props whose base straddles the edge, and (c) in the PHY-02 integration test, which forces a small `growth.radius`.

**Transition rules (pure, `@gape/shared`).**
- `rest -> pit`: class allowed by the current stage AND `dist(propCentre, holeCentre) < holeRadius`.
- `pit -> rest`: `dist > holeRadius + 0.2` (hysteresis) AND `lowestPointY >= -0.05`. This is the "no pop" rule: a prop with any part below ground stays in `pit` (ground disabled) until it either leaves the hole region fully above ground or is scored. Probe: a crate resting on the ring when the hole slid away at 12 u/s was re-grounded after 4 steps with no vertical movement (y stayed 0.900, max vy 0.00). Across the full-map sweep, props already launched upward by the moving wall showed 5.8 to 20 u/s upward speed around their restore; adding the `vy <= 3` clamp cut the worst case to 2.1-3.3 u/s.
- `pit -> gone`: `centre.y < -(hypot(halfWidth, halfHeight) + 0.1)` (the whole body is below the ground plane in any orientation). Backstop: also `gone` after N seconds in `pit` below ground, and any body with `y < -20`.
- `rest` props whose class is NOT allowed never change groups. While `dist < holeRadius`, kick them (wobble).

**Anti-escape and anti-launch (probed necessary).** A prop that has fallen below ground while the hole moves at 12 u/s can be left behind under the plain ground, and the moving wall can fling a tall prop (one lamp showed 20 u/s upward; the wall is the likely cause, I did not isolate it). Prescribe:
1. For each `pit` prop with `lowestPointY < -0.05` ("committed"), each step set horizontal velocity to the hole's current velocity (`setLinvel({x: hv.x, y: v.y, z: hv.z}, true)`).
2. Clamp every `pit` body: `vy <= 3`, horizontal speed `<= 14` (probe: worst upward speed around restores 20.25 -> 2.09 u/s). Carry's measured effect was modest (86 vs 76 props scored in the same 45 s sweep); the clamp did the pop-fixing. Keep both, they are cheap.
3. Move the ring by interpolation across substeps: `ringPos = lerp(framStart, holePos, i/n)` for substep i of n, `setNextKinematicTranslation` each substep. On reset use `setTranslation` (teleport), not `setNextKinematicTranslation`, so no velocity spike. Kinematic velocity is derived from the next position [CITED: rapier.rs/docs/user_guides/javascript/rigid_bodies].
4. Ring thickness 0.8 (tunnelling guard when the hole is faster than 12 u/s, see Pitfall 7).

### Pose buffer and rendering
A module `Float32Array(7 * N)` (x, y, z, qx, qy, qz, qw) owned by `propsRuntime` (not by Rapier code). It is seeded from `placedProps` at module load (`y = height/2`, quaternion from `rotationY`), so the Title screen renders the scene before the WASM exists. Physics writes into it after each step, only for awake bodies (`isSleeping()` is cheap; `translation(target)` and `rotation(target)` accept a target object, so there is no per-frame allocation). `Props.tsx` composes `Matrix4.compose(pos, quat, ONE)` per instance and sets `instanceMatrix.needsUpdate` only when the writer reports a change. `propGeometry.ts` must **stop translating geometry up by height/2**: Rapier colliders are centred on the body origin (cone apex is +Y, cylinder axis is Y: probed), so centred geometry maps one-to-one.

### Recommended Project Structure
```
packages/shared/src/
├── stages.ts          # STAGES, CLASS_ORDER, classRank, stageForScore, stageAllows, easeRadius, EASE_RATE
├── swallowRules.ts    # PropPhase, nextPhase, lowestPointY, scoreDepth, wobble schedule
├── physicsConfig.ts   # group bits + interactionGroups, gravity, STEP, MAX_SUBSTEPS, ring/wobble/clamp constants, per-class density/friction
├── growth.ts          # GrowthState (radius, score, tier), initialGrowth, applyEaten (score -> stage)
├── tiers.ts           # keep TIERS names (HUD reads it) or derive from STAGES
├── layout.ts          # placeProps gains a deterministic non-overlap pass
└── (delete) swallow.ts, swallowStep.ts and their tests, PropDef.topple
apps/client/src/physics/
├── rapierLoader.ts    # THE ONLY file with import('@dimforge/rapier3d-compat'); ensurePhysics(), status
├── world.ts           # createWorld: ground, walls, accumulator step, substep ring lerp
├── holeBody.ts        # ring build / resize / move / reset (one instance now, array-ready for Phase 4)
├── propBodies.ts      # body per placedProp, rest<->pit swap, wobble, carry/clamp, disable, reset
└── poses.ts           # Float32Array pose buffer + sync + seed
apps/client/src/game/  # gameLoop.ts (replace stepSwallow), session.ts (stageSeq, reset), propsRuntime.ts (phases, remaining)
```
Files stay under the 200-line gate; physics files import Rapier **types** only (`import type * as RapierNs`), and receive the runtime module as an argument from the loader.

### Anti-Patterns to Avoid
- **Importing `@dimforge/rapier3d-compat` anywhere but `rapierLoader.ts`** (or importing the loader's module statically from code that must not wait): it lands the 4.3 MB in the entry chunk. Verified: a dynamic import produced a separate chunk; a static import would put the package in the entry chunk (standard bundler behaviour).
- **Reading physics from React components or `propTransforms`.** Components read the pose buffer and `growth`, nothing else.
- **Animating radius in React state or in the shader only.** `growth.radius` is eased in `stepGame`; the ring, the shader, the rim mesh and the camera all read it (FND-02).
- **Restoring ground collision on `centre.y` or on the over-opening test alone.** See the pop numbers above.
- **Creating bodies with `setSleeping(true)` and assuming they stay asleep.**
- **`removeRigidBody` for scored props.** Use `setEnabled(false)`; reset re-enables, so one code path creates and resets.
- **Trusting `placeProps` output as collision-free.** It is not.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Rigid-body dynamics, contacts, sleeping | A custom integrator or hand-written tipping animation | Rapier bodies | The whole point of the phase; the scripted path is being retired |
| Collision filtering between ground, props and rim | Per-pair JS checks | Interaction groups via `setCollisionGroups` | Rapier skips the narrow-phase work, and the layout is documented |
| Ring / opening resize | Rebuild 32 colliders every frame | `setHalfExtents` + `setTranslationWrtParent` per segment | In place, no allocation; probed 0.3 ms per frame |
| Exact world-space lowest point of a body | Reading all vertices or ray casts | `lowestPointY` closed form from the quaternion's y-row | Exact for boxes, conservative for cylinder/cone; pure and testable |
| Chunk splitting of the WASM | A manual script or worker loader | A single dynamic `import()` | Vite emits the separate chunk (verified) |
| Easing | A tween library | `easeRadius` exponential (one pure function) | Deterministic, testable, no dependency |
| Fixed timestep | Variable `world.timestep` per frame | Accumulator with 1/60 and at most 3 substeps (locked) | Rapier wants a steady timestep [CITED: d.ts `set timestep`: "not vary too much"] |

**Key insight:** every hard problem here (support polygons, tipping, wedging, sleeping, tunnelling) is already solved by the engine; the custom code is only the *policy* (when a prop swaps groups, when it counts as scored, how the ring moves), and that policy should be pure and tested.

## Common Pitfalls

### Pitfall 1: Props created asleep wake on the first step, and resets wake bodies too
**What goes wrong:** 260 bodies created with `setSleeping(true)` report `isSleeping()` true before any step, then **all 260 are awake after the first `world.step()`**. After that Rapier lets them sleep naturally in about 2 s (257 of 260 after 120 steps), costing 0.8-1.1 ms/step in Node during that window.
**Why it happens:** newly inserted bodies are processed (and woken) by the first step; later modifications (`setTranslation`, `setEnabled`) wake bodies on the next step too. [VERIFIED: probe p8, p13, p16]
**How to avoid:** at world creation: create all bodies, `world.step()` once, then `body.sleep()` on each; verified they stay asleep for 10 further steps. In reset: write pose and groups for the dirty bodies, `world.step()` once, then `sleep()` them; verified 40 of 40 asleep after 60 steps and 0.0001 position drift. Track a per-prop `dirty` flag (set when a prop is woken by us or seen awake in the pose sync) so reset only touches those.
**Warning signs:** the awake-body count stays high on the Title screen; frame time is high for the first 2 s of every round.

### Pitfall 2: Ground collision restored on a prop that is below ground
**What goes wrong:** a prop with an end in the pit that gets ground collision back would be shoved upward by the solver. The rule below prevents that case; the 5.8 and 20.25 u/s upward speeds seen around restores in the sweep were props already launched by the moving wall (Pitfall 4). **How to avoid:** the `nextPhase` rule above (`lowestPointY >= -0.05` plus 0.2 distance hysteresis) and a `vy <= 3` clamp on `pit` bodies. **Warning signs:** a prop leaps out of the hole when you steer away.

### Pitfall 3: The seeded layout has overlapping props
**What goes wrong:** with seed 1337 and the current manifest, 34 footprint-disc pairs overlap (48 of 260 props). Waking everything and letting it settle moved 15 props by more than 0.3 units (largest 3.7, a lamp) with peak speed 4.6-6.4 u/s. A deeply overlapped crate pair did not explode, but the shuffle is visible. **How to avoid:** add a deterministic rejection pass to `placeProps` (retry up to ~20 times per prop from the same RNG stream, require `dist >= r_a + r_b + 0.1`), with a layout unit test asserting zero overlapping pairs for seed 1337 on the real manifest (the manifest lives in the client, so that test goes in `apps/client`). Phase 3 replaces the layout anyway. Note this changes the world (the Determinism note in `.claude/CLAUDE.md` warns that any change to placement order changes the world).

### Pitfall 4: Kinematic wall launches or strands props
See Anti-escape above. Probe numbers (45 s serpentine sweep, R=3.2, classes up to large): without carry 76 props scored, 2 of them more than R+0.5 from the hole; with carry 86 scored, 3 far; the clamp then holds restore-time upward speed to about 2-3 u/s. The few props still in `pit` at the end of each sweep were sitting inside the opening at that moment, not lost.

### Pitfall 5: One-off Rapier API behaviours to rely on exactly
- `init()` must be awaited before any other call; it is safe to call twice [VERIFIED: vitest]. 87 ms in Node.
- `ColliderDesc.cone(halfHeight, radius)`: apex at **+Y**, base at -halfHeight. `cylinder(halfHeight, radius)`: axis Y. `cuboid(hx, hy, hz)` takes half extents. [VERIFIED: point-in-shape probes]
- `Collider.setHalfExtents` resizes a cuboid in place; `setTranslationWrtParent` / `setRotationWrtParent` move it relative to the body [VERIFIED: d.ts + probe]. Setting a collider's world position while attached has no lasting effect [CITED: rapier.rs colliders].
- By default two colliders on non-dynamic bodies do not collide, which is why kinematic ring vs fixed ground does nothing [CITED: rapier.rs colliders].
- I did not test `setCollisionGroups` on a body that was truly asleep, so always call `wakeUp()` right after swapping groups; the docs say "it is recommended to always set the `wakeUp` argument to `true`" [CITED: rapier.rs rigid_bodies].
- `world.removeRigidBody` removes its colliders (bodies 2 -> 1 in the probe). `body.setEnabled(false)` disables the body and all its colliders [CITED: d.ts], and re-enabling works [VERIFIED].
- Handles are huge float encodings (`5e-324`-style); never use them as array indices or Map keys you print. Keep your own `uid`.
- `isSleeping()`, `translation(out)`, `rotation(out)` for 260 bodies cost about 0.11 ms per frame in Node [VERIFIED: probe].

### Pitfall 6: Wobble calibration
Setting angular velocity does almost nothing on a body resting flat (contacts damp it: 0-5 degrees at 2 rad/s). Torque impulses are mass-dependent and wildly non-linear (crate tilt 1.4 / 13 / 38 / 169 degrees at k = 2 / 4 / 6 / 10). **What works:** an upward impulse at the base edge, alternating sides: `applyImpulseAtPoint({0, mass * v, 0}, {cx ± 0.8 r, cy - h/2, cz}, true)` every 0.15-0.17 s with `v` about 1.8-2.5 u/s at gravity -20. Probe at v=1.8: crate 12 degrees, kiosk 7, bin 25, cone 112 (cone and bin can tip over, which is acceptable and funny); lamp barely moves (1-6 degrees) because of its small footprint, so give thin props a larger lever (use `max(r, 0.5)`). These are starting points for the phone playtest, kept in `physicsConfig.ts`.

### Pitfall 7: Camera zoom-out makes the hole feel slow
`HOLE_SPEED` is 12 world units per second and the view is 18 units across the short side. At Abyss the view is 43 units, so the same speed covers 2.4x less screen per second. Recommend `speed = HOLE_SPEED * (radius/START_RADIUS)^0.7` (the same exponent as the view), which keeps apparent speed constant. This raises the kinematic ring's speed to about 29 u/s at Abyss, hence the 0.8 ring thickness and the carry rule. Flag as tuning; it is not in CONTEXT.md.

### Pitfall 8: Fixed 1/60 with an accumulator on non-60 Hz screens
At 120 Hz the accumulator steps every other frame, so physics poses update at 60 Hz while the hole moves every frame (visible judder on falling props). At 30 fps there are 2 substeps per frame. Below 20 fps the 3-substep cap makes physics slow-motion. Start without pose interpolation; if the phone shows judder, store previous and current poses and lerp/slerp by `acc/STEP`. Also `MAX_DT` is 0.05 so a hiccup never exceeds 3 substeps.

### Pitfall 9: Existing tests encode the retired behaviour
`reset.test.ts` (uses `propRuntime` phases `gone/sinking/settled/idle`, `stepSwallow`, and 8 `applyEaten` calls expecting tier 1), `benchmark.test.ts` (sets `m.phase = 'gone'` for the cleared ending), shared `growth.test.ts` (`itemsToGrowAt`, `eatenThisTier`, "never advances past tier 4" via 1000 one-point eats), `swallow.test.ts`, `swallowStep.test.ts`, `tiers.test.ts` (stays valid if `TIERS` names stay), `layout.test.ts` (PropDef literals include `topple`), `footprint.test.ts` (keep: `fitsInHole`/`containment` are still valid pure geometry; `containment` becomes unused). `session.test.ts` and `pause.test.ts` drive `stepGame` with no physics loaded; they stay green only if `stepPhysics` is a no-op until ready. Keep it that way.

### Pitfall 10: Stale `@gape/shared` dist in client tests
Client tests import `@gape/shared` through `dist/`. Running `vitest` directly after editing shared source uses the old build. `pnpm test` (turbo `dependsOn: ["^build"]`) rebuilds first; for a single file use `pnpm --filter @gape/shared build && pnpm --filter @gape/client exec vitest run <file>`.

### Pitfall 11: Ground plane hides props below y=0 only where the plane is
The ground is an opaque plane with a shader-drawn hole, so a prop that sinks below y=0 outside the dark disc is cut by the plane (visual clipping, brief). Acceptable for Phase 2. Also at Abyss the 43-unit view in portrait shows about 93 units along the long side while the plane is 88 wide, so the clear colour shows at the map edge: enlarge `Ground` `SIZE` or accept.

## Code Examples

All Rapier snippets below were run against 0.21.0 in this session; the pure functions were type-checked under the repo's strict `tsconfig.base.json` and exercised with vitest 4.1.9 (scratch draft, not committed).

### Loader (the only module that names the runtime package)
```typescript
// apps/client/src/physics/rapierLoader.ts
import type * as RapierNs from '@dimforge/rapier3d-compat';

export type Rapier = typeof RapierNs;
let cached: Promise<Rapier> | null = null;

export function loadRapier(): Promise<Rapier> {
  cached ??= import('@dimforge/rapier3d-compat')
    .then(async (R) => { await R.init(); return R; })
    .catch((e: unknown) => { cached = null; throw e; }); // allow retry after a failed chunk fetch
  return cached;
}
```
Trigger from `main.tsx` after `render`, e.g. `requestIdleCallback ?? setTimeout`, and expose `physicsStatus` through the HUD store (`loading | ready | error`) so `Title.tsx` can label the Play button "Loading..." and call `startRound()` when ready. Node tests call `await loadRapier()` once in `beforeAll`.

### Shared constants and pure rules (draft, verified)
```typescript
// packages/shared/src/stages.ts   (functions <= 20 lines, lint-clean)
export const STAGES: readonly Stage[] = [
  { index: 0, name: 'pothole',  threshold: 0,   radius: 1.5, maxClassRank: 0 },
  { index: 1, name: 'manhole',  threshold: 24,  radius: 2.0, maxClassRank: 1 },
  { index: 2, name: 'sinkhole', threshold: 90,  radius: 2.7, maxClassRank: 2 },
  { index: 3, name: 'crater',   threshold: 200, radius: 3.8, maxClassRank: 3 },
  { index: 4, name: 'abyss',    threshold: 380, radius: 5.2, maxClassRank: Number.POSITIVE_INFINITY },
];
export function stageForScore(score: number): number {
  let stage = 0;
  for (const s of STAGES) if (score >= s.threshold) stage = s.index;
  return stage;
}
export function stageAllows(stage: number, cls: PropClass): boolean {
  const s = STAGES[stage];
  return s !== undefined && classRank(cls) <= s.maxClassRank; // unknown class ranks Infinity: only Abyss
}
export function easeRadius(radius: number, target: number, dt: number): number {
  const next = target + (radius - target) * Math.exp(-dt * EASE_RATE); // EASE_RATE = 9: 99% in ~0.5 s
  return Math.abs(next - target) < 0.002 ? target : next;
}
```
```typescript
// packages/shared/src/swallowRules.ts
export function lowestPointY(d: Dims, y: number, q: Quat): number {
  const r10 = 2 * (q.x * q.y + q.w * q.z);
  const r11 = 1 - 2 * (q.x * q.x + q.z * q.z);
  const r12 = 2 * (q.y * q.z - q.w * q.x);
  if (d.shape === 'box') {
    return y - (Math.abs(r10) * d.halfWidth + Math.abs(r11) * d.halfHeight + Math.abs(r12) * d.halfWidth);
  }
  return y - (Math.abs(r11) * d.halfHeight + d.halfWidth * Math.sqrt(Math.max(0, 1 - r11 * r11)));
}
export function nextPhase(i: PhaseInput): 'rest' | 'pit' {
  if (i.phase === 'rest') return i.classAllowed && i.dist < i.holeRadius ? 'pit' : 'rest';
  const clear = i.dist > i.holeRadius + LEAVE_MARGIN; // 0.2
  return clear && i.lowestY >= -GROUND_EPS ? 'rest' : 'pit'; // GROUND_EPS 0.05
}
export function scoreDepth(halfWidth: number, halfHeight: number): number {
  return -(Math.hypot(halfWidth, halfHeight) + 0.1);
}
```
Draft test facts (passed): `stageForScore` over `[0,23,24,89,90,199,200,379,380,5000]` gives `[0,0,1,1,2,2,3,3,4,4]`; a 2x2x1.8 crate at y=0.9 identity has lowest 0, rotated 90 degrees about z at y=1 lowest 0; `easeRadius` from 1.5 to 2.0 at 1/60 snaps in 0.5-1.2 s with rate 6 (use rate 9 for about 0.5 s to 99%).

### World, ring, props (Rapier calls)
```typescript
// Source: probed against @dimforge/rapier3d-compat 0.21.0
const world = new R.World({ x: 0, y: -20, z: 0 });
world.timestep = 1 / 60;                       // default is 0.016666667 already
// ground
const gb = world.createRigidBody(R.RigidBodyDesc.fixed());
world.createCollider(R.ColliderDesc.cuboid(48, 0.5, 48).setTranslation(0, -0.5, 0)
  .setCollisionGroups(groups(GROUND, PROP)).setFriction(0.8), gb);
// ring: one kinematic body, N segment colliders, resized in place
const ring = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
for (let i = 0; i < N; i++)
  cols.push(world.createCollider(R.ColliderDesc.cuboid(t / 2, D / 2, 0.1)
    .setCollisionGroups(groups(RIM, PROP)).setFriction(0.2), ring));
function setRing(R_open: number): void {
  const rc = R_open + t / 2, L = (Math.PI * rc / N) * 1.2;
  cols.forEach((c, i) => {
    const th = (i / N) * Math.PI * 2, a = -th / 2;
    c.setHalfExtents({ x: t / 2, y: D / 2, z: L });
    c.setTranslationWrtParent({ x: rc * Math.cos(th), y: -D / 2, z: rc * Math.sin(th) });
    c.setRotationWrtParent({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) });
  });
}
// per substep i of n:  ring.setNextKinematicTranslation(lerp(start, holePos, i / n));  reset: ring.setTranslation(p, true)
// prop body (centred geometry, so y = height / 2)
const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
  .setTranslation(x, h / 2, z).setRotation({ x: 0, y: Math.sin(rot / 2), z: 0, w: Math.cos(rot / 2) })
  .setLinearDamping(0.05).setAngularDamping(0.3));
const cd = shape === 'box' ? R.ColliderDesc.cuboid(r, h / 2, r)
  : shape === 'cone' ? R.ColliderDesc.cone(h / 2, r) : R.ColliderDesc.cylinder(h / 2, r);
const col = world.createCollider(cd.setDensity(1).setFriction(0.6).setRestitution(0.05)
  .setCollisionGroups(REST_GROUPS), body);
// after creating all bodies:  world.step(); for (const b of bodies) b.sleep();
// rest -> pit:  col.setCollisionGroups(PIT_GROUPS); body.wakeUp();   pit -> rest: col.setCollisionGroups(REST_GROUPS)
// scored:       body.setEnabled(false)
// reset (dirty ones): setEnabled(true); setTranslation(seed, false); setRotation(seedQ, false); setLinvel(0,false); setAngvel(0,false);
//                     col.setCollisionGroups(REST_GROUPS); then ONE world.step(), then body.sleep()
```

### Pose to instance matrix
```typescript
// scene/Props.tsx (module scratch: pos, quat, ONE = new Vector3(1,1,1), m = new Matrix4())
mesh.setMatrixAt(i, m.compose(pos.set(x, y, z), quat.set(qx, qy, qz, qw), phase === 'gone' ? ZERO_ISH : ONE));
```

## Stage Table and Tuning

Proposed config (all values live in `STAGES` plus camera constants; adjust after the phone playtest):

| Stage | Threshold (pts) | Opening radius | Classes | Camera short-side view (units) | Next-stage margin* |
|-------|-----------------|----------------|---------|--------------------------------|--------------------|
| 0 Pothole | 0 | 1.5 (= `START_RADIUS`) | small | 18.0 | 9.2x |
| 1 Manhole | 24 | 2.0 | + medium | 22.0 | 8.1x |
| 2 Sinkhole | 90 | 2.7 | + large | 27.2 | 6.5x |
| 3 Crater | 200 | 3.8 | + huge | 34.5 | 4.7x |
| 4 Abyss | 380 | 5.2 | everything (rank Infinity) | 43.0 | final |

\*Margin = points still available in allowed classes when the stage is entered, divided by the points needed to reach the next threshold. Computed from the real manifest: class capacities small 220 (pebble 100x1 + cone 60x2), medium 340 (bin 40x4 + lamp 30x6), large 240 (crate 20x12), huge 250 (kiosk 10x25); cumulative 220 / 560 / 800 / 1050; total 1050 [VERIFIED: apps/client/src/content/manifest.ts:8-13, quoted below]. Camera view = `18 * (radius/1.5)^0.7`, computed continuously from the eased `growth.radius` (so the camera eases for free).

```
{ id: 'pebble', shape: 'box', class: 'small', footprintRadius: 0.35, height: 0.4, topple: false, points: 1, ..., spawnCount: 100, ...},
{ id: 'cone', shape: 'cone', class: 'small', footprintRadius: 0.4, height: 1.0, topple: true, points: 2, ..., spawnCount: 60, ...},
{ id: 'bin', shape: 'cylinder', class: 'medium', footprintRadius: 0.55, height: 1.1, topple: true, points: 4, ..., spawnCount: 40, ...},
{ id: 'lamp', shape: 'cylinder', class: 'medium', footprintRadius: 0.25, height: 3.2, topple: true, points: 6, ..., spawnCount: 30, ...},
{ id: 'crate', shape: 'box', class: 'large', footprintRadius: 1.0, height: 1.8, topple: false, points: 12, ..., spawnCount: 20, ...},
{ id: 'kiosk', shape: 'box', class: 'huge', footprintRadius: 1.8, height: 3.0, topple: false, points: 25, ..., spawnCount: 10, ...},
```

Pacing against the benchmark curve (`DEFAULT_ROUND_CONFIG`: `openingTime: 60, firstBenchmark: 30, benchmarkMultiplier: 1.3, extension: 20` [VERIFIED: packages/shared/src/round.ts:16-21]): the goals are 30, 39, 51, 66, 86, 111, 145, 188, 245, 318, 414, 538, 699, 909. Manhole (24) lands just before goal 1, Sinkhole (90) between goals 5 and 6, Crater (200) between goals 8 and 9, Abyss (380) between goals 10 and 11, so stage-ups never coincide with a timer extension pop. Radius fit: each stage's opening is 1.5-3.6x the circumscribed radius of its largest allowed prop (crate corners 1.41 vs 2.7, kiosk corners 2.55 vs 3.8), so a centred allowed prop always falls and an off-centre one teeters.

Unit-test invariants to guard "every class reachable" (a client test that imports `MANIFEST` and `STAGES`): thresholds strictly increase; radii strictly increase and `STAGES[0].radius === START_RADIUS`; for each non-final stage `capacity(allowed classes) - threshold >= 2 * (nextThreshold - threshold)`; the last threshold is `<= benchmarkAt(10)` (414) and `<=` total manifest points; every class in the manifest is allowed by some stage; Abyss allows an unknown future class name.

## Module Change Map

| Module | Change |
|--------|--------|
| `shared/stages.ts` (new), `swallowRules.ts` (new), `physicsConfig.ts` (new) | As above; add all three to `index.ts` |
| `shared/growth.ts` | `GrowthState` -> `{ radius, score, tier }`; `applyEaten` = add points, `tier = stageForScore(score)`; remove `eatenThisTier`, `itemsToGrowAt`, `GROW_FACTOR`; keep `initialGrowth(radius)`; radius is eased in `gameLoop`, not here |
| `shared/tiers.ts` | Keep `TIERS` names for `ui/format.ts`, or re-export derived from `STAGES` |
| `shared/manifest.ts` | Remove `topple`; optional `density` is not needed (per-class table in `physicsConfig`); `PropClass` stays a closed union for now, `CLASS_ORDER` is the extension point |
| `shared/swallow.ts`, `swallowStep.ts` (+ tests) | Delete once nothing imports them (do last, after the new path is green) |
| `shared/layout.ts` | Non-overlap rejection pass (same RNG stream), new test |
| `client/content/manifest.ts` | Drop `topple` fields |
| `client/game/propsRuntime.ts` | `propRuntime: Map<uid, { phase: 'rest' | 'pit' | 'gone' }>`, `remaining` counter, `allPropsGone() = remaining === 0`, pose buffer seed; `resetProps` resets phases and poses in place (the Map, objects and arrays keep identity: tests assert it) |
| `client/game/gameLoop.ts` | Replace `stepSwallow` line by `easeRadius` + `stepPhysics(dt)`; detect `tier` change after `applyEaten` and call `noteStageUp` |
| `client/game/session.ts` | `stageSeq` (like `extensionSeq`), reset in `resetGame`, add physics reset (`resetPhysics()` is a no-op when not loaded); publish `stageSeq`; `playWhenReady()` |
| `client/game/store.ts` | `HudSnapshot` gains `stageSeq`, `physics` status; update `INITIAL_HUD` |
| `client/game/swallowSystem.ts` | Delete after replacement |
| `client/scene/Props.tsx`, `propTransforms.ts`, `propGeometry.ts` | Matrix from pose buffer; delete sinking/toppling transforms; centred geometry |
| `client/scene/Hole.tsx` + `Ground.tsx` + `holeShader.ts` | Rim pulse (a `pulse` 0..1 decaying value read per frame; add a `uPulse` uniform or scale the torus tube) |
| `client/scene/CameraRig.tsx`, `cameraConfig.ts` | `viewUnitsForRadius(r)`; zoom set imperatively in `useFrame` (`cam.zoom = ...; updateProjectionMatrix()` when changed); keep `zoomForViewport(w, h)` working with a default radius so `cameraConfig.test.ts` stays valid |
| `client/ui/Hud.tsx`, `format.ts`, `styles.css` | `StageBanner` keyed on `stageSeq` (non-blocking, auto-fading, `prefers-reduced-motion` already handled by the existing CSS pattern), `liveMessage` announces the stage; chip already re-pops on tier change |
| `client/ui/Title.tsx`, `main.tsx` | Kick off `ensurePhysics` after first render; Play shows "Loading..." until ready, retry on error |
| `client/holeState.ts` | Optional `speedForRadius`; `resetHole` unchanged (`START_RADIUS` 1.5) |

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Scripted sink/topple state machine (`stepProp`) | Rigid bodies + group swap + depth scoring | This phase | Retire `swallow.ts`, `swallowStep.ts`, `topple`, `propTransforms` sinking/toppling |
| Tier by item count (`itemsToGrowAt`, x1.6 radius) | Tier by score thresholds, discrete radius per stage | This phase | `growth.ts` and its tests rewritten |
| `rapier3d-compat` 0.12.0 (via `@types/three`) | 0.21.0 direct dependency | Registry latest 2026-09-25 | Adds soft-body API to the typings; no API we use changed (probed). The rapier.js changelog page lists entries only to 0.19.3 [CITED: raw.githubusercontent.com/dimforge/rapier.js/master/CHANGELOG.md]; behaviour of 0.21.0 was therefore verified by probe, not by changelog. |

**Deprecated/outdated:** `restrictTranslations` / `restrictRotations` (deprecated in favour of `setEnabledTranslations` / `setEnabledRotations` per the 0.21.0 d.ts); `RigidBodyDesc.newDynamic()` style aliases exist next to `dynamic()`; use the short names.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | WASM compile + base64 decode of the 3.08 MB module takes roughly 100-300 ms on a mid-range phone (Node measured 87 ms) | Summary, Loader | Play may wait visibly on slow phones; measure in the end-of-phase phone check |
| A2 | Rapier step cost on a phone is 3-6x Node (0.2 ms average, 1-6 ms worst case here) and stays inside a 16 ms frame with mostly asleep bodies | Pose buffer, Pitfall 1 | Frame drops on low-end phones; PHY-03 proper is Phase 3/5 |
| A3 | Proposed thresholds (24/90/200/380), radii (1.5/2.0/2.7/3.8/5.2), ease rate 9, ring thickness 0.8, depth 8, gravity -20, damping, friction, wobble v=2.0 are good defaults | Stage Table, Pitfall 6 | Feel is off; all are constants in two config files, tuned by eye on a phone |
| A4 | Scaling `HOLE_SPEED` with radius^0.7 is wanted; CONTEXT.md does not mention it | Pitfall 7 | Hole feels slow at higher stages if omitted; drop if Joshua prefers the fixed speed |
| A5 | `navigator.vibrate` is unsupported on iOS Safari and is a safe no-op there | Stage-up Feedback | Cosmetic only |
| A6 | three's `ConeGeometry` apex is +Y (matches Rapier's cone) so centred geometry lines up with the collider | Pose buffer | A cone renders upside down relative to its body; check on first run |
| A7 | One-time "Too big, grow first!" hint and haptic are optional (Claude's Discretion) | Summary | None |
| A8 | Rapier cross-machine determinism is not guaranteed, so tests assert time-bounded outcomes (for example "within 3 s"), not exact positions | Validation | Flaky tests if exact positions are asserted |

## Open Questions

1. **Is the Phase 2 stage-up UI covered by a UI-SPEC?**
   - What we know: `workflow.ui_phase` is true; Phase 1 has `01-UI-SPEC.md`; Phase 2 has only CONTEXT and DISCUSSION-LOG.
   - What's unclear: banner position, duration and style are not specified.
   - Recommendation: planner either runs `/gsd-ui-phase 2` first or treats banner timing (about 1.6 s, non-blocking, top-centre under the chip) as discretion following the Phase 1 `pop` / `fade` keyframes in `styles.css`.
2. **Real WASM init and step cost on Joshua's phone.** Unknown; the plan should put a measured readout (init ms, mean and max step ms in DEV via the existing `Stats`) on the end-of-phase human check rather than gate on a number.
3. **Do too-big props wobble convincingly, or should they also be shoved ("block")?** CONTEXT.md locks wobble. If the phone check says it reads weakly, the deferred alternative is a thin above-ground lip on the ring that only collides with disallowed-class props. Not planned now.
4. **Hole speed scaling (A4).** Needs a yes/no from the autopilot default; recommendation is yes.
5. **"Clipped" props with the centre outside the opening.** Under the locked centre rule these do not tip (physically they are still supported). Success criterion 1 is satisfied by props that cross the edge, by falling neighbours, and by wobble; if the phone check wants more "bump", add a small lean impulse toward the hole for allowed props whose footprint overlaps the opening but whose centre is outside. Left off by default.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | build, vitest, Rapier-in-node tests | ✓ | v22.23.5 | — |
| pnpm | workspace | ✓ | 10.27.0 | — |
| npm registry via proxy | installing `@dimforge/rapier3d-compat` | ✓ | `npm view/install` work | — |
| `api.npmjs.org` (download stats) | package legitimacy seam | ✗ (proxy 403) | — | Seam returns `unknown-downloads`; handled by the human-verify checkpoint |
| vitest 4.1.9 (repo) | client and shared tests | ✓ | 4.1.9 | — |
| Real phone / headless GPU browser | frame rate, feel, WASM init on device | ✗ in this sandbox | — | Manual end-of-phase check by Joshua (`human_verify_mode: end-of-phase`) |

Baseline run this session: `@gape/shared` 11 files / 92 tests pass; `@gape/client` 9 files / 36 tests pass.

**Missing dependencies with no fallback:** none for planning or automated tests.
**Missing dependencies with fallback:** a phone for visual and performance acceptance (manual checkpoint).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.9 (both packages) |
| Config file | `packages/shared/vitest.config.ts` (coverage 80/80/80/80, `src/index.ts` excluded); client has none (defaults, node environment, `src/__tests__/*.test.ts`) |
| Quick run command | `pnpm --filter @gape/shared test <name>` and `pnpm --filter @gape/shared build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| Full suite command | `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build` (CI runs these plus `pnpm test`) |

A Rapier-in-node test needs `await loadRapier()` once (about 90 ms) and builds worlds directly; each integration test should finish in under 2 s of wall time. Assert outcomes within step budgets (for example "scored within 180 steps"), not exact coordinates (A8).

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GRW-01 | `STAGES` strictly increasing; `stageForScore` boundaries and multi-stage jumps; `applyEaten` moves score and tier; `easeRadius` converges monotonic, no overshoot, about 0.5 s | unit (shared) | `pnpm --filter @gape/shared test stages growth` | ❌ Wave 0 (`stages.test.ts`; rewrite `growth.test.ts`) |
| GRW-01 | Radii and thresholds make every class reachable (capacity margin >= 2, last threshold <= `benchmarkAt(10)`) | unit (client, imports `MANIFEST`) | `pnpm --filter @gape/client exec vitest run src/__tests__/stageTuning.test.ts` | ❌ Wave 0 |
| GRW-02 | `stageAllows` truth table for 5 stages x 4 classes, unknown class only at Abyss | unit (shared) | `pnpm --filter @gape/shared test stages` | ❌ Wave 0 |
| GRW-02 | A disallowed-class prop never changes groups while the hole sits under it for 3 s; it does once the score reaches the next threshold | Rapier integration (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/physicsGating.test.ts` | ❌ Wave 0 |
| GRW-04 | Disallowed prop under the hole receives wobble kicks (tilt > 1 degree seen) and stays at rest height; `wobbleKick` schedule alternates sides at the configured period | unit + integration | same files | ❌ Wave 0 |
| GRW-03 | `noteStageUp` increments `stageSeq` once per stage crossing (including a two-stage jump as one event with the final stage), `resetGame` clears it, HUD `tier` changes | unit (client, `stepGame`) | `pnpm --filter @gape/client exec vitest run src/__tests__/stageUp.test.ts` | ❌ Wave 0 |
| GRW-03 | Banner, chip pop, rim pulse, camera ease visible and clear on a phone | manual | — | manual-only: needs eyes and a phone |
| PHY-01 | Props settle at `height/2` and fall asleep; an edge impulse tips a prop (pose changes only through body state); poses come from the body, not a script | Rapier integration | `pnpm --filter @gape/client exec vitest run src/__tests__/physicsRest.test.ts` | ❌ Wave 0 |
| PHY-01 | Tip and tumble look believable | manual | — | manual-only |
| PHY-02 | Prop narrower than the opening, centre over it: scored within a step budget and `applyEaten` called once; same prop wider than a forced small `growth.radius` stays at rest height for 3 s and is never scored; growing the radius then scores it | Rapier integration | `pnpm --filter @gape/client exec vitest run src/__tests__/physicsHole.test.ts` | ❌ Wave 0 |
| PHY-02 | No pop on leaving: after steering away from a rim-resting prop, max upward speed over the next 20 steps < 4 | Rapier integration | same | ❌ Wave 0 |
| PHY-02 | Rules `nextPhase` truth table (allowed, over, hysteresis, below-ground), `lowestPointY` for box/cylinder at identity and 90-degree tilts, `scoreDepth` | unit (shared) | `pnpm --filter @gape/shared test swallowRules` | ❌ Wave 0 |
| FND-01 (regression) | Play Again x3 yields identical pose buffers and group flags, same body handles, ring at start radius, `propRuntime` identity preserved, at least 95% of bodies asleep after reset | Rapier integration | `pnpm --filter @gape/client exec vitest run src/__tests__/reset.test.ts` | ✅ exists, must be rewritten for phases |
| RND-04 (regression) | Round ends `cleared` when `remaining === 0` | unit (client) | `.../benchmark.test.ts` | ✅ exists, update |
| layout | Seed 1337 on the real manifest has zero overlapping pairs; placement stays deterministic | unit | shared `layout.test.ts` (generic), client `manifest.test.ts` (real manifest) | ✅ extend |
| groups | `interactionGroups` returns unsigned u32; rest/pit/ring/ground interaction matrix matches the documented rule | unit (shared) | `pnpm --filter @gape/shared test physicsConfig` | ❌ Wave 0 |
| load | Dynamic import: no static import of the runtime package outside `rapierLoader.ts` (a grep-style test over `apps/client/src`), and `loadRapier()` caches and retries after failure | unit | `.../physicsLoader.test.ts` | ❌ Wave 0 |
| perf (informational) | 260 bodies, 600 steps, mean step under 5 ms in Node | integration | in `physicsHole.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** the touched package's quick command (shared tests run in about 1 s; client in about 1-3 s)
- **Per wave merge:** `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Phase gate:** full suite green, then Joshua's phone check (frame feel, tip/tumble, wobble readability, stage-up cue, Play-wait on mobile data) before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `packages/shared/src/__tests__/stages.test.ts`, `swallowRules.test.ts`, `physicsConfig.test.ts`; rewrite `growth.test.ts`; update `layout.test.ts` (no `topple`, overlap test); delete `swallow.test.ts`, `swallowStep.test.ts` with their modules
- [ ] `apps/client/src/__tests__/physicsRest.test.ts`, `physicsHole.test.ts`, `physicsGating.test.ts`, `stageUp.test.ts`, `stageTuning.test.ts`, `physicsLoader.test.ts`; rewrite `reset.test.ts`, update `benchmark.test.ts`, `manifest.test.ts`
- [ ] Framework install: `pnpm --filter @gape/client add @dimforge/rapier3d-compat@^0.21.0` and commit the lockfile
- [ ] A shared test helper in the client for "build physics world + advance N steps with a hole at (x, z)"

## Security Domain

`security_enforcement` is enabled (ASVS level 1). This phase is client-only game logic with no network, auth, storage or user text input.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | minimal | Only pointer/keyboard input already clamped by `clampDt` and bounds; physics inputs are internal numbers. Clamp body velocities (anti-launch) and guard non-finite poses before writing to the pose buffer |
| V6 Cryptography | no | — |
| V14 Configuration / dependencies | yes | Exact package name, lockfile committed and `--frozen-lockfile` in CI, no install scripts, `human-verify` checkpoint for the flagged package |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Typosquatted or substituted physics package | Tampering | Pin `@dimforge/rapier3d-compat` by exact name and `^0.21.0`, review the lockfile diff, verify repository dimforge/rapier |
| Large WASM blocks the main thread at first load | Denial of Service (self) | Lazy dynamic import after first paint; Play waits with a visible loading state; retry on failure |
| NaN/Infinity in physics state corrupts rendering or the cleared check | Tampering (self) | Guard pose sync with `Number.isFinite`; backstop `y < -20` disables a body; clamp velocities |
| WASM memory growth on repeated resets | Denial of Service (self) | Reuse bodies (disable/enable, never recreate per round); `world.free()` only on HMR dispose |

## Sources

### Primary (HIGH confidence)
- `@dimforge/rapier3d-compat@0.21.0` package itself, installed in a scratch directory with `--ignore-scripts`: `dist/*.d.ts` (World, RigidBody, Collider, interaction groups, integration parameters) and 16 behaviour probes run in Node 22.23.5 (group swap, ring geometry, resize, kinematic motion, carry, sleep and wake, enable and disable, wobble calibration, 260-body timing, full-map sweep).
- vitest 4.1.9 from the repo run against a scratch project: dynamic `import('@dimforge/rapier3d-compat')`, `init()` twice, world step in the node environment.
- Vite 8.1.0 scratch build with a dynamic import: separate chunk 4,335,105 bytes raw, 1,643,392 gzip, 1,195,556 brotli; entry 2.1 kB; chunk-size warning only.
- Repo files read this session: `apps/client/src/content/manifest.ts`, `packages/shared/src/{manifest,tiers,growth,round,layout,swallow,swallowStep,footprint}.ts`, `apps/client/src/{holeState,game/*,scene/*,ui/*}`, existing tests, `eslint.config.mjs`, `turbo.json`, `.github/workflows/ci.yml`, `.claude/CLAUDE.md`, `.planning/{REQUIREMENTS,STATE,ROADMAP,config}`.

### Secondary (MEDIUM confidence)
- [rapier.rs JS guide: colliders](https://rapier.rs/docs/user_guides/javascript/colliders): collision/solver group bit layout and examples, `ActiveCollisionTypes`, "Setting a collider's position while attached has no lasting effect".
- [rapier.rs JS guide: rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies): kinematic position-based semantics, sleeping and wake-up wording, `wakeUp` advice, CCD advice.
- [rapier.rs JS guide: getting started](https://rapier.rs/docs/user_guides/javascript/getting_started_js): `RAPIER.init()` usage; compat packages embed the WASM as base64.
- [rapier.js CHANGELOG](https://raw.githubusercontent.com/dimforge/rapier.js/master/CHANGELOG.md): lists entries only up to 0.19.3 (2025-11-05); includes 0.19.2 "kinematic bodies now wake up when their velocity is set" and "slow-moving kinematic bodies no longer fall asleep".

### Tertiary (LOW confidence)
- Phone-side timings and iOS vibration support (assumptions A1, A2, A5).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. One locked dependency, version and files verified; SUS flag explained as an environment artifact.
- Architecture: HIGH for the hole-body model, group layout, ring resize, sleep and reset patterns (all probed); MEDIUM for the carry/clamp parameters (probe-tuned in Node only).
- Pitfalls: HIGH for the five that were reproduced (asleep wake-up, restore pop, layout overlap, launch/strand, wobble calibration); MEDIUM for phone-only ones (judder, WASM init, view and speed feel).
- Stage tuning: MEDIUM. Capacities and margins are computed from the real manifest; the feel needs a playtest.

**Research date:** 2026-12-15
**Valid until:** 2027-01-14 for Rapier facts (pinned `^0.21.0`; re-probe if the version moves to 0.22); tuning numbers stay valid until the Phase 3 city replaces the layout and manifest.
