---
phase: 03-dense-city
plan: 06
subsystem: city-content
tags: [city, archetypes, placement-rules, stage-tuning, scatter-removal]

requires:
  - phase: 03-dense-city
    provides: zone-aware generator and rule engine (03-03, 03-04), tower class, building and tower archetypes, tints (03-05)
provides:
  - Seventeen primitive archetypes across all five size classes (can, litter, hydrant, bench, sign, bus and bigtree added)
  - The full PROP_RULES table: furniture on sidewalks, vehicles on road segments, trees, benches and litter in parks, crates and kiosks on plazas, buildings and towers on lots
  - cityArchetypes.test.ts, one rest case and one fall-in case per manifest archetype through the real physics world
  - Extended stageTuning.test.ts: class density bands, tower band, prop count band, 13th benchmark, per-quadrant supply, start-area supply
  - The Phase 2 random scatter, placeProps, placementRadius, PLACE_TRIES, PLACE_GAP, spawnCount and maxInstances are gone
affects: [03-07, 03-08, Phase 4]

estimate:
  tokens: 85000
  raw_tokens: 85000
  tasks: 3
  confidence: low
plan_head_before: ba27450b4269f61acb054692bfd8c77fc538f217
plan_head_after: 443a3d7f7f09c1166d11f225eec1ae2851eafe50
actuals:
  tokens: 9500
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A new archetype needs a manifest row, a PROP_RULES entry and an ALLOWED entry in cityContent.test.ts; cityArchetypes.test.ts and stageTuning.test.ts pick it up from MANIFEST with no edit"
    - "Tuning assertions read CITY.props and CITY.bounds; the Phase 2 per-class points and the 72 x 72 area are named constants in the test"

key-files:
  created:
    - apps/client/src/__tests__/cityArchetypes.test.ts
  modified:
    - apps/client/src/content/manifest.ts
    - apps/client/src/content/city.ts
    - apps/client/src/__tests__/cityContent.test.ts
    - apps/client/src/__tests__/stageTuning.test.ts
    - apps/client/src/__tests__/manifest.test.ts
    - packages/shared/src/layout.ts
    - packages/shared/src/manifest.ts
    - packages/shared/src/__tests__/layout.test.ts
    - packages/shared/src/__tests__/swallowRules.test.ts
    - packages/shared/src/__tests__/propShape.test.ts
    - packages/shared/src/__tests__/cityPlacement.test.ts
    - packages/shared/src/__tests__/cityChunks.test.ts

key-decisions:
  - "The planner's rule table passed every tuning assertion on the real seed 1337 stream with no value changes, so no chance or density was tuned"
  - "Scatter removal leaves layout.ts with only PlacedProp, mulberry32 and SPAWN_CLEAR_RADIUS, as the plan specified"
  - "manifest.test.ts keeps two checks (every archetype placed, every hull encloses its parts); the legacy scatter cases and the 12th-benchmark check are gone, supply being checked once in stageTuning.test.ts"

patterns-established:
  - "describe.each over MANIFEST.props so a new archetype cannot ship without a rest-and-fall-in proof"

requirements-completed: [CITY-03, CITY-02]

coverage:
  - id: D1
    description: "Seventeen archetypes spanning small, medium, large, huge and tower, each with a rule, a placed prop and a hull enclosing its parts"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#has a rule, and at least one placed prop, for every archetype"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/manifest.test.ts#gives every archetype a hull that encloses its parts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every prop stands only on a zone kind its archetype belongs to; cars and buses sit on road segments with their long side along the road; no pair closer than CITY_GAP, all rest poses at y 0, all inside the bounds"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every archetype rests with its lowest point within 0.01 of 0 and, with a hole of the first stage that allows its class centred on it, is gone within 300 frames with at least its own points, through the real physics world"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cityArchetypes.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Supply is rebalanced: each class 0.75x to 2x of Phase 2 density scaled to the city, towers 400 to 1300 points, 700 to 1100 props, at least benchmarkAt(13) points; every quadrant has 30 small props, 2 each of medium, large and huge and a tower; at least 20 small props within 20 of the start"
    requirement: CITY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/stageTuning.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "The Phase 2 scatter, placeProps, placementRadius, the placement constants, spawnCount and maxInstances are removed; mulberry32, PlacedProp and SPAWN_CLEAR_RADIUS remain"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/layout.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone, every stage offers nearby things to eat and visibly bigger things to aim for, and the round's pacing still feels like Phase 2"
    requirement: CITY-03
    verification: []
    human_judgment: true
    rationale: "Pacing and legibility from the iso camera are judged on a real phone; node tests only prove the supply numbers"

duration: 6min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 06: Full Archetype Set and Supply Rebalance Summary

**The city now holds seventeen primitive archetypes from pebbles to towers on a 902-prop map, each placed only where it belongs and proven to rest and fall in at its stage through the real physics world, with supply checked per class, quadrant and start area; the Phase 2 random scatter is deleted.**

## Performance

- **Duration:** about 6 min
- **Started:** 2026-12-15T04:05Z (approx.)
- **Completed:** 2026-12-15T04:11Z (approx.)
- **Tasks:** 3
- **Files modified:** 13 (1 created)

## Accomplishments

