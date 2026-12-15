---
gsd_state_version: "1.0"
current_phase: 05
current_phase_name: Real Assets & Phone Hardening
status: verification_deferred_human
stopped_at: Completed 05-09-PLAN.md
last_updated: "2026-12-15T09:29:33.657Z"
last_activity: 2026-12-15
last_activity_desc: Phase 05 verified (human_needed); all 5 phases built
state_head: 237c5350190f7b1951ed19dbce88e3559e48adf1
progress:
  total_phases: 5
  completed_phases: 1
  total_plans: 42
  completed_plans: 42
  percent: 20
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-06)

**Core value:** On a phone, a round of gape feels great: you swallow your way through a believable city, the hole grows through clear size stages, and the countdown pressure of hitting the next points benchmark keeps you playing.
**Current focus:** Milestone built; real-phone checks for Phases 02-05 pending

## Current Position

Phase: 05 (Real Assets & Phone Hardening) — BUILT, VERIFIED (human_needed)
Plan: 9 of 9 complete
Status: All 5 roadmap phases built and verified to human_needed; phone UAT batched (02-UAT..05-UAT)
Last activity: 2026-12-15 — Phase 05 verification, security and validation complete

Progress: [██████████] all plans complete (phases 02-05 awaiting phone checks)

Note: the original Phase 0 and Phase 1 (iso camera, hole, swallow loop) are already shipped on main and sit outside this roadmap. Roadmap phases restart at 1.

## Performance Metrics

**Velocity:**
- Total plans completed: 9
- Average duration: - min
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 9 | - | - |

