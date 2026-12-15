---
phase: 03-dense-city
plan: 05
subsystem: city-content
tags: [city, buildings, towers, size-class, tints, instancing, physics-tests]

requires:
  - phase: 03-dense-city
    provides: placement from CITY.props, isolate and isolated test helpers, stage tuning read from placed counts (03-04)
provides:
  - tower, a new top size class after huge: only Abyss swallows it (CLASS_ORDER, CLASS_MATERIAL.tower)
  - building (huge class, 28 points) and tower (60 points) archetypes; every one of the 32 lots holds exactly one (14 buildings, 18 towers)
  - PropDef.tints and CityProp.variant; variants from a second seeded stream (seed + 1) that never moves a prop
  - Per-instance body tints on buildings, towers and cars written with setColorAt before the first frame, still one draw call per archetype
affects: [03-06, 03-07, 03-08, Phase 4]

estimate:
  tokens: 75000
  raw_tokens: 75000
  tasks: 2
  confidence: low
plan_head_before: 7da16eea49fb33a1dca531150d9a87aef5875363
plan_head_after: 73d0cb7b4bc4064d521d0a5ab1f7037b2433a197
actuals:
  tokens: 3300
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A size class is one entry in PropClass, CLASS_ORDER and CLASS_MATERIAL; stage gating, the 1.4x opening rule and the physics world pick it up with no other change"
    - "Per-prop variety is an instance colour from tints[variant]: white body parts show the tint exactly, grey or dark parts show a darker shade"
    - "Variant draws come from mulberry32(seed + 1), one per prop in uid order whether or not the archetype has tints, so adding or removing tints leaves every position unchanged"

key-files:
  created:
    - packages/shared/src/city/variants.ts
    - apps/client/src/scene/propTint.ts
    - apps/client/src/__tests__/cityBuildings.test.ts
    - apps/client/src/__tests__/propTint.test.ts
  modified:
    - packages/shared/src/manifest.ts
    - packages/shared/src/stages.ts
    - packages/shared/src/physicsConfig.ts
    - packages/shared/src/index.ts
    - packages/shared/src/city/types.ts
    - packages/shared/src/city/chunks.ts
    - packages/shared/src/city/generate.ts
    - packages/shared/src/__tests__/stages.test.ts
    - packages/shared/src/__tests__/physicsConfig.test.ts
    - packages/shared/src/__tests__/cityPlacement.test.ts
    - apps/client/src/content/manifest.ts
    - apps/client/src/content/city.ts
    - apps/client/src/scene/Props.tsx
    - apps/client/src/__tests__/cityContent.test.ts
    - apps/client/src/__tests__/propGeometry.test.ts
    - apps/client/src/__tests__/reset.test.ts

key-decisions:
  - "Tower is the fifth entry of CLASS_ORDER, so stageAllows(3, 'tower') is false and stageAllows(4, 'tower') is true; thresholds and radii are unchanged (orchestrator answer)"
  - "Lot rules run first in PROP_RULES (tower chance 0.35, then building chance 1, both fill with axis yaw); a lot that got a tower rejects the building through the same-zone overlap check, so no lot is empty and none holds two"
  - "Variants live in a separate step (city/variants.ts) after chunk assignment; assignChunks now returns ChunkedProp (no variant) and generateCity returns CityProp (with variant)"
  - "Car body part is white (#ffffff) so the instance tint shows exactly; the cabin stays dark and reads as a darker shade"
  - "Instance colours are written in a layout effect before the first frame and the material is flagged for recompilation once"

patterns-established:
  - "Tests that hold a building or tower under a hole park the hole on it with the radius and tier of the stage being tested, then read points, tilt and pose shift over 300 frames"

requirements-completed: [CITY-03, CITY-02]

