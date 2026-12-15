---
phase: 03-dense-city
plan: 03
subsystem: city-placement
tags: [city, placement, rules, slots, chunks, seeded-generator, determinism]

requires:
  - phase: 03-dense-city
    provides: seeded zone model (03-01), rectangular and multi-part PropDef with circumscribedRadius (03-02)
provides:
  - Rule-driven placer in @gape/shared: PropRule and SlotPattern (line, scatter, grid, fill), footprint boxes, placeRules, validateRules
  - generateCity(params, content?) returning zone-tagged props and 64 half-block chunks with contiguous uids
  - Client PROP_RULES table for the eight existing archetypes; CITY.props holds 524 placed props
affects: [03-04, 03-05, 03-06, 03-08, Phase 4 spawns]

estimate:
  tokens: 85000
  raw_tokens: 85000
  tasks: 3
  confidence: low
plan_head_before: 1ea60fd046e985975dc15e1ae0db33e0cc919293
plan_head_after: 9a7734015778c7e0b9846d6506e9d3a09384dd8f
actuals:
  tokens: 10700
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Placement as data: rule table (zone kind, slot pattern, keep chance, yaw mode) interpreted by a pure shared placer, one seeded stream after the zones"
    - "Both per-candidate draws (keep, yaw) always happen so the stream never depends on filter outcomes"
    - "Footprint box per prop (exact at axis yaw, circumscribed square otherwise), kept ZONE_MARGIN inside its zone and CITY_GAP from earlier props in the zone"
    - "Props stably sorted by half-block chunk and renumbered so uid equals index"

key-files:
  created:
    - packages/shared/src/city/boxes.ts
    - packages/shared/src/city/slots.ts
    - packages/shared/src/city/place.ts
    - packages/shared/src/city/chunks.ts
    - packages/shared/src/__tests__/cityPlacement.test.ts
    - packages/shared/src/__tests__/cityChunks.test.ts
    - apps/client/src/__tests__/cityContent.test.ts
  modified:
    - packages/shared/src/city/types.ts
    - packages/shared/src/city/generate.ts
    - packages/shared/src/index.ts
    - apps/client/src/content/city.ts

key-decisions:
  - "Slot patterns are interpreted by one placer from a client rule table; chance defaults to 1 and yaw to free, so the table lists only what differs"
  - "CityProp is split into ZonedProp (what placeRules returns) and CityProp (adds chunk), so no placeholder chunk value ever exists"
  - "Empty chunks keep first equal to the running uid offset, so the 64 ranges are contiguous and ordered even when some are empty"
  - "Scatter draws its count and all its positions up front in slotsFor, then the keep and yaw draws follow per candidate; the stream order is fixed and deterministic"

patterns-established:
  - "Rule validation throws an Error naming the rule index at startup (unknown archetype, chance outside 0 to 1, non-positive spacing, negative or non-finite density, bad line offset or start)"
  - "Generator properties are tested over seeds 1 to 20 with plain-loop violation lists asserted once (an expect per pair took 24 s)"

requirements-completed: [CITY-02, CITY-01]

coverage:
  - id: D1
    description: "Placement is rule-driven per zone kind; every placed prop's footprint is inside a zone of a kind its archetype allows, tagged with that zone's id"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/cityPlacement.test.ts#generator properties over seeds 1 to 20"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#puts every prop in a zone kind its archetype belongs in"
        status: pass
    human_judgment: false
  - id: D2
    description: "No two props overlap (gap 0.2), nothing is within 2 plus its radius of the start, every seeded rest pose has its lowest point on the ground; for seeds 1 to 20 and for the real content"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/cityPlacement.test.ts#generator properties over seeds 1 to 20"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#rests every prop on the ground: lowest point of its seeded pose is 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "Same params, manifest and rules give the same props; an unknown archetype or an invalid rule throws at startup"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/cityPlacement.test.ts#placeRules validation"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#is the same every time"
        status: pass
    human_judgment: false
  - id: D4
    description: "Cars park on non-intersection road segments with their long side along the road"
    requirement: CITY-02
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cityContent.test.ts#parks every car on a road segment, its long side along the road"
        status: pass
    human_judgment: false
  - id: D5
    description: "Props are grouped into 64 half-block chunks (8 per side, 14.75): uids contiguous per chunk and equal to the index, each chunk records its rect, uid range and tallest height"
    requirement: CITY-01
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/cityChunks.test.ts"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 03: Zone-Aware Placement Summary

**A rule-driven placer in @gape/shared (line, scatter, grid and fill slot patterns, footprint boxes, one seeded stream) puts 524 props of all eight archetypes into zones of the right kind with no overlaps, grouped into 64 half-block chunks with contiguous uids.**

## Performance

- **Duration:** about 6 min
- **Started:** 2026-12-15T03:48Z
- **Completed:** 2026-12-15T03:55Z
- **Tasks:** 3
- **Files modified:** 11 (7 created, 4 modified)

## Accomplishments

