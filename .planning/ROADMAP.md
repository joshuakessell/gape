# Roadmap: gape

## Overview

gape already has a working core on `main`: a fixed iso camera, a shader-cutout hole steered by keyboard or tap, and a swallow-and-grow loop over six primitive prop types. This roadmap takes that core to a polished, single-player phone demo. It first wraps the core in a complete, restartable round on a phone (title, timed round with chained benchmarks, results, play again). It then makes swallowing physical and gated by size stages, fills the world with a dense city, adds rival holes, and finishes by swapping in Joshua's real 3D assets and hardening phone performance.

**Sequencing logic:**
- Phase 1 comes first because restart, stages and rivals all need two things that don't exist yet: a way to reset game state, and a single source of truth for the hole's size.
- Physics comes before size-gated rim behaviour, so Phase 2 builds rigid-body props first and then layers stage gating (rim catching, resisting) on top.
- Phases 1 to 4 run on primitive placeholder shapes, so gameplay never waits on Joshua's asset packs (not yet in the repo). Real models land in Phase 5, after the manifest, size classes and placement rules they plug into are settled. If the packs arrive early, Phase 5's asset work depends only on Phase 3 and can be pulled forward ahead of Phase 4.
- Rivals come after stages and the city, because they need size stages to grow through and city props to compete for.
- Every phase leaves the game playable on a phone and is checked on a real phone before it closes. Phase 5 is the formal full-round performance gate (MOB-03).

## Already Shipped (outside this roadmap)

