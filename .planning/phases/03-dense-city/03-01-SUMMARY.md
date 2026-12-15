---
phase: 03-dense-city
plan: 01
subsystem: city-ground
tags: [city, zones, seeded-generator, vertex-colours, hole-shader, three, r3f, rapier]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: hole shader and rim, physics world with ground slab and walls, PLAY_BOUNDS consumers
provides:
  - Pure seeded city generator in @gape/shared (types, zones, generateCity); 169 zones tile a 118 x 118 play area exactly
  - Client CITY content (CITY_PARAMS, CITY) and a zone/mark/outside palette with a WCAG contrast helper
  - One merged vertex-coloured ground mesh (zones, outside ring, kerbs, lane dashes, parking lines) in the hole shader
  - PLAY_BOUNDS, map-edge walls and ground slab sized from the city (groundHalfExtent)
  - Dark rim outline (#11161f) so the hole reads on light zones
affects: [03-02, 03-03, 03-04, Phase 4 spawns, stage tuning]

estimate:
  tokens: 85000
  raw_tokens: 85000
  tasks: 3
  confidence: low
plan_head_before: 100fe9c36f88515cd2b2d5566ff672678fccf2b8
plan_head_after: 10a26b342e02d4aa0ec804b8f74351bc35c51fc0
actuals:
  tokens: 11500
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "City model as plain half-open rectangles from one seeded stream; params validated at module load"
    - "Ground as one indexed mesh in world XZ with per-vertex aColor; marks appended after zones at slightly higher y"
    - "Ground slab and walls derived from PLAY_BOUNDS, which is CITY.bounds"

key-files:
  created:
    - packages/shared/src/city/types.ts
    - packages/shared/src/city/zones.ts
    - packages/shared/src/city/generate.ts
    - packages/shared/src/__tests__/cityZones.test.ts
    - apps/client/src/content/city.ts
    - apps/client/src/scene/palette.ts
    - apps/client/src/scene/groundGeometry.ts
    - apps/client/src/__tests__/groundGeometry.test.ts
    - apps/client/src/__tests__/palette.test.ts
  modified:
    - packages/shared/src/index.ts
    - packages/shared/src/physicsConfig.ts
    - packages/shared/src/__tests__/physicsConfig.test.ts
    - apps/client/src/holeState.ts
    - apps/client/src/physics/worldStatic.ts
    - apps/client/src/scene/Ground.tsx
    - apps/client/src/scene/holeShader.ts
    - apps/client/src/__tests__/holeShader.test.ts
    - .planning/phases/03-dense-city/03-UI-SPEC.md

key-decisions:
  - "Zone model is half-open rects in a fixed order (intersections, road segments, then per-block sidewalk ring and interior), so ids and coordinates are exact and reproducible"
  - "Block uses come from one Fisher-Yates shuffle of the four quadrant uses per 2 x 2 quadrant, so every quadrant has the same mix"
  - "Ground slab half extent is groundHalfExtent(bounds) = max half extent + wall margin + 2 x wall half thickness + 4 (64.5 for the city)"
  - "Rim outline is a shader term using the hole interior colour, drawn before the rim; existing rim and pulse shader lines stay verbatim"
  - "World grid dropped from the city ground; park paths not drawn"

patterns-established:
  - "Content-owned params (CITY_PARAMS) feeding a pure shared generator, with invalid params throwing at startup"
  - "Palette contrast enforced by a unit test against rim and outline colours"

requirements-completed: [CITY-01]

coverage:
  - id: D1
    description: "Seeded pure city generator: 169 zones tile the 118 x 118 play area exactly, quadrant mix holds for any seed, invalid params throw"
    requirement: CITY-01
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/cityZones.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ground is one merged vertex-coloured mesh of every zone plus the outside ring, kerbs, lane dashes and parking lines, layered below the lip"
    requirement: CITY-01
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/groundGeometry.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "PLAY_BOUNDS, walls and ground slab follow the city bounds; the whole map stays asleep with the scatter spread to the edge"
    requirement: CITY-01
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/physicsConfig.test.ts#groundHalfExtent"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/physicsRest.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Rim outline and palette contrast keep every ground colour at contrast 3 or more against the rim or outline colour"
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/palette.test.ts"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/holeShader.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "On a phone the city ground reads as roads, sidewalks, lots, parks and plazas at every stage zoom, and the rim is easy to see on light zones"
    requirement: CITY-01
    verification: []
    human_judgment: true
    rationale: "Legibility on a real phone screen cannot be asserted by a test (plan truth marked verification: backstop)"

duration: 8min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 01: City Ground Summary

**Seeded 4 x 4-block city generator in @gape/shared (169 exact-tiling zones) drawn as one vertex-coloured ground mesh in the hole shader, with the play area, walls and ground slab grown to 118 x 118 and a dark rim outline for readability.**

## Performance

- **Duration:** about 8 min
- **Started:** 2026-12-15T03:36Z
- **Completed:** 2026-12-15T03:42Z
- **Tasks:** 3
- **Files modified:** 18 (9 created, 9 modified)

## Accomplishments

- The generator in `packages/shared/src/city/` returns 25 intersections, 40 road segments, 64 sidewalk strips, 32 lots, 4 parks and 4 plazas; summed area is exactly 13924, no pair overlaps, 10000 random points each land in exactly one zone, and every 2 x 2-block quadrant has two lot blocks, one park and one plaza for seeds 1 to 20 too.
- `assertCityParams` rejects odd, zero or fractional block counts, non-finite or non-positive sizes, a sidewalk too wide for the block, a quadrant list that is not four known uses, zero lots per side and a non-finite seed; `content/city.ts` calls it at module load.
- The ground draws every zone in its UI-SPEC colour, the outside ring out to `GROUND_MARGIN`, 64 kerbs (y 0.008), 200 lane dashes and 48 parking lines (y 0.012), all in one draw call below the 0.02 lip, marks after zones in the index buffer.
- `PLAY_BOUNDS` is `CITY.bounds` (half extents 59); the walls follow it and the ground slab is `groundHalfExtent(PLAY_BOUNDS)` = 64.5, so props at the edge rest on solid ground (whole-map-asleep test still passes).
- A `#11161f` outline sits just outside the rim band, outside the opening only; the palette test requires every zone, mark and outside colour to reach contrast 3 against the rim or the outline colour.

## Task Commits

1. **Task 1: seeded zones drawn as one vertex-coloured mesh (tracer)** - `e274dba` (feat)
2. **Task 2: play area, walls and ground slab grow to the city** - `0d07236` (feat)
3. **Task 3: kerbs, lane marks, parking lines and rim outline** - `10a26b3` (feat)

**Plan metadata:** docs commit following this summary.

## Tracer Gate

Task 1 verify (`pnpm --filter @gape/shared test cityZones && pnpm build && client groundGeometry + holeShader tests && pnpm typecheck && pnpm lint`) was re-run end to end before expansion and passed (auto/end-of-phase path, automated-only verify, no checkpoint synthesized).

## Files Created/Modified

- `packages/shared/src/city/types.ts` - ZoneKind, Rect, Zone, BlockUse, CityParams, CityModel
- `packages/shared/src/city/zones.ts` - assertCityParams, halfExtent, blockStart, buildZones (roads, sidewalk rings, lots/park/plaza, seeded quadrant uses)
- `packages/shared/src/city/generate.ts` - generateCity entry point
- `packages/shared/src/physicsConfig.ts` - GROUND_PAD and groundHalfExtent replace the fixed 48 slab
- `apps/client/src/content/city.ts` - CITY_PARAMS and CITY
- `apps/client/src/scene/palette.ts` - ZONE_COLORS, MARK_COLORS, OUTSIDE_COLOR, contrastRatio
- `apps/client/src/scene/groundGeometry.ts` - merged vertex-coloured geometry with zones, outside ring and marks
- `apps/client/src/scene/Ground.tsx`, `holeShader.ts` - per-vertex colour, outline, HOLE_COLOR, grid and ground uniform removed
- `apps/client/src/holeState.ts`, `physics/worldStatic.ts` - bounds and slab from the city
- `.planning/phases/03-dense-city/03-UI-SPEC.md` - outline colour row and rim/contrast/no-grid rules

## Decisions Made

See key-decisions. Autopilot choices: followed the plan's recommended defaults everywhere; no checkpoints were reached.

## TDD Notes

- Task 1 shared RED: `cityZones.test.ts` failed at import (the `city/` modules did not exist yet), the planned target file; GREEN then passed all 19 cases. Client RED for Task 1 was folded into the same commit.
- Task 2 RED: three `groundHalfExtent` tests failed with "groundHalfExtent is not a function", then passed.
- Task 3 RED: palette test failed on the missing export, ground-mark cases failed on counts of 0, the outline case failed on the missing term; all pass after implementation.
- Each task is one commit (test and implementation together) per the plan's "commit each task atomically"; there are no git hooks in this repo, so no separate RED commits were made.

## Deviations from Plan

None - plan executed exactly as written.

Small additions inside the plan's file list: a "play bounds" case in `groundGeometry.test.ts` (PLAN behavior: PLAY_BOUNDS is 59 x 59) and the extra `rimW` shader variable, which repeats the rim band width expression so the existing rim line stays verbatim.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None - no new network, auth, file-access or trust-boundary surface; T-03-01 (param validation at load), T-03-02 (slab from bounds) and T-03-03 (outline plus contrast test) are mitigated as planned.

## Manual-only (real phone)

Not checkable without a device; to confirm in the end-of-project phone pass:

- At every stage zoom the ground reads as roads, sidewalks, lots, parks and plazas.
- Lane marks, kerbs and parking lines do not flicker while the hole moves.
- The hole rim and its dark outline are easy to see on sidewalks, plazas and lane marks.
- Drive to each map edge: the hole stops at the city edge and the outside ring fills the screen.

## CI

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:coverage` (shared 100%) and `pnpm build` all exit 0. Tests: shared 133 (was 111), client 133 (was 108), 266 total (was 219).

## Next Phase Readiness

Ready for 03-02 (cars and trees appended to the interim scatter, now over the 118-wide city). Props are still the Phase 2 scatter until 03-04 moves placement onto the zone model.

## Self-Check: PASSED

All created files exist; commits `e274dba`, `0d07236`, `10a26b3` are on the branch; all task acceptance greps pass.

---
*Phase: 03-dense-city*
*Completed: 2026-12-15*
