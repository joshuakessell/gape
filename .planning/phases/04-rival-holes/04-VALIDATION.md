---
phase: "04"
slug: "rival-holes"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 04 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from the research Validation Architecture; each plan's `<verify><automated>` blocks implement the rows below.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.9 (both packages) |
| **Quick run command** | `pnpm --filter @gape/shared test <name>` / `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| **Full suite command** | `pnpm lint && pnpm typecheck && pnpm test && pnpm --filter @gape/shared test:coverage && pnpm build` |
| **Estimated runtime** | ~120 seconds (the two budget files add about 20 s of real frames) |

## Sampling Rate

- **After every task commit:** the touched package's quick command (each task's `<automated>` line)
- **After every plan wave:** the full suite command
- **Max feedback latency:** 120 seconds

## Validation Architecture (from 04-RESEARCH.md)

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 (shared: `packages/shared/vitest.config.ts`, include `src/**/*.test.ts`, coverage thresholds 80%; client: tests under `apps/client/src/__tests__`, read `@gape/shared` from `dist`, so shared builds first) |
| Config file | `packages/shared/vitest.config.ts`; client `apps/client/vite.config.ts` gains `test.setupFiles` pointing at `src/__tests__/vitestSetup.ts` (04-05) |
| Rival-free default | `vitestSetup.ts` sets the rival count to 0 before every client test file, so every Phase 1 to 3 test runs exactly as before; rival tests opt in with `setRivalConfig` and put the count back in `afterEach` |
| Quick run command | `pnpm --filter @gape/shared test <name>` ; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| Full suite command | `pnpm lint && pnpm typecheck && pnpm test` (turbo builds shared first) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AI-01 | `decide` picks seek, wander, flee, chase; staggered 5 Hz first decisions; seeded per-rival streams; steering, wander and wall-safe flee goals | unit (shared) | `pnpm --filter @gape/shared test rivalAi` | ✅ |
| AI-01 | Spawn points one per quadrant, at least 20 from the player start; `chunkSpan` returns clamped column and row ranges covering a circle | unit (shared) | `pnpm --filter @gape/shared test rivalSpawn cityChunks` | ✅ |
| AI-01 | With 3 rivals over about 30 simulated seconds every rival moves, stays inside `PLAY_BOUNDS`, and at least one scores; a rival at a stage threshold eases to that stage radius; Play Again respawns | integration (node + Rapier) | `pnpm --filter @gape/client exec vitest run src/__tests__/rivalRoam.test.ts` | ✅ |
| AI-01 | Rivals sense only props they could swallow, through the chunks under their sense circle | integration | `pnpm --filter @gape/client exec vitest run src/__tests__/rivalSense.test.ts` | ✅ |
| AI-01 (render) | Hole registry and draw list sorted by radius; shader array uniforms (`MAX_HOLES` from shared, count gate, ascending-edge rule); one lip per hole in its rim colour | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/holeList.test.ts src/__tests__/holeShader.test.ts` | ✅ |
| AI-01 (UI) | Chip projection (rim top above the centre, 8 px gap, hidden off screen, clamped below the HUD); driver writes only on change and records who was on screen | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/chipProjection.test.ts src/__tests__/chipDriver.test.ts src/__tests__/screenRoot.test.tsx` | ✅ |
| AI-02 | A rival parked on an isolated prop scores it exactly once, the prop is gone for the player, the player's score is unchanged; the reverse | integration | `pnpm --filter @gape/client exec vitest run src/__tests__/rivalCompete.test.ts` | ✅ |
| AI-02 | Two holes over one prop: exactly one scores (nearest, then lower id); ownership cleared on reset | integration | same file | ✅ |
| AI-02 | Active set with several holes: every skipped prop would have stayed at rest for every hole, props near any hole are visited, far props are not | integration | `pnpm --filter @gape/client exec vitest run src/__tests__/physicsActiveSet.test.ts` | ✅ |
| AI-02 | Ring pool: N rings enabled, unused disabled, reset re-places, handles stable across rounds | integration | `pnpm --filter @gape/client exec vitest run src/__tests__/physicsHole.test.ts src/__tests__/reset.test.ts` | ✅ |
| AI-03 | Containment strictness (equal radius never, boundary swallows), gain `round(score/2) + 10`, nested chains smallest first, simultaneous pairs, dead holes ignored, standings ties share the better place | unit (shared) | `pnpm --filter @gape/shared test holes` | ✅ |
| AI-03 | `endRound(state, 'swallowed')` ends a running or paused round | unit (shared) | `pnpm --filter @gape/shared test round` | ✅ |
| AI-03 | Player inside a larger rival: round ends `'swallowed'` that frame with the eater's name; player larger: rival retired, ring disabled, gain applied, pit props handed over, benchmark can trigger; one event per frame; rival news only when on screen and not over a fresh "you" toast | integration | `pnpm --filter @gape/client exec vitest run src/__tests__/holeSwallow.test.ts` | ✅ |
| AI-03 | Copy: `Swallowed by {Name}!` heading, live line, toast text (one victim, n victims, rival event), `liveMessage` priority stage > swallow > goal, `cueKey` includes `eventSeq`, `ordinal`, `placeLine`, Place row hidden at 0 rivals | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/format.test.ts src/__tests__/hudEvent.test.tsx` | ✅ extend / ❌ Wave 0 |
| AI-04 | `assertRivalConfig` rejects count above 7, negative or fractional count, aggression outside 0..1, speed outside (0, 1.25]; `sanitizeRivalConfig` never throws and clamps | unit (shared) | `pnpm --filter @gape/shared test rivals` | ✅ |
| AI-04 | URL override honoured only in DEV; garbage ignored; a changed config applies at the next `startRound` | unit + integration | `pnpm --filter @gape/client exec vitest run src/__tests__/rivalTuning.test.ts` | ✅ |
| AI-04 | Budget: 3 and 6 rivals through real `stepGame`, physics mean ≤ 4 ms, AI mean ≤ 1 ms, whole frame mean ≤ 6 ms, awake and visited ≤ min(bound × (1 + rivals), half the props); direct `stepPhysics` budget with parked and moving rival views keeps mean 4 ms and p95 10 ms | integration (timing + deterministic counts) | `pnpm --filter @gape/client exec vitest run src/__tests__/rivalBudget.test.ts src/__tests__/physicsBudget.test.ts` | ✅ |
| AI-04 | DEV readout line includes `ai N.N ms`, never NaN | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/readoutText.test.ts` | ✅ |
| AI-04 (UI) | Rival rim palette (7 colours, 3:1 on every ground, 4.5:1 against the hole interior, pairwise distinct, no yellow, 3.85:1 against the chip fill); names (7 unique, 4 to 8 chars, none a stage name) | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/palette.test.ts src/__tests__/format.test.ts` | ✅ |
| AI-04 | Aggression applies at the next round end to end | integration | `pnpm --filter @gape/client exec vitest run src/__tests__/rivalAggression.test.ts` | ✅ (audit) |
| SC5 | Smooth frame rate with 3 rivals on a mid-range phone | manual | real device pass | — (Manual-Only) |

