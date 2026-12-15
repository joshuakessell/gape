---
phase: 03-dense-city
plan: 02
subsystem: props
tags: [props, multi-part, rectangles, rapier, colliders, vertex-colours, three, hull-rule]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: gating rules (nextPhase, scoreDepth, wobble, class gating), physics world, prop bodies
provides:
  - PropDef halfDepth and up to three PropParts; hull helpers (hullHalfDepth, circumscribedRadius, partsOf, hullEncloses)
  - Part-aware BodyDims and an exact lowestPointY (minimum over collider parts at rotated offsets)
  - createPropColliders (one Rapier collider per collider part) and one collider list per prop
  - geometryFor merges parts into one vertex-coloured geometry (one draw call per archetype)
  - car and tree archetypes in the interim scatter that rest, resist and drop in
affects: [03-04, 03-05, 03-06, Phase 4 spawns, Phase 5 asset mapping]

estimate:
  tokens: 80000
  raw_tokens: 80000
  tasks: 2
  confidence: low
plan_head_before: c6ec620c2dfc93f04494cd19ed26a8fe3b5ea343
plan_head_after: 9613fb6b2013d32b98e43abfecdc8e90ef41d9d7
actuals:
  tokens: 6600
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Hull for gating, parts for colliders and look; hullEncloses tested over every manifest row"
    - "Body origin is the hull centre, so seeded poses and drift checks are unchanged"
    - "Parts baked into one merged geometry with a per-vertex colour attribute, material uses vertexColors"

key-files:
  created:
    - apps/client/src/physics/propColliders.ts
    - packages/shared/src/__tests__/propShape.test.ts
    - apps/client/src/__tests__/physicsShapes.test.ts
    - apps/client/src/__tests__/propGeometry.test.ts
  modified:
    - packages/shared/src/manifest.ts
    - packages/shared/src/swallowRules.ts
    - packages/shared/src/layout.ts
    - packages/shared/src/__tests__/swallowRules.test.ts
    - packages/shared/src/__tests__/layout.test.ts
    - apps/client/src/content/manifest.ts
    - apps/client/src/physics/propBodies.ts
    - apps/client/src/physics/wobble.ts
    - apps/client/src/scene/propGeometry.ts
    - apps/client/src/scene/Props.tsx
    - apps/client/src/__tests__/stageTuning.test.ts
    - apps/client/src/__tests__/manifest.test.ts
    - apps/client/src/__tests__/physicsHole.test.ts
    - apps/client/src/__tests__/physicsRest.test.ts
    - apps/client/src/__tests__/reset.test.ts

key-decisions:
  - "Hull fields keep driving every gating rule; parts only drive colliders, geometry and the exact lowest point"
  - "circumscribedRadius returns footprintRadius * SQRT2 for a square box (not hypot), so every earlier archetype keeps its bit-identical placement radius and the seeded scatter does not move"
  - "Scoring depth uses the hull half diagonal hypot(halfWidth, halfDepth) with halfHeight, so no corner of a rectangle is above ground when it scores"
  - "Wobble lever uses the smaller of half width and half depth (done in Task 1 with the collider change; Task 2 had it listed)"

patterns-established:
  - "Multi-part archetype = hull fields plus a parts list; a test fails if a part sticks out, floats or has a bad size"

requirements-completed: [CITY-02, CITY-03]

coverage:
  - id: D1
    description: "PropDef supports rectangles and up to three parts, with a tested hull rule (hullEncloses) checked over every manifest row"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/propShape.test.ts"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/manifest.test.ts#gives every archetype a hull that encloses its parts"
        status: pass
    human_judgment: false
  - id: D2
    description: "lowestPointY is exact for multi-part props: car rolled on its side at centre 1.0 reads 0.25, tree tipped flat at centre 2 reads 0.6, single-part values unchanged"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/swallowRules.test.ts#lowestPointY for parts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A car (two boxes) and a tree (trunk and cone crown) rest and sleep, resist a too-small hole, and drop in and score at Sinkhole size through the real physics world"
    requirement: CITY-02
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/physicsShapes.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Each archetype is one merged vertex-coloured geometry; car is red body plus dark cabin inside its hull; one circumscribed-radius rule shared by placement and the stage tuning test"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/propGeometry.test.ts"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/stageTuning.test.ts#opens at least 1.4 times wider than every prop the stage allows"
        status: pass
    human_judgment: false
  - id: D5
    description: "Cars read as cars and trees as trees from the iso camera on a phone; a car tips and drops in believably at Sinkhole size"
    requirement: CITY-03
    verification: []
    human_judgment: true
    rationale: "Visual and feel judgement on a real phone cannot be asserted by a test"

duration: 6min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 02: Rectangles and Multi-Part Props Summary

**PropDef now takes a rectangular hull and up to three primitive parts (exact per-part lowest point, one Rapier collider per part, merged vertex-coloured geometry), proven end to end by a red-and-dark car and a trunk-and-crown tree that rest, resist and fall in through the real physics world.**

## Performance

- **Duration:** about 6 min
- **Started:** 2026-12-15T03:41Z
- **Completed:** 2026-12-15T03:47Z
- **Tasks:** 2
- **Files modified:** 19 (4 created, 15 modified)

## Accomplishments

