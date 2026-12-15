---
phase: 02-physical-swallowing-size-stages
verified: 2026-12-15T02:30:00Z
status: human_needed
score: 5/5 roadmap success criteria verified in code and tests (device feel pending)
covered_files:
  - ".planning/phases/02-physical-swallowing-size-stages/02-01-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-01-SUMMARY.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-02-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-02-SUMMARY.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-03-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-03-SUMMARY.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-04-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-04-SUMMARY.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-05-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-05-SUMMARY.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-06-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-06-SUMMARY.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-07-PLAN.md"
  - ".planning/phases/02-physical-swallowing-size-stages/02-07-SUMMARY.md"
  - "apps/client/src/game/gameLoop.ts"
  - "apps/client/src/game/physicsBoot.ts"
  - "apps/client/src/game/session.ts"
  - "apps/client/src/game/stageFx.ts"
  - "apps/client/src/physics/holeBody.ts"
  - "apps/client/src/physics/pitControl.ts"
  - "apps/client/src/physics/propBodies.ts"
  - "apps/client/src/physics/rapierLoader.ts"
  - "apps/client/src/physics/wobble.ts"
  - "apps/client/src/physics/world.ts"
  - "apps/client/src/scene/Hole.tsx"
  - "apps/client/src/scene/Props.tsx"
  - "apps/client/src/scene/holeShader.ts"
  - "apps/client/src/ui/Hud.tsx"
  - "apps/client/src/ui/Title.tsx"
  - "packages/shared/src/growth.ts"
  - "packages/shared/src/layout.ts"
  - "packages/shared/src/physicsConfig.ts"
  - "packages/shared/src/stages.ts"
  - "packages/shared/src/swallowRules.ts"
covered_digest: "v4:sha256:662f27d5238092a37a0cebbe5d763fb7458d3796e4184580ec7b4a3634c215cc"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "On a phone, bump and clip props with the hole (crates, lamps, cones) and watch them rest, tip and tumble"
    expected: "Props rock and tumble believably under physics, no scripted sink or topple animation, no popping out of the ground"
    why_human: "Believability of motion is a feel judgement; tests only check tilt angles, settle and sleep"
  - test: "On a phone, steer the hole under a too-big prop (for example a crate at Pothole), then grow to the next stage and steer under it again"
    expected: "The prop visibly wobbles and rides on the rim without dropping in, then drops in and scores once the stage allows its class"
    why_human: "Whether the wobble reads as resisting is visual; tests check tilt above 1 degree and no ground loss"
  - test: "On a phone in portrait, reach each stage threshold (24, 90, 200, 380 points)"
    expected: "The Stage up! banner, stage chip pop, rim pulse, camera ease-out and (on Android) a short vibration are clearly noticeable without hiding the hole or interrupting steering"
    why_human: "Noticeability, layout over the HUD, safe areas and haptics need a real device"
  - test: "On a mid-range phone, play a full 60 s round with the DEV build's PhysicsReadout visible"
    expected: "No visible stutter; mean step time is a small part of the 16.7 ms frame; fps is steady at Abyss with a large opening"
    why_human: "Device frame rate and thermal behaviour cannot be measured in Node"
  - test: "On a phone on mobile data, cold-load the page and tap Play at once"
    expected: "The button reads Loading... for a short wait (engine chunk is about 1.67 MB gzip), then the round starts without a second tap"
    why_human: "Real network timing"
---

# Phase 2: Physical Swallowing & Size Stages Verification Report

