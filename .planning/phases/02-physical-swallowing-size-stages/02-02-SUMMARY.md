---
phase: 02-physical-swallowing-size-stages
plan: 02
subsystem: physics
tags: [stages, growth, gating, wobble, rapier]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: rigid-body props and phase update (02-01), rim ring and reset (02-06), speed and camera curves (02-07)
provides:
  - STAGES table in @gape/shared (thresholds 0/24/90/200/380, radii 1.5/2.0/2.7/3.8/5.2) with class gating and radius easing
  - Score-threshold growth (tier never drops), radius eased in the game loop
  - Class gating in the physics phase update (a prop the stage does not allow stays on the ground)
  - Wobble kicks for a too-big prop while the hole is under it
affects: [02-03 engine boot, 02-04 settle and separation (uses kickProp), 02-05 stage-up feedback, Phase 3 content classes]

actuals:
  tokens: 4600
  tasks: 2
  commits: 2

plan_head_before: 765aa4b46769f452d64ac33629d0031088381fac
plan_head_after: a02a310f1fc3a22888c1883f10e18c11cfefa4d1
commits: 2

tech-stack:
  added: []
  patterns:
    - "One STAGES table is the only source for threshold, radius and class reach; growth, the loop and the physics all read it"
    - "growth.radius stays the single hole size: the loop eases it toward stageRadius(tier) before stepPhysics, so ring, shader and rim follow"
    - "Wobble is pure rules (resists, wobbleSide, wobbleLever in shared) plus a thin impulse module in the client"

key-files:
  created:
    - packages/shared/src/stages.ts
    - packages/shared/src/__tests__/stages.test.ts
    - apps/client/src/physics/wobble.ts
    - apps/client/src/__tests__/stageTuning.test.ts
    - apps/client/src/__tests__/physicsGating.test.ts
  modified:
    - packages/shared/src/growth.ts
    - packages/shared/src/tiers.ts
    - packages/shared/src/index.ts
    - packages/shared/src/physicsConfig.ts
    - packages/shared/src/swallowRules.ts
    - packages/shared/src/__tests__/growth.test.ts
    - packages/shared/src/__tests__/swallowRules.test.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/physics/propBodies.ts
    - apps/client/src/physics/world.ts

key-decisions:
  - "Stage table taken from the RESEARCH recommendation: thresholds 0/24/90/200/380, radii 1.5/2.0/2.7/3.8/5.2 (all in STAGES, expected to move after the phone playtest)"
  - "Stage never goes down within a round: tier is the larger of the current tier and stageForScore(score)"
  - "Wobble is an upward impulse of mass times 2.0 u/s at the base edge every 0.16 s, alternating sides; it never blocks the hole and never changes collision groups"
  - "The one-time 'Too big, grow first!' hint is not added; the phone pass decides"

requirements-completed: [GRW-01, GRW-02, GRW-04]

coverage:
  - id: D1
    description: "Five stages advance on score thresholds 0/24/90/200/380, one radius each; item-count growth removed"
    requirement: GRW-01
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/stages.test.ts#stageForScore"
        status: pass
      - kind: unit
        ref: "packages/shared/src/__tests__/growth.test.ts#advances the tier on the score threshold, not on item count"
        status: pass
    human_judgment: false
  - id: D2
    description: "Radius eases to the new stage: above 1.95 after 30 frames, exactly 2.0 after 60 (Pothole to Manhole)"
    requirement: GRW-01
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/stageTuning.test.ts#glides to the new stage radius"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stage table holds against the real manifest: capacity margin, reachable Abyss threshold, every class reachable, opening at least 1.4x allowed props"
    requirement: GRW-01
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/stageTuning.test.ts#stage table against the real manifest"
        status: pass
    human_judgment: false
  - id: D4
    description: "Class gating: a crate never leaves the ground under a Pothole in 180 frames and falls in and scores 12 within 240 frames under a Sinkhole"
    requirement: GRW-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsGating.test.ts#keeps a crate on the ground under a Pothole, then drops it into a Sinkhole"
        status: pass
    human_judgment: false
  - id: D5
    description: "A too-big crate wobbles (tilt over 1 degree, phase rest, lowest point at or above -0.05) with no cost to score, time or stage"
    requirement: GRW-04
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsGating.test.ts#rocks a too-big crate under the hole without a cost to score, time or stage"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone a too-big prop visibly reads as resisting (wobbling, not falling)"
    requirement: GRW-04
    verification: []
    human_judgment: true
    rationale: "Whether the rocking reads as 'too big' to a player is a feel judgment only a real phone can settle"

duration: 6min
completed: 2026-12-15
status: complete
---

# Phase 02 Plan 02: Score-threshold stages, class gating and wobble Summary

**Five score-threshold stages (0/24/90/200/380 points, radii 1.5 to 5.2) gate which size classes the hole can swallow, the radius eases to each new stage in about 0.6 s, and a too-big prop under the hole rocks at its base edge instead of falling.**