**Recent Trend:**
- Last 5 plans: none yet
- Trend: n/a

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 02 P01 | 8min | 2 tasks | 26 files |
| Phase 02 P06 | 12min | 2 tasks | 8 files |
| Phase 02 P07 | 6min | 2 tasks | 6 files |
| Phase 02 P02 | 6 min | 2 tasks | 15 files |
| Phase 02 P03 | 12min | 2 tasks | 9 files |
| Phase 02 P04 | 25min | 3 tasks | 18 files |
| Phase 02 P05 | 15min | 2 tasks | 13 files |
| Phase 03 P01 | 8 min | 3 tasks | 18 files |
| Phase 03 P02 | 6 min | 2 tasks | 19 files |
| Phase 03 P03 | 6 min | 3 tasks | 11 files |
| Phase 03 P04 | 7 min | 2 tasks | 15 files |
| Phase 03 P05 | 11 min | 2 tasks | 20 files |
| Phase 03 P06 | 6 min | 3 tasks | 13 files |
| Phase 03 P07 | 5 min | 3 tasks | 12 files |
| Phase 03 P08 | 4 min | 3 tasks | 10 files |
| Phase 4 P01 | 10min | 3 tasks | 7 files |
| Phase 04 P02 | 12min | 3 tasks | 14 files |
| Phase 04 P03 | 10min | 3 tasks | 8 files |
| Phase 4 P04 | 20min | 2 tasks | 13 files |
| Phase 04 P05 | 25min | 3 tasks | 12 files |
| Phase 4 P06 | 15min | 2 tasks | 11 files |
| Phase 4 P07 | 25min | 3 tasks | 10 files |
| Phase 04 P08 | 12min | 3 tasks | 10 files |
| Phase 04 P09 | 15min | 3 tasks | 7 files |
| Phase 5 P01 | 20min | 3 tasks | 25 files |
| Phase 5 P02 | 10min | 2 tasks | 7 files |
| Phase 05 P03 | 15min | 2 tasks | 6 files |
| Phase 5 P04 | 15min | 3 tasks | 38 files |
| Phase 5 P05 | 40min | 2 tasks | 15 files |
| Phase 05 P06 | 10min | 2 tasks | 13 files |
| Phase 5 P07 | 12min | 3 tasks | 9 files |
| Phase 05 P08 | 60min | 2 tasks | 22 files |
| Phase 05 P09 | 25min | 3 tasks | 18 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: Phases 1-4 use primitive placeholder shapes; real assets land in Phase 5 so gameplay never waits on Joshua's packs
- [Roadmap]: Reset and a single hole-size source come first (Phase 1) because restart, stages and rivals all depend on them
- [Roadmap]: Physics before size-gated rim behaviour, so both sit in Phase 2 in that order
- [Project]: Stay on the web stack (R3F); park the `phase-2` branch and build the demo client-side on main
- [Phase 02]: Cone lowest point uses exact apex-or-base-rim form; syncPoses writes a body once more as it falls asleep
- [Phase 02]: Rapier engine (@dimforge/rapier3d-compat 0.21.0) installed after automated npm view evidence gate; loaded only by dynamic import in its own chunk
- [Phase 02]: 02-06: rim ring moves by interpolation across substeps and teleports only on jumps over RING_TELEPORT (2); reset reuses every body (no re-creation)
- [Phase 02]: 02-07: view size and hole speed share one exponent (0.7) of radius/1.5; ground margin 32
- [Phase 02]: Stage table 0/24/90/200/380 points and radii 1.5/2.0/2.7/3.8/5.2 live in one STAGES table in @gape/shared
- [Phase 02]: Stage never drops within a round: tier is max(current, stageForScore(score))
- [Phase 02]: Too-big props wobble: upward impulse of mass x 2.0 at the base edge every 0.16 s, alternating sides, never blocks the hole
- [Phase 02]: 02-03: Play stays focusable while Loading... shows; second tap joins the in-flight load
- [Phase 02]: 02-04: carry weight scales with hole speed (0 parked, full from 4 u/s) so a lamp tipping over a parked rim is not pinned
- [Phase 02]: 02-04: seeded layout separates props by circumscribed radius plus 0.1 with 2 units clear at the start point
- [Phase 02]: 02-05: noteStageUp runs after benchmarks each frame so a same-frame goal and stage-up announce the stage-up; rim pulse decays only in Hole useFrame
- [Phase 03]: City zones are half-open rects from one seeded stream; quadrant uses shuffled per 2x2 quadrant
- [Phase 03]: Ground slab half extent = groundHalfExtent(PLAY_BOUNDS) (64.5 for the 118-wide city)
- [Phase 03]: Dark rim outline #11161f in hole shader; world grid and park paths dropped
- [Phase 03]: 03-02: hull drives gating, parts drive colliders and look; circumscribedRadius keeps footprint*SQRT2 for squares so the seeded scatter does not move; scoring depth uses the hull half diagonal
- [Phase 03]: 03-03: placement is rule-driven (zone kind, slot pattern, keep chance, yaw mode) from a client rule table; CityProp splits into ZonedProp and CityProp (adds chunk); empty chunks keep a running first so uid ranges stay contiguous
- [Phase 03]: placedProps is CITY.props itself (readonly CityProp[]); uid equals index
- [Phase 03]: Physics tests isolate each subject (radius 6) after startRound and park the hole at AWAY (origin)
- [Phase 03]: PropDef spawnCount and maxInstances are optional (legacy scatter only); instance capacity comes from the placed list
- [Phase 03]: Tower is the fifth class in CLASS_ORDER (only Abyss swallows it); every lot holds one building or tower via two fill rules first in PROP_RULES; tints come from a second stream (seed + 1) so they never move a prop
- [Phase 03]: 03-06: planner rule table passed every tuning assertion unchanged on seed 1337 (902 props, 5108 points); no chance or density tuned
- [Phase 03]: 03-07: per-frame physics loops skip sleeping rest props clear of the hole (isIdleFar, opening radius + 0.5); Play Again resets only touched bodies
- [Phase 03]: Chunk culling boxes are tight (member hull union plus 0.5 slack, capped at the rect padded by CHUNK_PAD) because the padded rectangle measured 23 visible chunks at Pothole against the bound of 16
- [Phase 03]: Camera pulled back 3x along the iso direction with near 1 and far 300; depth range proven analytically for every stage and phone aspect
- [Phase 4]: HOLE_SWALLOW_BONUS is 10; hole swallows resolve smallest victim first into smallest strictly larger containing hole
- [Phase 4]: MAX_RIVALS 7, MAX_HOLES 8, rival speed clamped 0.1..1.25 of player speed
- [Phase 04]: 04-02: a rest prop goes to the nearest taking hole, exact ties to the lower id; a pit prop answers to its owner only
- [Phase 04]: 04-02: stepPhysics(views) returns points per hole id; ring slots are created once and only enabled or disabled
- [Phase 04]: 04-03: Decision.target is a string hole id or null; chunkSpan takes a Vec2 centre (max-params 3)
- [Phase 4]: 04-04: PLAYER_ID is string '0' and rival ids String(index+1) because HoleCore.id is a string
- [Phase 4]: 04-04: cut-out wins by painting holes smallest-first in one shader loop of MAX_HOLES
- [Phase 04]: 04-05: startRound runs resetGame then startRivals; resetGame stops rivals first so Title and reset paths are rival-free
- [Phase 04]: 04-05: rival tuning is snapshotted at startRivals; a config change shows on the next round only
- [Phase 4]: 04-06: chip layer padding is the plain safe inset; projectChip adds the 96px HUD clearance
- [Phase 4]: 04-07: lone player skips hole-swallow resolution; a frame where the player is eaten buzzes 80ms only; hole fields of the HUD snapshot published via holeFields()
- [Phase 04]: 04-08: rival swallow news held 2.0 s of round time after a 'you' toast (YOU_TOAST_HOLD) and only when the victim was on screen
- [Phase 04]: 04-09: stepRivals is a timing wrapper over runRivals; budget ceilings kept at plan values (measured 2-100x under)
- [Phase 5]: 05-01: modelIndex entry names the mean colour field color; unused vertices compacted after simplify; --only leaves rows without an entry out of the index
- [Phase 5]: 05-02: variantRange = floor(variants) when finite and >=1, else tint count; model index = floor(variant / max(1,tints)) mod models
- [Phase 05]: 05-03: stored DPR tier can only lower the start tier, never raise it; Canvas dpr is a constant number
- [Phase 5]: 05-04: MODEL_ALBEDO_GAIN 1.2 for every model; ten dark-texture rows carry a lumaException; no yaw or anchor changes after the contact-sheet pass
- [Phase 5]: 05-05: boot functions take an optional loader so tests inject a fake instead of mocking the dynamic import; one slot per (archetype, model) with primitive fallback
- [Phase 05]: 05-06: load order nearest-to-spawn then class; pump uploads one model per frame and disturbs DPR governor
- [Phase 5]: 05-07: model reach widens culling per prop (propReach); CHUNK_PAD unchanged at 3.54; stage 5 render budget headroom ~3% (436,158 of 450,000)
- [Phase 05]: 05-08: all six optional archetypes kept (mailbox, bicycle, planter, shrub, picnic, fountain) with low-triangle models; stage 5 render budget now 449,485 of 450,000; per-row saturation option added and pebble desaturated
- [Phase 05]: 05-09: model-fetch ceiling asserted at 30 s on SwiftShader; 15 s phone target reported, not asserted (E2E_MODELS_BUDGET_MS=15000 to enforce on real GPU)
- [Phase 05]: 05-09: ModelWarmup idle callback has a 2 s timeout so shader warm-up runs even when the Title never idles

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 5] Joshua's Godot-era `assets/` folder is not in the repo yet. Phase 5 cannot finish until it lands (Phases 1-4 are unaffected).
- [Phase 1] The reset design must also cover physics bodies (Phase 2) and rival holes (Phase 4), not just today's module singletons (`holeState`, `propsRuntime`, HUD store).
- [Phase 1] Hole size has two sources of truth today (`growth.state.radius` and `holeState.radius`); FND-02 collapses them. `PropDef.class` is also unused and becomes the stage-gating field in Phase 2.
- [Phase 2] Physics engine choice and instanced-mesh-plus-rigid-body strategy on mobile are open; this is the main technical risk.
- [Phase 4] Open design question for discuss-phase: what happens to the player when a larger rival swallows them (round ends, respawn smaller, other)? AI-03 does not say.
- [Docs] README and `docs/plans/phase-0.md` have drifted from the code (see `.planning/codebase/CONCERNS.md`); fix opportunistically, not a phase of its own.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-12-15T09:29:33.389Z
Stopped at: Completed 05-09-PLAN.md
Resume file: None

## Deferred Verification

| Phase | State | Resume |
|-------|-------|--------|
| 02 | verification_deferred_human | /gsd-verify-work 02 (phone checks batched for the end of the autopilot run) |
| 03 | verification_deferred_human | /gsd-verify-work 03 (phone checks batched for the end of the autopilot run) |
| 04 | verification_deferred_human | /gsd-verify-work 04 (phone checks batched for the end of the autopilot run) |
| 05 | verification_deferred_human | /gsd-verify-work 05 (phone checks batched for the end of the autopilot run) |