**Phase Goal:** Props behave like real objects that tip, tumble and fall into the hole, and the hole grows through distinct size stages that decide what it can swallow, so bigger things visibly resist until the hole is ready.
**Verified:** 2026-12-15
**Status:** human_needed (all automatable checks pass; only on-device feel items remain)
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria, then plan must-haves)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Props rest as rigid bodies and tip/tumble when clipped, not a scripted animation | VERIFIED in code; feel on phone is a human item | `propBodies.ts` creates one dynamic Rapier body per placed prop (cuboid/cylinder/cone, per-class material, damping). The old scripted `swallow.ts`, `swallowStep.ts`, `swallowSystem.ts`, `propTransforms.ts` are deleted; no `topple`/`sink` code remains in `apps/` or `packages/*/src`. `Props.tsx` renders from `poses` written by `syncPoses` (`world.ts` `stepFrame`). `physicsRest.test.ts`: crate given one edge impulse tilts then sleeps; cone tips past 60 degrees; lamp tips over the rim with no injected impulse via `stepGame`'s own input path; whole map stays asleep and in place when untouched. |
| 2 | A fitting prop over the opening falls in under physics and scores; a larger prop catches on the rim | VERIFIED | `nextPhase` (swallowRules.ts) flips an allowed prop to `pit` (ground collision off) when its centre is inside the opening; `scoreFallen` scores and disables below `scoreDepth`. Kinematic 32-segment ring (`holeBody.ts`) follows the hole each substep in `world.ts`. `physicsHole.test.ts`: pebble falls and scores exactly once; "a crate wider than the opening sits on the rim, then drops in once the hole grows"; carry test keeps a falling pebble inside a moving opening. |
| 3 | Distinct stages on score; each prop has a class; hole swallows only allowed classes | VERIFIED | `stages.ts`: 5 stages (thresholds 0/24/90/200/380, radii 1.5/2.0/2.7/3.8/5.2), `CLASS_ORDER`, `stageAllows`, `stageForScore`. `growth.ts` `applyEaten` raises `tier` monotonically (never down). `propBodies.ts` passes `stageAllows(view.tier, def.class)` as `classAllowed`. `gameLoop.ts` eases `growth.radius` toward `stageRadius(tier)` before `stepPhysics`; scored points go through `applyEaten`. `stageTuning.test.ts` checks the table against the real manifest (reachability, opening at least 1.4x allowed circumradius). |
| 4 | Too-big prop visibly resists, and the same prop is swallowed after the right stage | VERIFIED in code; visual read is a human item | `resists()` + `stepWobble`/`kick` (wobble.ts): alternating base-edge impulses every `WOBBLE_PERIOD`, prop stays in `rest`. `physicsGating.test.ts`: crate stays on ground under Pothole for 180 frames, falls in and scores at Sinkhole; too-big crate rocks without cost to score, time or stage. |
| 5 | New stage gives a visual cue plus the stage change in the HUD | VERIFIED in code; noticeability is a human item | `session.ts` `noteStageUp` (once per increase, called from `gameLoop.ts`) bumps `stageSeq`, triggers `stageFx` pulse and one 40 ms `buzz`. `Hud.tsx` shows `StageBanner` keyed on `stageSeq` and the stage chip via `stageName(hud.tier)`; `Hole.tsx` decays the pulse and scales the lip (skipped under reduced motion); `Ground.tsx`/`holeShader.ts` write `uPulse` into the rim. `stageUp.test.ts` (8 tests) covers once-per-increase, reset on Play Again, pulse decay, haptic count. |

**Plan-level must-haves spot-checked against code (all hold):** lazy engine load (only `rapierLoader.ts` imports the engine as a value; guard test `physicsLoader.test.ts`; build output: entry chunk 1,107 kB, separate `rapier-*.js` 4,335 kB); Play waits with `Loading...`/retry (`physicsBoot.ts`, `Title.tsx`, `physicsBoot*.test.ts`); Play Again resets bodies without re-creating them (`resetPhysics`, `resetPropBodies`, `reset.test.ts` three identical cycles plus WR-06 body check); pit carry and clamps and backstops (`pitControl.ts`, `physicsCarry.test.ts`, `physicsHole.test.ts` lost-prop cases); non-overlapping layout with clear spawn (`layout.ts`); bodies asleep after boot (`settleSleep`); camera and hole speed grow with radius (`cameraConfig.ts`, `speedForRadius`, `cameraConfig.test.ts`, 19 tests). Prohibitions in plans 02-02 and 02-05 (stage never decreases, resisting never costs score/time/stage, no strobe, no blocking input, at most one 40 ms vibration) are backed by tests (`applyEaten` uses `Math.max(tier, ...)`; gating and stageUp tests); the reduced-motion prohibition (judgment tier) is implemented (`REDUCED_MOTION` in `Hole.tsx`, `prefers-reduced-motion` block in `styles.css`) and recorded as resolved in the plan.

**Score:** 5/5 roadmap criteria verified in code and automated tests; 0 behavior-unverified; device-feel confirmation of criteria 1, 4 and 5 listed under human verification.

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `packages/shared/src/stages.ts`, `growth.ts`, `swallowRules.ts`, `physicsConfig.ts`, `layout.ts` | VERIFIED | Exist, substantive (59/22/125/106/77 lines), re-exported and imported by client physics |
| `apps/client/src/physics/{world,propBodies,holeBody,wobble,pitControl,rapierLoader,worldStatic,physicsTiming,debug}.ts` | VERIFIED | Wired: `gameLoop.stepGame` -> `stepPhysics` -> `updatePhases`/`controlPit`/`world.step`/`syncPoses`/`scoreFallen`/`retireLost` |
| `apps/client/src/game/{physicsBoot,stageFx,haptics,propsRuntime,session}.ts` | VERIFIED | Wired to Title, Hud, Hole, Ground and gameLoop |
| `apps/client/src/ui/{Hud,Title,PhysicsReadout}.tsx` | VERIFIED | Banner, chip, Loading... and retry present |
| Test files named in plans | VERIFIED | 21 client files and 12 shared files exist and pass |