### Sampling Rate
- **Per task commit:** the touched test files via the quick commands above.
- **Per wave merge:** `pnpm lint` + `pnpm typecheck` + `pnpm test` + `pnpm --filter @gape/shared test:coverage`.
- **Phase gate:** full suite green (`lint`, `typecheck`, `test`, `test:coverage`, `build`) before `/gsd-verify-work`; shared coverage stays at or above 80% (new shared modules carry their own tests).

### Wave 0 Gaps
- [x] `packages/shared/src/__tests__/holes.test.ts`, `rivals.test.ts` (04-01), `rivalAi.test.ts`, `rivalSpawn.test.ts` (04-03)
- [x] `apps/client/src/__tests__/rivalCompete.test.ts` (04-02), `holeList.test.ts` (04-04), `rivalRoam.test.ts`, `rivalTuning.test.ts`, `rivalSense.test.ts` (04-05), `chipProjection.test.ts`, `chipDriver.test.ts` (04-06), `holeSwallow.test.ts` (04-07), `hudEvent.test.tsx` (04-08), `rivalBudget.test.ts` (04-09)
- [x] Client vitest setup: `apps/client/src/__tests__/vitestSetup.ts` and `test.setupFiles` in `apps/client/vite.config.ts` (04-05)
- [x] `physicsKit.ts` passes `id: 0` in `frames` and gains `framesMulti`; the direct `stepPhysics` call sites in `physicsBudget.test.ts` and `physicsActiveSet.test.ts` take a view list (04-02)
- [x] `holeShader.test.ts` rewritten for the array uniforms, keeping the numeric edge-order checks (04-04)
- Framework install: none (vitest already present)

## Manual-Only Verifications

All batched into the single end-of-phase phone pass (no checkpoint tasks in the plans).

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Frame rate with the default 3 rivals and the 6-rival stress | AI-04 / SC5 | Phone GPU and CPU | DEV build on a mid-range phone, one full round with 3 rivals and one with `?rivals=6`; watch the readout's physics and ai numbers and look for stutter |
| Rival rims legible on every zone and distinct from each other and from the player | AI-01 | Visual judgement | Drive past rivals on road, sidewalk, park and lot at stages 1, 3 and 5 |
| Name chips follow rivals without clutter and stay clear of the HUD | AI-01 | Visual judgement | Let several rivals bunch up near the top of the screen; chips stay readable and clamp below the HUD |
| Swallow toast placement with the stage-up banner, portrait and short landscape | AI-03 | Layout on a real viewport | Eat a rival right after a stage-up in both orientations |
| Results card with the Place row at 360 x 640 and in short landscape | AI-03 | Layout on a real viewport | End rounds by timeout and by being swallowed; the card fits without scrolling |

## Per-Task Verification Map

Paths: S = `packages/shared/src/__tests__/`, C = `apps/client/src/__tests__/`. Status updates as plans execute.