coverage:
  - id: D1
    description: "tower is the top class: CLASS_ORDER ends with tower, only the last stage allows it, and CLASS_MATERIAL.tower is at least as dense as huge"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/stages.test.ts#opens one more class per stage"
        status: pass
      - kind: unit
        ref: "packages/shared/src/__tests__/stages.test.ts#follows CLASS_ORDER and is infinite for unknown names"
        status: pass
      - kind: unit
        ref: "packages/shared/src/__tests__/physicsConfig.test.ts#makes a tower at least as heavy as a huge prop"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every lot holds exactly one building or tower, centred on the lot and axis-aligned, and nothing else stands on a lot; both kinds occur"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#puts exactly one building or tower on every lot, centred and turned to the block"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#places nothing but buildings and towers on lots, and both kinds occur"
        status: pass
    human_judgment: false
  - id: D3
    description: "Through the real physics world a tower stays and rocks under a Crater hole and drops in for 60 points at Abyss; a building stays under a Sinkhole hole and drops in for 28 points at Crater"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cityBuildings.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Stage tuning (2x gap, 1.4x opening rule including the tower at 3.54 against 3.71), whole-map-asleep and supply tests still pass with the new rows"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/stageTuning.test.ts, physicsRest.test.ts, manifest.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Every prop has an integer variant within its tint count (0 without tints); two runs are deep-equal; removing tints moves nothing"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/cityPlacement.test.ts#prop variants"
        status: pass
    human_judgment: false
  - id: D6
    description: "tintFor returns the tint at the variant (wrapped) and null without tints; the city's buildings show at least two variants; tinted archetypes keep a white first part"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/propTint.test.ts"
        status: pass
    human_judgment: false
  - id: D7
    description: "On a phone the hole stays visible next to towers and the towers and cars read as a skyline of varied colours with darker roofs and cabins"
    requirement: CITY-02
    verification: []
    human_judgment: true
    rationale: "Instance colours reach the screen only through the WebGL shader variant; node tests cannot see it, and legibility next to towers is a visual judgment on a real phone"

duration: 11min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 05: Buildings, Towers and Tints Summary

**Every one of the 32 lots now holds one small building or one tower, a new top size class that only the Abyss swallows, proven through the real physics world; buildings, towers and cars carry per-prop body tints chosen from a second seeded stream that never moves a prop.**

## Performance

- **Duration:** about 11 min
- **Started:** 2026-12-15T04:00Z (approx.)
- **Completed:** 2026-12-15T04:11Z (approx.)
- **Tasks:** 2
- **Files modified:** 20 (4 created)

## Accomplishments

- `tower` is the last entry of `PropClass`, `CLASS_ORDER` and `CLASS_MATERIAL` (density 1.8, friction 0.8, restitution 0.02). Abyss already allowed every class, so no stage threshold or radius changed.
- `building` (hull 3.6 x 3.6 x 5, huge class, 28 points) and `tower` (5 x 5 x 11, tower class, 60 points) archetypes each have a white body and a grey visual-only roof band. The two lot fill rules sit first in `PROP_RULES`: the seeded city has 14 buildings and 18 towers on its 32 lots (city total 570 props, was 524).
- `cityBuildings.test.ts` drives the real world: the most isolated tower is held under a Crater-size hole (radius 3.8, tier 3) for 300 frames and neither falls nor scores but moves; at radius 5.2 and tier 4 it is gone with exactly 60 points. The most isolated building survives radius 2.7 tier 2 and drops in at radius 3.8 tier 3 for 28 points.
- `PropDef.tints` and `CityProp.variant` with `assignVariants` in the new `city/variants.ts`: one draw from `mulberry32(seed + 1)` per prop in uid order. The shared test generates the same city with and without tints and compares uid, defId, position, yaw, zone and chunk: identical.
- `Props.tsx` writes `setColorAt` for each tinted archetype in a layout effect, in the same list order as the matrices, and flags the material for recompilation once. Untinted archetypes get no instance colour. The car body is now white so the tint shows exactly.

## Task Commits

1. **Task 1: towers and buildings fill the lots and fall only when the hole is ready (tracer)** - `67694f2` (feat)
2. **Task 2: seeded body tints for buildings, towers and cars** - `73d0cb7` (feat)

**Plan metadata:** docs commit following this summary.

## Tracer Gate

Task 1 verify (shared stages and physicsConfig tests, `pnpm build`, the five client test files, `pnpm typecheck`, `pnpm lint`) passed end to end on the committed tree. Auto path with an automated-only verify and no `gate="blocking-human"`: "Tracer verified end-to-end - expanding"; no checkpoint was synthesized.

## Decisions Made

See key-decisions. Autopilot: no checkpoints were reached; every plan default was followed.

## TDD Notes

The repo has no separate RED commits (as in 03-01 to 03-04), so each task is one commit with the tests. RED was still observed where it could be: the shared stages and physicsConfig expectations failed on the planned assertions before the class existed (3 failures), and the new "integer variant inside its tint count" case failed before `assignVariants` existed. The client physics cases passed on the first run; they exercise rules that already held once the rows existed, so no expected value was loosened.

## Deviations from Plan