### Key Link Verification

| From | To | Status |
|------|----|--------|
| `gameLoop.ts` -> `stepPhysics` -> `applyEaten` | WIRED (points flow into growth, benchmarks, HUD) |
| `propBodies.ts` -> `stageAllows`, `nextPhase`, `stepWobble` | WIRED |
| `gameLoop.ts` -> `easeRadius` / `stageRadius` | WIRED |
| `world.ts` -> `moveHoleBody`, `controlPit`, `retireLost`, `resetPropBodies` | WIRED |
| `session.ts` -> `resetPhysics` (Play Again) | WIRED (reset.test.ts) |
| `gameLoop.ts` -> `noteStageUp` -> Hud `stageSeq` / `stageFx` / `Ground` `uPulse` | WIRED |
| `Title.tsx` -> `playWhenReady` -> `notePhysics` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `Props.tsx` instances | `poses` buffer | Rapier body translation/rotation via `syncPoses` (seeded from layout before engine load) | Yes | FLOWING |
| HUD score/stage | `holeState.growth` | points returned by `scoreFallen`/`retireLost` through `applyEaten` | Yes | FLOWING |
| Rim pulse / banner | `stageFx.pulse`, `stageSeq` | `noteStageUp` on a real tier increase | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint | `pnpm lint` | exit 0 | PASS |
| Typecheck | `pnpm typecheck` | 4/4 tasks ok | PASS |
| Client tests (re-run, uncached) | `vitest run` in apps/client | 21 files, 108 tests | PASS |
| Shared tests (re-run, uncached) | `vitest run` in packages/shared | 12 files, 111 tests | PASS (219 total, matches claim) |
| Build | `pnpm build` | success; entry 1.1 MB, engine chunk 4.3 MB split | PASS |
| Probes | none declared | n/a | SKIPPED |

Coverage (`test:coverage`) was not re-run; the orchestrator reports it passed after c8ae06b.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
|-------------|-------------|--------|----------|
| PHY-01 | 02-01, 02-03, 02-04, 02-06 | SATISFIED | Rigid bodies, rest/tip/settle tests, scripted topple removed |
| PHY-02 | 02-01, 02-04, 02-06 | SATISFIED | Fall-in scoring, kinematic rim, rim-catch and grow-then-drop test |
| GRW-01 | 02-02 | SATISFIED | `STAGES`, `stageForScore`, monotonic tier |
| GRW-02 | 02-02 | SATISFIED | `CLASS_ORDER`, `stageAllows`, gating wired in `propBodies.ts` |
| GRW-03 | 02-05 | SATISFIED | Banner, chip, rim pulse, haptic, live region |
| GRW-04 | 02-02 | SATISFIED | `resists` + wobble, gating test |

All six IDs appear in plan frontmatter and are marked Complete in REQUIREMENTS.md. No orphaned requirements: PHY-03 is mapped to Phase 3 (Pending) and is out of scope here. 02-07 declares camera/speed work supporting these IDs; its frontmatter requirements are covered by the list above.

### Anti-Patterns Found

None blocking. `grep` for TBD/FIXME/XXX/TODO/HACK in `apps/client/src` and `packages/shared/src` returns nothing. Stale `packages/shared/dist/swallow*.d.ts` are untracked build leftovers, not source.

Post-execution review (02-REVIEW.md): WR-01..WR-06 and IN-05 fixed; IN-01 and IN-02 partly fixed; IN-03 and IN-04 not fixed. These are info-level maintenance items (see the review), not goal blockers. 02-SECURITY.md: `threats_open: 0`. 02-VALIDATION.md is `validated` but `nyquist_compliant: false` (advisory; not a goal gap).

### Human Verification Required

See the `human_verification` frontmatter: five phone-only checks (tip/tumble feel, visible resistance, stage-up noticeability including haptics and layout, 60 s frame rate with the DEV readout, cold-load Loading... timing). The ground margin fix (WR-03) is computed, not device-tested.

### Gaps Summary

No gaps. Every roadmap success criterion and plan must-have has implementation, wiring and a passing automated test. The remaining uncertainty is limited to feel, fps and haptics on a real phone, which this autopilot run cannot confirm, hence `human_needed`.

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_