| Plan | Wave | Task | Req | Behaviour | Test files | Status |
|------|------|------|-----|-----------|------------|--------|
| 04-01 | 1 | 1 | AI-03 | Hole-vs-hole rule, gain and ordered resolution | S holes | green |
| 04-01 | 1 | 2 | AI-04 | Rival config limits, defaults, sanitiser | S rivals | green |
| 04-01 | 1 | 3 | AI-03 | Final place with ties; `'swallowed'` end reason | S holes, round (+ coverage) | green |
| 04-02 | 1 | 1 | AI-02 | Per-hole points, ring slots, owners, single capture pass | C rivalCompete, physicsHole, physicsGating, physicsRest, physicsBudget, physicsActiveSet, physicsCarry | green |
| 04-02 | 1 | 2 | AI-02 | Per-hole pit control; active set across all holes | C rivalCompete, physicsActiveSet, physicsCarry, physicsBudget, physicsHole | green |
| 04-02 | 1 | 3 | AI-02 | Ring pool place, enable, disable, stable handles | C physicsHole, reset, rivalCompete, physicsBoot, physicsBootFailure (+ full client suite) | green |
| 04-03 | 2 | 1 | AI-01 | Seek or wander on a staggered seeded schedule | S rivalAi | green |
| 04-03 | 2 | 2 | AI-01, AI-04 | Flee without wall pinning; chase scaled by aggression | S rivalAi | green |
| 04-03 | 2 | 3 | AI-01 | Quadrant spawns; `chunkSpan` | S rivalSpawn, cityChunks (+ coverage) | green |
| 04-04 | 2 | 1 | AI-01, AI-03 | Registry, radius-sorted draw list, 8-slot shader loop | C holeList, holeShader, reset, stageUp | green |
| 04-04 | 2 | 2 | AI-01 | One lip per hole; rival palette and names rules | C palette, format, holeList (+ full client suite) | green |
| 04-05 | 3 | 1 | AI-01, AI-02 | Rivals spawn, roam and eat in a real round; rival-free default | C rivalRoam, physicsHole, reset, pause, stageUp, benchmark, session (+ full client suite) | green |
| 04-05 | 3 | 2 | AI-04 | Config at next round; DEV-only URL override | C rivalTuning, rivalRoam | green |
| 04-05 | 3 | 3 | AI-01, AI-02 | Swallowable-only sensing via chunk span | C rivalSense, rivalRoam | green |
| 04-06 | 3 | 1 | AI-01 | Chip projection, driver after the camera, chip layer | C chipProjection, screenRoot | green |
| 04-06 | 3 | 2 | AI-01 | Chip show, hide, fade, write on change, on-screen record | C chipDriver, chipProjection (+ full client suite) | green |
| 04-07 | 4 | 1 | AI-03 | Rival swallows the player; Results heading and live line | C holeSwallow, format, rivalRoam, reset, benchmark | green |
| 04-07 | 4 | 2 | AI-03 | Player and rivals eat rivals; gains, pit handover, haptic | C holeSwallow, rivalCompete, rivalRoam | green |
| 04-07 | 4 | 3 | AI-03 | One event per frame, cue priority, final place | C holeSwallow, stageUp, reset, pause (+ full client suite) | green |
| 04-08 | 5 | 1 | AI-03 | Swallow toast, live text, `cueKey` with `eventSeq` | C format, hudEvent, screenRoot | green |
| 04-08 | 5 | 2 | AI-03 | On-screen and no-replace filter for rival news | C holeSwallow, chipDriver | green |
| 04-08 | 5 | 3 | AI-03 | Results Place row and ordinals | C format, holeSwallow (+ full client suite) | green |
| 04-09 | 5 | 1 | AI-04 | AI timing hook; 3-rival stepGame budget | C rivalBudget, rivalRoam | green |
| 04-09 | 5 | 2 | AI-04 | 6-rival stress; direct physics budget with rival views | C rivalBudget, physicsBudget | green |
| 04-09 | 5 | 3 | AI-04 | DEV readout AI time | C readoutText (+ full client suite) | green |
| audit | - | - | AI-04, SC4 | Aggression is tunable and applies at the next round, end to end (high aggression hunts a rich player, zero does not, mid-round change waits) | C rivalAggression (added by the Nyquist audit; fails if `aggression` is ignored) | green |

Every task carries an `<automated>` command; no three consecutive tasks lack automated verification.

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-15

## Success Criteria Map

| Criterion | Automated proof |
|-----------|-----------------|
| SC1 rivals roam, seek, grow through stages | shared rivalAi, rivalSpawn; C rivalRoam, rivalSense |
| SC2 shared props, gone for the other side | C rivalCompete, physicsHole |
| SC3 larger hole swallows a smaller one (rival or player) | S holes, round; C holeSwallow |
| SC4 count, aggression, speed from one config, next round | S rivals; C rivalTuning, rivalAggression |
| SC5 smooth frame rate | C rivalBudget, physicsBudget (CPU proxy); fps itself is Manual-Only |

## Audit Result (2026-12-15)

Gaps found: 1 (aggression had unit coverage only; no end-to-end next-round test). Filled by `rivalAggression.test.ts` (2 tests; verified to fail with `aggression` hard-coded in the rival system, production restored). No escalations. Phone-only items (fps, rim legibility, chip clutter, toast placement, Results fit at 360 x 640) remain under Manual-Only.