**1. [Rule 1 - Test assertion that cannot hold] car colour test**
- **Found during:** Task 2
- **Issue:** `propGeometry.test.ts` asserted the car body vertex colour is red (x greater than y). The plan makes the car body white so the instance tint shows exactly, so that assertion is obsolete by design.
- **Fix:** it now asserts the body vertices are exactly white and the cabin stays dark.
- **Files modified:** apps/client/src/__tests__/propGeometry.test.ts
- **Commit:** 73d0cb7

**2. [Rule 3 - Blocking flake] reset double-tap test timed out under shared CPU load**
- **Found during:** Task 2 full `pnpm test` (turbo runs the shared and client suites at the same time)
- **Issue:** `reset.test.ts` "double taps on Play Again and Back to Title reset once" steps two full 60 s rounds. It takes 3.6 s alone and exceeded the 5 s default in one of four concurrent runs (passed on rerun). Not a logic failure.
- **Fix:** a 20 s timeout on that one case, with a comment saying why. Three full forced `pnpm test` runs afterwards were green.
- **Files modified:** apps/client/src/__tests__/reset.test.ts
- **Commit:** 73d0cb7

**3. [Rule 3 - Structure] `city/variants.ts` and a `ChunkedProp` type**
- **Issue:** the plan names generate.ts and types.ts only. `CityProp` now requires `variant`, but `assignChunks` returns props before variants exist, and a placeholder 0 would be a lie.
- **Fix:** `assignChunks` returns the new `ChunkedProp` (zoned prop plus chunk); `assignVariants` in the new `variants.ts` produces `CityProp`. `variants.ts` is exported from the shared index like the other city modules. Keeps `generate.ts` small for the lint limits.
- **Files modified:** packages/shared/src/city/types.ts, chunks.ts, generate.ts, variants.ts, index.ts
- **Commit:** 73d0cb7

**Total deviations:** 3 (1 Rule 1, 2 Rule 3). **Impact:** none on scope or behaviour.

## Issues Encountered

None beyond the flake above. Tower circumscribed radius 3.54 sits under the Abyss cap 3.71 and the existing 1.4x opening rule in `stageTuning.test.ts` passed unchanged with the new rows, as did the whole-map-asleep test. The shared coverage gate holds (100% statements, 98.84% branches).

## Known Stubs

None.

## Threat Flags

None. T-03-10 (tower reachable at Abyss, resists at Crater) is covered by `cityBuildings.test.ts` and the unchanged 1.4x rule; T-03-11 (variants bounded by tint count, `tintFor` null without tints) is covered by `cityPlacement.test.ts` and `propTint.test.ts`. No new network, auth or file surface.

## Manual-only (real phone)

End-of-project phone pass, not a checkpoint:
- Buildings and towers stand centred on their lots in varied muted colours with darker roof bands; cars show several colours with dark cabins.
- At Crater a tower rocks but stays; at Abyss it tips into the hole; a building does the same one stage earlier.
- The hole stays visible next to towers (03-08 draws the rim lip over them).
- Instance colours actually render (the instancing-colour shader variant compiled): untestable in node, so confirm tints show on the first frame after load and after Play Again.

## CI

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage` (shared 100% statements, 98.84% branches) and `pnpm build` all exit 0. Tests: shared 232 (was 228), client 166 (was 154), 398 total (was 382).

## Next Phase Readiness

Ready for 03-06: a new archetype needs a manifest row, a placement rule, an `ALLOWED` entry in `cityContent.test.ts` and, for variety, optional `tints` on a white-bodied part. Tinted archetypes keep their first part white (asserted in `propTint.test.ts`). 03-06 deletes the legacy scatter, `placeProps` and the two optional fields. The stage table was again checked, not retuned: it passes on the 570-prop city (18 towers at 60 points add 1080 points of Abyss-only supply), but 03-06 adds archetypes and will change supply.

## Self-Check: PASSED

Created files exist (variants.ts, propTint.ts, cityBuildings.test.ts, propTint.test.ts); commits `67694f2` and `73d0cb7` are on the branch; all task acceptance greps pass (`'tower'` in stages.ts 1, `tower:` in physicsConfig.ts 1, `id: 'tower'` 1, `id: 'building'` 1, `kind: 'fill'` 2, `tints?: string[]` 1, `variant` in types.ts 1, `setColorAt` in Props.tsx 1, `export function tintFor` 1); `plan_head_before..plan_head_after` counts 2 commits.

---
*Phase: 03-dense-city*
*Completed: 2026-12-15*