- Seven new archetype rows: `can` (small, 1), `litter` (small, 1), `hydrant` (medium, 4), `bench` (medium, 5), `sign` (medium, 5), `bus` (huge, 30, window band visual only) and `bigtree` (huge, 28). All satisfy `hullEncloses` and the 1.4x opening rule.
- `PROP_RULES` is the full 26-rule table from the plan, in the plan's order. Lots first, then bus and car on road lines, then sidewalk furniture, park trees and litter, plaza kiosks and crates, and loose small things on roads.
- `cityArchetypes.test.ts` generates one `describe` per manifest archetype (34 cases): the most isolated prop rests at y 0 within 0.01, then drops in and scores at least its points within 300 frames under a hole of the first stage that allows its class.
- `stageTuning.test.ts` gained 13 cases for class density bands, the tower band, the prop-count band, the 13th benchmark (`benchmarkAt(13)` = 909), per-quadrant supply and start-area supply. The 12th-benchmark check moved out of `manifest.test.ts`.
- Scatter removed: `placeProps`, `placementRadius`, `PLACE_TRIES`, `PLACE_GAP`, `PropDef.spawnCount` and `PropDef.maxInstances`. Nothing in either package references them.

## Final city counts (seed 1337)

| Class | Props | Points | Phase 2 density band (0.75x to 2x of scaled) |
|-------|-------|--------|----------------------------------------------|
| small | 513 | 603 | 443 to 1182 |
| medium | 253 | 1278 | 685 to 1827 |
| large | 79 | 1056 | 484 to 1291 |
| huge | 39 | 1091 | 503 to 1342 |
| tower | 18 | 1080 | 400 to 1300 |
| **total** | **902** | **5108** | at least 909 (13th benchmark) |

Per quadrant (x sign, z sign): small 123 to 132, medium 58 to 68, large 16 to 23, huge 7 to 12, tower 3 to 6. Small props within 20 units of the start: 43 (need 20). Per archetype: pebble 173, can 128, litter 122, lamp 96, cone 90, car 54, bin 52, bench 49, hydrant 31, sign 25, tree 17, tower 18, building 14, bus 10, bigtree 8, crate 8, kiosk 7.

## Task Commits

1. **Task 1: seventeen archetypes with the full placement rule table (tracer)** - `1d4abaf` (feat)
2. **Task 2: extended stage tuning** - `a758edd` (test)
3. **Task 3: retire the Phase 2 random scatter** - `443a3d7` (refactor)

**Plan metadata:** docs commit following this summary.

## Tracer Gate

Task 1 verify (`pnpm build`, the four client test files, `pnpm typecheck`, `pnpm lint`) passed end to end on the committed tree. Auto path with an automated-only verify: "Tracer verified end-to-end - expanding"; no checkpoint was synthesized.

## Decisions Made

See key-decisions. Autopilot: no checkpoints were reached; every plan default was followed. The plan expected the executor to tune chances until the tuning test passed; the plan's table already passed, so nothing was tuned and no assertion was touched.

## TDD Notes

As in 03-01 to 03-05 there are no separate RED commits; each task is one commit with its tests. The new archetype and tuning cases passed on first run because the planner's rule table had already been validated against the real generator. The assertions are real constraints (bands and per-quadrant minimums read from `CITY.props`), not tautologies; no expected value was loosened.

## Deviations from Plan

**1. [Rule 3 - Plan item with no target] propShape case comparing the old placement radius**
- **Found during:** Task 3
- **Issue:** the plan says to delete a propShape case comparing the old placement radius. `propShape.test.ts` has no such case (the placement radius comparison lived in `layout.test.ts`, which was reduced to `mulberry32` cases as the plan also says).
- **Fix:** only the two legacy count fields were removed from the `propShape.test.ts` literal.
- **Files modified:** packages/shared/src/__tests__/propShape.test.ts
- **Commit:** 443a3d7

**2. [Rule 3 - Structure] manifest.test.ts supply checks**
- **Issue:** removing the legacy scatter case left `manifest.test.ts` with its "keeps the legacy scatter at or under 300 props" case, which reads the deleted `spawnCount`.
- **Fix:** deleted it with the other legacy cases; the clear-start and in-bounds checks it also made are covered for the city by `cityPlacement.test.ts` and `cityContent.test.ts`.
- **Commit:** 443a3d7

**Total deviations:** 2 (both Rule 3, test housekeeping). **Impact:** none on scope or behaviour. The shared test count fell by 8 (232 to 224) because the scatter cases went with the scatter.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None. T-03-12 (frame budget) is covered by the 700 to 1100 prop band (902 now) and at most three parts per prop with decorative parts non-colliding; T-03-13 (dead zones) by the quadrant, start-area, density-band and 13th-benchmark assertions plus `cityArchetypes.test.ts`. No new network, auth or file surface.

## Manual-only (real phone)

End-of-project phone pass, not a checkpoint:
- Every archetype is recognisable from the iso camera (hydrant, bench, sign, bus, big tree and the two small litter kinds are new).
- At Pothole there is plenty of small stuff near the start; at each stage something bigger is in view to aim for.
- A 60 s round reaches the first benchmarks at roughly Phase 2 pacing on the bigger map.
- Frame rate with about 900 bodies on a mid-range phone (physics cost is only measured in node here).

## CI

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage` (shared 100% statements, 98.81% branches, gate 80%) and `pnpm build` all exit 0. Tests: shared 224 (was 232), client 211 (was 166), 435 total (was 398).

## Next Phase Readiness

Ready for 03-07 and 03-08. The content is final for Phase 3: the city is the only prop source, and `PropDef` carries no legacy fields. Adding an archetype later needs one manifest row, one rule and one `ALLOWED` entry.

## Self-Check: PASSED

Created file exists (`cityArchetypes.test.ts`); commits `1d4abaf`, `a758edd` and `443a3d7` are on the branch; acceptance greps pass (seven new `id:` rows 1 each, `benchmarkAt(13` 1, `export function placeProps` 0, `spawnCount|maxInstances` 0, `export function mulberry32` 1); `plan_head_before..plan_head_after` counts 3 commits.

---
*Phase: 03-dense-city*
*Completed: 2026-12-15*