- `@gape/shared` gains `city/boxes.ts` (`CITY_GAP` 0.2, `ZONE_MARGIN` 0.1, `isAxisYaw`, `footprintBox`, `insideRect`, `rectsOverlap`, `shrinkRect`), `city/slots.ts` (`slotsFor`), `city/place.ts` (`placeRules`, `validateRules`) and `city/chunks.ts` (`chunkGrid`, `chunkOf`, `assignChunks`), all exported from the index. `generateCity(params, content?)` runs zones, then `placeRules` on the same stream, then `assignChunks`.
- Rules are `{ defId, zone, pattern, chance?, yaw?, intersections? }`. The placer keeps a candidate only when its footprint box lies inside its zone shrunk by 0.1, is at least 2 plus its circumscribed radius from the origin, and is at least 0.2 from every earlier prop in the same zone. Both the keep and yaw draws happen for every candidate. Invalid rules throw an Error naming the rule index.
- Client `PROP_RULES` is the planner's interim table of 12 rules (cars on roads along the road axis at chance 0.14, lamps and bins along sidewalks, trees in parks on a grid, crates and kiosks on plazas, litter-class pebbles and cones scattered on roads, plazas and parks). The real city has 524 props: car 47, lamp 96, bin 50, tree 41, pebble 188, kiosk 7, crate 10, cone 85.
- Properties hold for seeds 1 to 20 (zone kind, containment, pair gap, start clearance, axis alignment) and on the real content (allowed zone kind table, cars on non-intersection roads facing along the road, every rest pose lowest point 0 within 1e-9, all footprints inside bounds, 300 to 1100 props).
- 64 chunks of 14.75: `props[i].uid === i`, each chunk's props are `first .. first + count - 1`, every prop centre is in its chunk rect, `top` is the tallest member height (0 when empty); the set of props is unchanged by assignment.

## Task Commits

1. **Task 1: lamps stand along every sidewalk (tracer)** - `c379c2d` (feat)
2. **Task 2: every existing archetype placed where it belongs** - `8431eb2` (feat)
3. **Task 3: half-block chunks with contiguous uids** - `9a77340` (feat)

**Plan metadata:** docs commit following this summary.

## Tracer Gate

Task 1 verify (`pnpm --filter @gape/shared test cityPlacement cityZones`, `pnpm build`, client `cityContent` and `groundGeometry` tests, `pnpm typecheck`, `pnpm lint`) passed end to end on the committed tree. Auto path with an automated-only verify, so no checkpoint was synthesized; "Tracer verified end-to-end - expanding". Tasks 2 and 3 verify then ran on top and passed.

## Decisions Made

See key-decisions. Autopilot: no checkpoints were reached; the plan's recommended defaults were followed everywhere.

## TDD Notes

- Each task's shared tests were written first and run red before implementation: Task 1 failed at import (the `city/boxes`, `place`, `slots` modules did not exist), Task 2 failed on 27 cases (grid, fill, scatter, sweep and validation of the new patterns), Task 3 failed at import (`city/chunks.js`).
- As in 03-01 and 03-02, each task is one commit (tests and implementation together); the repo has no git hooks, so no separate RED commits exist.

## Deviations from Plan

**1. [Rule 1 - Bug in own test] Performance of the seed sweep**
- **Found during:** Task 2
- **Issue:** The first version of the sweep and of the client pair check called `expect` inside the O(n^2) pair loop; the shared test file took 24.6 s.
- **Fix:** collect violations in a plain loop and assert once (`expect(bad).toEqual([])`); the file now runs in 0.3 s.
- **Files modified:** packages/shared/src/__tests__/cityPlacement.test.ts, apps/client/src/__tests__/cityContent.test.ts
- **Commit:** 8431eb2

**2. Small additions inside the planned files (no scope change)**
- `ZonedProp` type added next to `CityProp` (the plan listed only `CityProp extends PlacedProp` with `zoneId`, plus `chunk` in Task 3). `placeRules` returns `ZonedProp[]`; `assignChunks` returns `CityProp[]`. Avoids a placeholder chunk value between the two steps.
- `validateRules` is exported from `place.ts` (it is the startup check `placeRules` calls); `ChunkGrid` is exported from `chunks.ts` as the type of `chunkGrid`'s result.
- `slotsFor` had two parameters in Task 1 (line pattern needs no stream) and gained `rng` in Task 2 with scatter, to avoid an unused parameter.

**Total deviations:** 1 auto-fixed (test performance). **Impact:** none on scope or behaviour.

## Issues Encountered

One test arithmetic slip (a chunk boundary at -44.26 instead of -44.25) caught by the red run and corrected in the test. No implementation issues.

## Known Stubs

None. The rules cover only the eight archetypes that exist; buildings and the remaining archetypes are 03-05 and 03-06 by plan. The round still uses the interim Phase 2 scatter until 03-04 (stated in the plan).

## Threat Flags

None - no new network, auth or file-access surface. T-03-06 (rules validated before placing, candidate counts bounded by length over spacing and area times density) and T-03-07 (footprints at least 0.2 apart and rest poses on the ground, checked over seeds 1 to 20 and on the real content) are mitigated as planned.

## Manual-only (real phone)

None for this plan: placement is data, fully covered by tests, and the round still uses the interim scatter until 03-04. The phone pass for placement (props sit where they belong, cars read as parked along roads, trees in parks) belongs to the 03-04 and later checks.

## CI

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage` (shared 100% statements, 98.82% branches) and `pnpm build` all exit 0. Tests: shared 227 (was 152), client 152 (was 145), 379 total (was 297).

## Next Phase Readiness

Ready for 03-04: `CITY.props` (zone-tagged, chunk-sorted, uid equals index) can replace the interim scatter, and the physics harness can be retrofitted to read them. `spawnCount` and `maxInstances` are still required `PropDef` fields until then. 03-05 and 03-06 add archetypes by adding manifest rows, rules and entries to the `ALLOWED` table in `cityContent.test.ts`; Phase 4 rival spawns can be read from zones flagged `intersection`.

## Self-Check: PASSED

All created files exist; commits `c379c2d`, `8431eb2` and `9a77340` are on the branch; all task acceptance greps pass; `plan_head_before..HEAD` counts 3 commits.

---
*Phase: 03-dense-city*
*Completed: 2026-12-15*