- `PropPart`, optional `halfDepth` and `parts` on `PropDef`; `hullHalfDepth`, `circumscribedRadius`, `partsOf` and `hullEncloses` in `@gape/shared`. `hullEncloses` rejects parts that stick out sideways or above, a prop with no collider part touching the hull bottom (it would float), non-finite or non-positive sizes, no collider at all, and more than three parts.
- `lowestPointY` takes the minimum over collider parts, each at its own rotated offset: car rolled onto its side at centre 1.0 gives 0.25, tree tipped flat at centre 2 gives 0.6, and every earlier single-primitive case is unchanged.
- `createPropColliders` makes one collider per collider part with the class material and rest groups; `propBodies` keeps a collider list per prop and switches the groups of all of them on phase change and reset.
- `geometryFor` builds each part, moves it to its offset, paints a per-vertex colour and merges them; `Props.tsx` uses `vertexColors`, so each archetype is still one draw call.
- Car (box hull 1.5 x 0.75, large, 14 points) and tree (cylinder hull 1.4, height 4, large, 12 points) are appended to the interim scatter, 10 each. Car and tree rest to within 0.01 of the ground and sleep, rock against a too-small hole without being swallowed, and drop in and score at radius 2.7 tier 2.
- `placementRadius` delegates to `circumscribedRadius`; the stage tuning test uses the same function, so the 1.4x opening rule judges the car as a rectangle. No test depends on the old fixed 260 count any more.

## Task Commits

1. **Task 1: a parked car is a real two-part rectangular object (tracer)** - `4893738` (feat)
2. **Task 2: trees, hull rule, one circumscribed-radius rule** - `9613fb6` (feat)

**Plan metadata:** docs commit following this summary.

## Tracer Gate

Task 1 verify (shared swallowRules tests, `pnpm build`, seven client test files, typecheck, lint) passed before the commit on the same tree that was committed; auto/end-of-phase path with an automated-only verify, so no checkpoint was synthesized. Task 2 verify then ran on top of it and passed.

## Decisions Made

See key-decisions. Autopilot: followed the plan's recommended defaults; no checkpoints were reached.

## TDD Notes

- Task 1: the shared cases in `swallowRules.test.ts` were written first and failed (7 of 23 red: missing `circumscribedRadius`, `halfDepth`, `parts`); GREEN after the shared change. The client `physicsShapes.test.ts` was written after the client implementation and passed on first run (the shared RED was the gate for the new maths).
- Task 2: `propShape.test.ts` and the extended `layout.test.ts` failed first (8 red: `hullEncloses` missing, `placementRadius` not rectangular), then passed.
- Each task is one commit (tests and implementation together), as in 03-01; the repo has no git hooks.

## Deviations from Plan

**1. [Rule 1 - Bug] Scoring depth uses the full hull half diagonal**
- **Found during:** Task 1
- **Issue:** The plan said to compute the scoring depth from "the larger of halfWidth and halfDepth with halfHeight". For a rectangle that undershoots the farthest corner (car: 1.755 against 1.9 for the true half diagonal), so a car could score while a corner was still above ground.
- **Fix:** `scoreDepth(hypot(halfWidth, halfDepth), halfHeight)`. For square or round hulls halfDepth equals halfWidth, so only rectangles score slightly deeper; the car still scores inside the 240-frame test.
- **Files modified:** apps/client/src/physics/propBodies.ts
- **Commit:** 4893738

**2. [Rule 3 - Blocking/ordering] Wobble lever change landed in Task 1**
- **Issue:** Plan listed the wobble `halfDepth` change under Task 2, but Task 1 already puts a rectangular car through the wobble, so the lever change was made with the collider change.
- **Files modified:** apps/client/src/physics/wobble.ts
- **Commit:** 4893738

**3. Extra shared test additions inside the planned files:** `layout.test.ts` gained a "placementRadius equals circumscribedRadius, rectangles included" case; `propShape.test.ts` also covers `partsOf`, `hullHalfDepth` and the three-part cap; the physics tests that carried a fixed total of 260 also had tautological `toHaveLength(placedProps.length)` replaced with the manifest spawn total.

**Total deviations:** 2 auto-fixed (1 bug, 1 ordering). **Impact:** none on scope; both are inside the plan's file list.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None - no new network, auth or file-access surface. T-03-04 (lowest point over collider parts, never the hull) and T-03-05 (`hullEncloses` over every manifest row so no NaN or empty collider reaches Rapier) are mitigated as planned.

## Manual-only (real phone)

Not checkable without a device; to confirm in the end-of-project phone pass:

- Cars read as cars (red body, dark cabin) and trees as trees (brown trunk, green crown) from the iso camera.
- A car tips and drops in believably at Sinkhole size and rocks against a smaller hole; a tree does the same.

## CI

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage` (shared 100% statements, 98.8% branches) and `pnpm build` all exit 0. Tests: shared 152 (was 133), client 145 (was 133), 297 total (was 266).

## Next Phase Readiness

Ready for the rest of wave 1 and 03-04: placement can use `circumscribedRadius`, and 03-05 and 03-06 can add archetypes as hull plus parts rows; `hullEncloses` will catch a bad row before it falls through the ground. Props are still the interim scatter until 03-04.

## Self-Check: PASSED

All created files exist; commits `4893738` and `9613fb6` are on the branch; all task acceptance greps pass.

---
*Phase: 03-dense-city*
*Completed: 2026-12-15*