Two earlier pieces of work were merged to `main` (PRs #1 and #2) before this roadmap existed. Git history, `docs/plans/phase-0.md` and PROJECT.md call them "Phase 0" (iso camera, shader-cutout hole, tested movement and containment math in `@gape/shared`) and "Phase 1" (manifest-driven instanced props, swallow loop, growth). They are done and are not re-planned here. Phase numbers in this roadmap restart at 1 for the current milestone, the single-player phone demo, and are unrelated to those earlier labels. The unmerged `phase-2` git branch (Colyseus server and netcode) is likewise unrelated to Phase 2 below. It is parked until multiplayer (v2).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Playable Round Loop** - Title, timed round with chained benchmarks, results and play-again on a phone, with reset, one hole-size source and CI (completed 2026-12-14)
- [ ] **Phase 2: Physical Swallowing & Size Stages** - Rigid-body props that tip and fall in, and size stages that decide what the hole can swallow
- [ ] **Phase 3: Dense City** - Roads, sidewalks, parks and buildings with wide prop variety placed where it belongs, running smoothly with physics
- [ ] **Phase 4: Rival Holes** - Rival AI holes that roam, compete for props, grow and can be eaten by bigger holes
- [ ] **Phase 5: Real Assets & Phone Hardening** - Joshua's 3D models replace primitives, a documented asset pipeline, fast first load and a smooth full round on a phone

## Phase Details

### Phase 1: Playable Round Loop
**Goal**: A player can open gape on a phone, tap Play, steer by touch through a timed round whose points benchmarks extend the clock, see a results screen, and play again without reloading the page.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: FND-01, FND-02, FND-03, RND-01, RND-02, RND-03, RND-04, RND-05, UI-01, UI-02, UI-03, UI-04, MOB-01, MOB-02
**Success Criteria** (what must be TRUE):
  1. From a title screen with a clear Play button, tapping Play starts a round showing a live countdown timer, the current points benchmark, benchmark progress, score and stage, all readable on a phone.
  2. The player steers the hole by touch (drag or virtual stick) with immediate response, the game fits the screen in portrait and landscape without content hidden under notches or safe areas, and the hole's drawn size always matches what actually falls in and scores.
  3. Reaching the benchmark extends the timer and shows a higher next benchmark; letting the timer hit zero ends the round and shows a results screen with final score, stage reached and time survived.
  4. The player can pause and resume mid-round with the timer frozen while paused, and Play Again on the results screen starts a clean round (hole size, score, timer, benchmark and all props back to their start state) with no page reload, repeatedly.
  5. Opening a pull request automatically runs lint, typecheck, unit tests and build, and the round rules (timer lengths, benchmark curve, extensions) are covered by unit tests in `@gape/shared`.
**Plans**: 9/9 plans complete
**UI hint**: yes

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — Round loop tracer: round rules in `@gape/shared`, session, one gated game step, Title / HUD / Results
- [x] 01-08-PLAN.md — Lint passes from a clean checkout; CI runs lint, typecheck, tests, coverage and build on every PR

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02-PLAN.md — One hole size source and a full reset so Play Again matches the first round

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-03-PLAN.md — Points benchmarks that add time, a bigger map, and the "City cleared!" ending
- [x] 01-04-PLAN.md — Floating-stick steering model that feeds the same game step as the keyboard

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-05-PLAN.md — Pause and resume: corner button, auto-pause when hidden, guarded Quit to Title
- [x] 01-09-PLAN.md — Touch layer: the floating virtual stick on screen replaces tap-to-move

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01-06-PLAN.md — Real HUD in the bold, playful style, plus phone fit (safe areas, zoom)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01-07-PLAN.md — Title, Results and Pause screens, and a fallback when WebGL is missing

### Phase 2: Physical Swallowing & Size Stages
**Goal**: Props behave like real objects that tip, tumble and fall into the hole, and the hole grows through distinct size stages that decide what it can swallow, so bigger things visibly resist until the hole is ready.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: PHY-01, PHY-02, GRW-01, GRW-02, GRW-03, GRW-04
**Success Criteria** (what must be TRUE):
  1. On a phone, props rest on the ground as rigid bodies and, when clipped or bumped by the hole, tip and tumble believably instead of playing a scripted animation.
  2. A prop that fits and sits over the hole's opening falls in under physics and scores, while a prop larger than the opening catches on the rim instead of dropping in.
  3. The hole advances through distinct size stages as it scores, each prop belongs to a size class, and the hole only swallows classes its current stage allows.
  4. A prop that is too big for the current stage visibly resists (wobbles or blocks) instead of falling in, and the same prop can be swallowed after the hole reaches the right stage.
  5. Reaching a new stage gives clear, noticeable feedback (a visual cue plus the stage change in the HUD).
**Plans**: 7/7 plans executed

Plans:
**Wave 1**
- [x] 02-01-PLAN.md — Physics tracer: Rapier rigid-body props drawn from body poses, fall-in scoring through the opening, lazy engine load, a city that sleeps until touched

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-06-PLAN.md — Rim and reset: wider props catch on the kinematic rim ring, and Play Again puts every body back exactly
- [x] 02-07-PLAN.md — Camera eases out and hole speed grows with the hole's radius

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-02-PLAN.md — Size stages on score thresholds with one radius each, class gating, and too-big props that wobble
- [x] 02-03-PLAN.md — Play waits for the physics engine (Loading...), retry on a failed load, guard against static imports

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 02-04-PLAN.md — Robust physics: carry and clamps for props in the opening, backstops, non-overlapping layout, settle tests, a driven tip-in check, DEV timing readout
- [x] 02-05-PLAN.md — Stage-up feedback: banner and live text, rim pulse and haptic

### Phase 3: Dense City
**Goal**: The play area is a believable, dense city of roads, sidewalks, blocks, parks and buildings, filled with a wide range of props that sit where they belong (built from primitive placeholder shapes until real assets arrive), and it plays smoothly with physics on a phone.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: CITY-01, CITY-02, CITY-03, PHY-03
**Success Criteria** (what must be TRUE):
  1. The player sees a city made of roads, sidewalks, blocks, parks and building lots instead of an open ground plane.
  2. Props appear where they belong: lamps and benches on sidewalks, cars on roads, trees in parks, buildings on lots, with nothing floating, buried or overlapping a building.
  3. The city has wide prop variety across every size class, from litter up to buildings, so every hole stage always has something it can swallow and something bigger to aim for.
  4. With the full city loaded, physics and frame rate stay smooth on a mid-range phone, with distant props asleep or culled.
**Plans**: 8/8 plans executed

Plans:
**Wave 1**
- [x] 03-01-PLAN.md — City ground: seeded zone generator in @gape/shared drawn as one vertex-coloured ground mesh, play area and walls grown to the city, kerbs, lane marks, parking lines and a rim outline with a contrast test
- [x] 03-02-PLAN.md — Rectangular and multi-part props: hull plus parts with an exact lowest point, a collider per part, merged vertex colours; cars and trees

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-03-PLAN.md — Zone placement engine: line, scatter, grid and fill rules per zone kind, non-overlapping seeded placement, half-block chunks with contiguous uids

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-04-PLAN.md — The round plays on the placed city: runtime and renderer on CITY.props, physics test harness isolates subjects, tuning reads placed props

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-05-PLAN.md — Buildings fill the lots: tower class only Abyss swallows, buildings that resist then fall in, seeded body tints

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 03-06-PLAN.md — Every size class everywhere: seven new primitive archetypes, full rule table, every archetype swallowable at its stage, rebalanced supply, Phase 2 scatter retired

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 03-07-PLAN.md — Physics stays cheap: active-set gate on the per-frame loops, full-city headless budget test, counter-based remaining, dirty-only Play Again reset
- [x] 03-08-PLAN.md — Only what is on screen is drawn: chunk frustum culling with compacted instance buffers, camera pull-back with no clipping, rim lip over towers, DEV readout counts

### Phase 4: Rival Holes
**Goal**: Rival AI holes roam the city competing with the player for the same props and growing on their own, a larger hole can swallow a smaller one, and rival count, aggression and speed are tunable and cheap enough for a phone.
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: AI-01, AI-02, AI-03, AI-04
**Success Criteria** (what must be TRUE):
  1. Several rival holes visibly roam the city, head toward props they can swallow, and grow through size stages as they eat.
  2. Rivals compete for the same props as the player: a prop a rival has swallowed is gone for the player, and the reverse.
  3. A hole that fully fits inside a larger hole is swallowed by it, whether the smaller hole is a rival or the player.
  4. Rival count, aggression and speed can be changed from one tuning config, and the next round reflects the new values.
  5. A round with several rivals running holds a smooth frame rate on a mid-range phone.
**Plans**: 9/9 plans executed

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — Shared hole rules: a bigger hole swallows one fully inside it, round(score/2)+10 gain, smallest-first resolution, final place with ties, the 'swallowed' end reason, and one validated rival tuning config
- [x] 04-02-PLAN.md — Multi-hole physics: per-hole points, a pooled ring per hole, prop ownership and one capture pass so a prop one hole eats is gone for every other, per-hole pit control, active set across all holes

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-03-PLAN.md — Rival brains in @gape/shared: seek, wander, flee and chase on a staggered 5 Hz seeded schedule, wall-safe flee goals, quadrant spawn points, chunk span for sensing
- [x] 04-04-PLAN.md — Rivals on screen: hole registry, radius-sorted draw list, 8-slot cut-out shader, one lip per hole in its rim colour, rival palette and names held to the UI-SPEC rules

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-05-PLAN.md — Rivals play the round: tuning read at round start with a DEV URL override, spawns, 5 Hz brains, steering and per-hole scoring in the frame loop, swallowable-only sensing, and a vitest setup that keeps every legacy test rival-free
- [x] 04-06-PLAN.md — Rival name chips that follow each rival on screen, projected once per frame after the camera, written only on change

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-07-PLAN.md — Holes swallow holes in play: a bigger rival ends the round as 'swallowed', the player and rivals eat rivals with gains and pit handover, one event per frame, final place

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04-08-PLAN.md — Swallow toasts and live text with on-screen and no-replace rules, and the Results Place row with ordinals
- [x] 04-09-PLAN.md — Rivals stay cheap: AI timing hook, stepGame budget with the default 3 and a stress 6 rivals, direct physics budget with rival views, AI time on the DEV readout

### Phase 5: Real Assets & Phone Hardening
**Goal**: The city is built from Joshua's real 3D models instead of primitives, new generated assets can be added through a documented pipeline, and a complete round with rivals and physics loads quickly and plays smoothly on a mid-range phone.
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: CITY-04, CITY-05, MOB-03, MOB-04, UI-05
**Success Criteria** (what must be TRUE):
  1. Props in every size class render as real 3D models from Joshua's generated asset packs, converted to web-ready, phone-sized assets, and no primitive placeholder shapes remain in the city.
  2. Following the written pipeline, a newly generated asset can be converted, added to the manifest and seen in the city.
  3. On a throttled mobile connection (for example the DevTools Fast 4G profile) the title screen becomes interactive quickly while compressed city assets load progressively instead of blocking first load.
  4. A full round with real assets, physics and rivals holds a smooth frame rate on a mid-range phone from start to results (target 60 fps, no sustained dips below about 30).
  5. Moving between title, round, pause, results and Play Again shows no frame hitches, even with the full assets and physics loaded.
**Plans**: 5/9 plans executed

Plans:
**Wave 1**
- [x] 05-01-PLAN.md — Asset pipeline tracer: tools/asset-pipeline with exact-pinned gltf-transform, meshoptimizer and sharp; simplify, WebP, quantise and meshopt, normalise, hash-named outputs and a generated index; skip, --only, --force and safe prune; the real traffic cone committed
- [x] 05-02-PLAN.md — Shared fit maths (hull size, contain and height fit, fill ratio) and an optional PropDef.variants so one seeded draw picks both tint and model without moving any prop
- [x] 05-03-PLAN.md — Adaptive DPR governor: pure one-way state machine over tiers 2, 1.5, 1.25, frame driver calling setDpr, start tier remembered under gape.dpr, suppressed while hidden or transitioning

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05-04-PLAN.md — All 17 archetypes mapped to 55 of Joshua's models, converted and committed; validated client index, bake, fit and Lambert material proven on every GLB in node; pipeline check and report commands and the add-a-new-asset README

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05-05-PLAN.md — Real models in the city: model store, lazy loader chunk, boot after physics, one instanced slot per (archetype, model) with the primitive as fallback, variants spread over every model

**Wave 4** *(blocked on Wave 3 completion)*
- [ ] 05-06-PLAN.md — Progressive loading: nearest-to-spawn order, 6 concurrent fetches with one retry, one GPU upload per frame, uploads ignored by the DPR governor, models and tier on the DEV readout
- [ ] 05-07-PLAN.md — No hitches, bounded cost: idle warm-up of the model shader, no dispose or reload across Play Again, culling widened by model reach, visible-triangle and draw-call budget at every stage

**Wave 5** *(blocked on Wave 4 completion)*
- [ ] 05-08-PLAN.md — Optional new archetypes (mailbox, bicycle, planter, shrub, picnic, fountain) through the README path, each kept only if the full suite stays green

**Wave 6** *(blocked on Wave 5 completion)*
- [ ] 05-09-PLAN.md — Measured on a throttled phone profile: pinned Playwright, gzip server, Fast 4G title-interactive and progressive-load spec, transition hitch smoke with E2E-only hooks, immutable caching for hashed files
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 (decimal insertions such as 2.1 run between their surrounding integers)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Playable Round Loop | 9/9 | Complete    | 2026-12-14 |
| 2. Physical Swallowing & Size Stages | 7/7 | In Progress | - |
| 3. Dense City | 8/8 | In Progress | - |
| 4. Rival Holes | 9/9 | In Progress | - |
| 5. Real Assets & Phone Hardening | 5/9 | In Progress | - |