## Performance

- **Duration:** about 6 min
- **Tasks:** 2 of 2
- **Files changed:** 15 (5 new)

## Accomplishments

- `stages.ts`: `STAGES`, `CLASS_ORDER`, `classRank` (Infinity for unknown names, so only Abyss takes them), `stageForScore`, `stageAllows`, `stageRadius` (clamped), `EASE_RATE = 9`, `easeRadius` (exponential, snaps within 0.002).
- `growth.ts` is now `{ radius, score, tier }`; `applyEaten` adds points and sets tier to the larger of the current tier and `stageForScore(score)`. Item counts, `itemsToGrowAt` and the 1.6 radius multiplier are gone.
- `gameLoop.ts`: `easeHoleRadius` eases `growth.radius` toward `stageRadius(growth.tier)` after moving the hole and before `stepPhysics`, so the ring resize follows the eased value.
- `propBodies.ts`: phase update builds one `PhaseInput` per prop with `classAllowed = stageAllows(view.tier, def.class)`, passes it to `nextPhase` and `resists`, and steps or clears the wobble clock.
- Wobble: `resists`, `wobbleSide`, `wobbleLever` in shared; `wobble.ts` applies `mass * 2.0` upward at the base edge via `applyImpulseAtPoint`; `world.ts` exports `kickProp` and calls `resetWobble` in `resetPhysics`.

## Task Commits

1. Task 1 (tracer): `4129229` feat(02-02): five score-threshold stages gate what the hole can swallow
2. Task 2: `a02a310` feat(02-02): too-big props rock at their base edge while the hole sits under them

Tracer gate: `<verify>` is automated-only; the crate gating case passed end to end before Task 2 started (auto mode: tracer verified, expanded).

## Verification

- `pnpm lint` (0 problems), `pnpm typecheck`, `pnpm test` (shared 102, client 57, total 159; baseline was 136), `pnpm test:coverage` (shared 100% on every file), `pnpm build` all pass. Entry chunk 1,102,500 B (limit 1.6 MB).
- Mutation checks: with `classAllowed` forced true the crate gating case fails; with `stepWobble` disabled the wobble case fails ("expected 0 to be greater than 1"). Both restored.
- Acceptance greps all pass (stages exports, `stages.js` in index, no item-count identifiers in `growth.ts`, "score thresholds" in `tiers.ts`, `easeRadius(` in the loop, `stageAllows(` and `stepWobble(` in `propBodies.ts`, `kickProp` in `world.ts`).
- Table numbers against the real manifest: capacity per stage 220/560/800/1050 points (margins far above 2x the gaps 24/66/110/180), last threshold 380 is at most `benchmarkAt(10)` = 414 and at most 1050; openings at least 1.4x the largest allowed circumscribed radius (kiosk 2.55 x 1.4 = 3.56 under Crater 3.8).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Lint] Wobble step folded into one per-prop function**
- **Found during:** Task 2
- **Issue:** a four-parameter helper tripped `max-params` (limit 3).
- **Fix:** `updatePhases` loops over a three-parameter `stepProp(pb, uid, view)` that does phase, move and wobble for one prop.
- **Files modified:** apps/client/src/physics/propBodies.ts
- **Commit:** a02a310

**2. [Minor] `wobbleT` is exported from `wobble.ts`**
- The plan listed `stepWobble`, `kick`, `resetWobble`; the phase update also needs to zero a prop's clock when it stops resisting, so the module's clock array is exported alongside them.

**Total deviations:** 2 (1 lint-driven restructure, 1 extra export). **Impact:** none on behaviour.

### Auth gates

None.

## Autopilot decisions

No checkpoints in this plan. The assumptions listed in the plan (stage table values, stage never lowered, wobble definition, no hint text) were taken as written.

## Known Stubs

None.

## Threat Flags

None beyond the plan's threat model. T-02-05 mitigated (stageTuning.test.ts asserts increasing thresholds and radii, the 2x capacity margin, the Abyss threshold, class reachability and the 1.4x fit). T-02-06 mitigated (bounded impulse, once per 0.16 s only while resisting; the wobble test asserts rest phase and lowest point at or above -0.05).

## Manual-only (real phone)

- A crate or kiosk under a small hole reads clearly as "too big" (wobbling, not falling); if the rocking is too subtle, add the one-time "Too big, grow first!" hint in a follow-up.
- The radius growth at a stage-up (about 0.6 s ease) looks smooth, and the rim ring and cutout stay in step.
- Stage-ups at 24, 90, 200 and 380 points feel evenly spaced against the +20 s goal pops.
- A tall, thin prop (lamp) under a Pothole rocks visibly and does not jitter.

## Self-Check: PASSED

stages.ts, wobble.ts, stageTuning.test.ts, physicsGating.test.ts and stages.test.ts exist; commits 4129229 and a02a310 are on the branch.
