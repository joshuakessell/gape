# Phase 3: Dense City - Research

**Researched:** 2026-12-15
**Domain:** Deterministic procedural city model (pure TS in `@gape/shared`), zone-aware prop placement, Rapier rigid-body performance with ~1000 mostly sleeping bodies, R3F/three r184 ground and instanced-prop rendering with culling
**Confidence:** HIGH on the in-repo constraints and the measured performance numbers; MEDIUM on phone-side extrapolation (desktop Node measurements only)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**City generation**
- The city is produced by a pure, seeded generator in `@gape/shared` (grid of blocks separated by roads, each block bordered by sidewalk and assigned a use: building lots, park, plaza/parking), with a fixed seed so the same city appears every round (matches the Phase 1 "same layout every round" assumption). — **Reversibility:** costly — prop placement, scoring totals, stage tuning and Phase 4 rival spawn points all read the city model.
- The city model is plain data (zones as axis-aligned rectangles with a kind: road, sidewalk, lot, park, plaza) plus placement slots; the client only renders it. Unit tests assert no overlaps, full coverage of the play area, and that every slot sits inside a zone of the right kind.
- The play area grows to fit a city of roughly 4×4 blocks (planner sizes it against hole speed, camera range and the Phase 2 stage table), still a fixed map with no respawn; map-edge walls move with it.

**Ground and look**
- Roads, sidewalks, lots, parks and plazas are flat ground surfaces drawn on the existing single ground plane (one ground collider stays; surfaces are visual only), so the Phase 2 hole cut-out shader keeps working everywhere. Sidewalk kerbs are visual only, not colliders.
- Bold, playful flat colours consistent with the Phase 1/2 UI contract: dark asphalt roads with lane marks, light sidewalks, green parks, muted lots.

**Props and placement**
- Prop variety spans every size class with new archetypes built from primitives: small (litter, cans, cones, pebbles), medium (bins, hydrants, benches, lamps, signs), large (cars, trees, crates, kiosks), huge (vans/buses, small buildings, big trees), and a new top class for tall buildings that only Abyss swallows (class list stays extensible, per Phase 2).
- Placement is rule-based per zone kind: lamps, benches, bins, hydrants and signs along sidewalks; cars parked along road edges (not blocking the whole road); trees, benches and litter in parks; buildings filling lots; litter and cones scattered on roads and plazas. Nothing floats, is buried, or overlaps a building (tests assert it).
- Totals are rebalanced so the Phase 2 stage thresholds and benchmark pacing still work (stage tuning test extended to the new manifest): every stage always has something it can swallow and something bigger to aim for.

**Performance (PHY-03)**
- All prop bodies start asleep and only wake near the hole (Phase 2 behaviour); rendering stays one InstancedMesh per archetype, with props grouped so off-screen groups are frustum-culled (for example per-block instanced chunks or bounding-sphere updates).
- A headless budget test measures physics step time with the full city in Node and fails above a set budget; the DEV readout shows step time and live/awake body counts on a phone.
- Target prop count is decided by the planner from the budget (expected several hundred to ~1,000 bodies).

**Decided autonomously**
- [City] "Hand-authored map or generator?" → seeded generator with a fixed seed.
- [City] "Can the hole swallow road surfaces?" → no, surfaces are ground; only props are swallowed.
- [Props] "Do buildings fall like props?" → yes, buildings are large rigid-body boxes that resist (wobble) until Abyss, then tip and fall in like any other prop.
- [Props] "Parked cars or moving traffic?" → parked only in this phase.
- [Perf] "Cull bodies or just meshes?" → keep bodies (asleep), cull meshes; disable bodies only if the budget test demands it.

### Claude's Discretion
- Block and road dimensions, zone colours, exact archetype list, sizes, points and counts, culling mechanism, budget numbers, generator seed.

### Deferred Ideas (OUT OF SCOPE)
- Moving traffic and pedestrians — later milestone.
- Real models (Phase 5).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CITY-01 | The play area is a city layout of roads, sidewalks, blocks, parks and buildings | Zone partition model (§Architecture Pattern 1), merged vertex-coloured ground mesh sharing the hole shader (Pattern 4), layout dimension arithmetic (§Layout sizing) |
| CITY-02 | Props are placed where they belong (lamps/benches on sidewalks, cars on roads, trees in parks, buildings on lots) | Rule table + slot patterns + footprint-vs-zone tests (Pattern 2), compound/rectangular footprint model (Pattern 3) |
| CITY-03 | Wide prop variety across every size class, litter up to buildings | Archetype table with class gating arithmetic (§Archetype budget), new `tower` class, stage-tuning extension (§Rebalancing) |
| PHY-03 | Physics smooth on a mid-range phone with the full city loaded (sleeping/culling) | Measured Rapier numbers, per-frame JS loop findings and active-set fix, chunked culling, budget test design (§Performance) |
</phase_requirements>

## Summary

The Phase 2 engine already handles the hard physical parts (sleep-until-touched, rim ring, class gating). Phase 3 is mostly **data modelling plus one performance hazard**. The model is a pure generator in `@gape/shared` that returns zones (axis-aligned rectangles that exactly partition the play area), placed props (each tagged with its zone and chunk), and a spawn list for Phase 4. The client renders zones as one merged, vertex-coloured mesh driven by the same hole shader (not a texture, not a second shader), and props through the existing one-InstancedMesh-per-archetype path with chunk compaction for culling.

I measured Rapier 0.21 directly in Node 22 (this machine, 4 vCPU Xeon 2.1 GHz). Raw `world.step()` with 1000 sleeping bodies costs about 0.2 ms, and 2000 sleeping bodies about 0.5 ms, so the engine is not the problem. The problem is the **JS per-frame loops in `physics/world.ts` and `propBodies.ts`**: with 1040 props, `updatePhases` costs 0.31 ms and `retireAll` costs 0.30 ms per frame on this machine (about 0.65 ms JS total vs 0.2 ms engine), because they call `translation()`/`rotation()` (allocating) for every body every frame. A distance-gated active set (skip sleeping rest props far from the hole, using the pose buffer instead of the engine) cuts that loop to about 2 µs per frame in a micro-benchmark. This is the single most important PHY-03 change, and the budget test must measure it.

The second finding is a **model gap**: Phase 2's `PropDef` can only describe a circle footprint, or a *square* box, as one primitive. Cars (rectangular), benches (rectangular), trees (trunk plus crown) and buildings (box plus roof band) need a rectangular footprint, optional parts, and a "hull" for the gating math. Extending `PropDef`/`BodyDims` with an optional `halfDepth` and `parts` (with an exact per-part `lowestPointY`) keeps every Phase 2 rule intact. Third, `GROUND_HALF_EXTENT = 48` (shared) and `PLAY_BOUNDS = 36` (client) are hard-coded: a ~118-wide city will drop props through the world edge unless both are derived from the city bounds.

**Primary recommendation:** Build the generator as many small pure functions in `packages/shared/src/city/` (the shared lint gates are errors: 20 lines/function, 15 statements, depth 2, 200 lines/file), with prop placement driven by a data table of per-zone-kind rules; render zones as one merged vertex-coloured geometry in the hole shader; add an active-set filter to the per-frame physics loops; and gate it all with a Node budget test that asserts deterministic proxies (awake and visited counts) plus a loose time ceiling.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Zone partition, slots, prop placement, spawn points | `@gape/shared` (pure) | — | Locked: pure seeded generator; Phase 4 and a future server read the same model |
| City parameters (block size, road width, seed), prop rules table | Client `content/` (data) passed into shared generator | `@gape/shared` types | Mirrors how `MANIFEST` is client content but `PropDef`/`placeProps` are shared |
| Ground zones rendering (colours, lane marks, kerbs) | Client scene (`Ground.tsx` + hole shader) | Shared model supplies zone rects | Visual only; one ground collider stays; no collider per zone |
| Prop parts to merged geometry, instance colours | Client scene (`propGeometry.ts`) | Shared `PropDef.parts` | Rendering concern; physics only needs hull + collider parts |
| Collider shapes for compound/rectangular props | Client physics (`propBodies.ts`) | Shared `dimsFor`/`lowestPointY` (pure) | Engine calls stay in client; exact math stays pure and testable |
| Sleeping, active-set filtering, step timing | Client physics (`world.ts`) | Shared chunk ranges (pure data) | Engine owner; chunk ranges are static data from the generator |
| Mesh culling (visible chunk compaction) | Client scene (`Props.tsx`) | Shared chunk boxes | Camera-dependent, so client only |
| Stage tuning and benchmark pacing checks | Client tests against the real manifest | Shared `stages.ts` constants | Existing pattern in `stageTuning.test.ts` |

## Project Constraints (from CLAUDE.md)

Source: `/root/gape/.claude/CLAUDE.md` (read this session; `./CLAUDE.md` at repo root does not exist).

- Stay on R3F + three + `@gape/shared` architecture; game rules stay pure and testable in `packages/shared` so multiplayer can reuse them later.
- Quality gates: ESLint structural limits (max-lines 200, max-params 3, complexity 12) and 80% coverage in `packages/shared`.
- Performance: smooth frame rate on a mid-range phone; per-frame state is mutated in `useFrame` refs, not React `setState`.
- Assets: art from Joshua's packs later; Phase 3 stays on primitives; formats must suit a later pipeline (so keep prop appearance data-driven in the manifest).
- `three` must remain a single instance (`.npmrc` hoist); `@gape/shared` is consumed from `dist/` by the client, so shared changes need `pnpm --filter @gape/shared build` (turbo `dependsOn: ["^build"]` does this for `test`/`typecheck`).
- No emojis in output.

Lint gates as configured [VERIFIED: /root/gape/eslint.config.mjs:5-12]:

```
  'max-lines-per-function': ['error', { max: 20, skipBlankLines: true, skipComments: true, IIFEs: true }],
  'max-params': ['error', 3],
  'max-depth': ['error', 2],
  'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
  'max-statements': ['error', 15],
  complexity: ['error', 12],
```

These are **errors** for `packages/shared/src/**/*.ts` and **warnings** for `apps/**/src/**` (the "softGates" block). A city generator written as one big function will fail lint in shared; plan for a `city/` folder of small files and context-object parameters (max 3 params).

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@dimforge/rapier3d-compat` | 0.21.0 (already installed; registry `latest` is 0.21.0, modified 2026-09-25) | Rigid bodies, compound colliders, sleeping | Already the Phase 2 engine; no change [VERIFIED: npm registry `npm view @dimforge/rapier3d-compat version` returned 0.21.0, dist-tags latest 0.21.0] |
| `three` | 0.184.0 (pinned; registry latest is 0.187.0) | Instanced rendering, merged geometry, `Frustum` for culling | Pinned and hoisted; do not upgrade in this phase [VERIFIED: apps/client/package.json `"three": "^0.184.0"`; `node_modules/.pnpm/three@0.184.0`; npm view three version = 0.187.0] |
| `@react-three/fiber` | 9.6.1 | `<instancedMesh>`, `useFrame` | Existing [VERIFIED: .claude/CLAUDE.md stack section] |
| `three/addons/utils/BufferGeometryUtils.js` | ships inside three 0.184.0 | `mergeGeometries` to bake multi-part props and ground quads into one geometry | Package export `"./addons/*": "./examples/jsm/*"` and `mergeGeometries` exist in the installed copy [VERIFIED: node_modules three package.json:16 and examples/jsm/utils/BufferGeometryUtils.js:133] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` | 4.1.9 | Shared + client tests | All new tests; client suite currently 21 files / 108 tests in 4.5 s [VERIFIED: ran `npx vitest run` in apps/client] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Merged vertex-coloured zone mesh | Baked CanvasTexture of the whole city | Texture memory/resolution: at 118 units wide, 16 px/unit is a 1888 px square (fine memory) but only ~16 texels per unit, blurry when zoomed (view is ~40-60 device px per unit at Pothole); 32 px/unit is 3776 px square (about 57 MB RGBA), too heavy for phones. Rejected. |
| Merged vertex-coloured zone mesh | Analytic grid classification in the fragment shader | Crisp and zero memory, but duplicates the zone geometry in GLSL (two sources of truth) and breaks for irregular lots. Rejected in favour of model-driven quads. |
| Chunk compaction culling | One InstancedMesh per (archetype, chunk) with `frustumCulled` | Simpler (three culls for you) but draw calls grow to roughly archetypes x visible chunks (estimated 60-150 at Abyss vs about 15 constant). Fallback only. |
| One merged geometry per archetype | Separate InstancedMesh per part | Multiplies draw calls and instance writes per part; rejected. |

**Installation:** none. No new packages are added by this phase; `three/addons/...` is part of the existing `three` dependency.

**Version verification:** `npm view @dimforge/rapier3d-compat version` = 0.21.0 and `npm view three version` = 0.187.0 were run this session. The repo is deliberately on three 0.184.0; the r184 source in `node_modules` was read for the facts below.

## Package Legitimacy Audit

No new external packages are installed in this phase. `three/addons/utils/BufferGeometryUtils.js` is a path inside the already-installed `three@0.184.0`; `@dimforge/rapier3d-compat@0.21.0` is already a dependency.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none added) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 CITY_PARAMS (block size, road/sidewalk widths, blocks, SEED)      PROP_RULES (per zone kind)   MANIFEST (PropDef + parts)
        │                                                                │                              │
        └─────────────► generateCity()   [@gape/shared, pure, seeded] ◄───┴──────────────────────────────┘
                              │
                 ┌────────────┼──────────────────────────────┐
                 ▼            ▼                              ▼
        zones[] (rect+kind)   props[] (uid,defId,pos,yaw,    chunks[] (box + uid range),
        partition of bounds    zoneId, chunk, variant)        spawns[], bounds
                 │            │                              │
   ┌─────────────┘            │                              └──────────────┐
   ▼                          ▼                                             ▼
 CLIENT SCENE                CLIENT PHYSICS (Rapier)                 CLIENT CULLING / ACTIVE SET
 buildGroundGeometry()       createPropBodies(): 1 body per prop,    camera Frustum x chunk boxes -> visible chunks
  zones -> quads + marks     collider parts from def.parts           hole disc x chunk rects -> near chunks
  -> ONE merged geometry     (cuboid/cylinder/cone/ball)             Props.tsx: write only visible chunks' matrices
  shared hole shader         bodies created asleep (settleSleep)     world.ts loops: visit awake ∪ pit ∪ near chunks
 (vertex colour, cutout)     per frame: updatePhases -> step ->      (everything else is provably unchanged)
                             syncPoses -> scoreFallen -> retire
                                   │
                                   ▼
                          poses Float32Array (uid*7) -> Props.tsx -> instanceMatrix (+ instanceColor)
```

### Recommended Project Structure

```
packages/shared/src/city/
├── types.ts          # Zone, ZoneKind, CityParams, CityModel, PlacedProp (extended), Chunk
├── zones.ts          # buildZones(params): exact rectangle partition (grid arithmetic only)
├── blockUses.ts      # assign each block a use (lots/park/plaza) from the seeded rng
├── slots.ts          # slot patterns: edgeLine(), scatter(), fillLots() (pure geometry)
├── rules.ts          # PropRule type + helper to look rules up by zone kind (data lives client-side)
├── footprint.ts      # footprintBox(def, yaw), overlaps(), insideRect(), circumscribedRadius()
├── generate.ts       # generateCity(params, manifest, rules): orchestrates, assigns uids by chunk
└── index.ts
packages/shared/src/__tests__/city*.test.ts
apps/client/src/content/
├── manifest.ts       # PropDef list (extended: parts, halfDepth, class 'tower')
├── city.ts           # CITY_PARAMS, CITY_SEED, PROP_RULES, export const CITY = generateCity(...)
apps/client/src/scene/
├── groundGeometry.ts # buildGroundGeometry(city): merged zones + marks + kerbs + outside ring
├── propGeometry.ts   # geometryFor(def): merge parts with vertex colours
├── propCulling.ts    # visibleChunks(camera, chunks) + compaction helpers (pure, testable)
```

`PLAY_BOUNDS` (client `holeState.ts`) becomes `CITY.bounds`; `GROUND_HALF_EXTENT` (shared `physicsConfig.ts`) is replaced by a value derived from the bounds (see Pitfall 1). Keep `content/city.ts` free of any import from `holeState.ts` or `propsRuntime.ts` to avoid an import cycle (`holeState` will import `CITY`).

### Pattern 1: Zone partition by exact grid arithmetic

**What:** Build zones from integer-or-half-unit grid numbers so that adjacency and coverage tests are exact (no float tolerance). Roads are vertical full-length strips plus horizontal segments *between* them (so intersections are separate `road` rectangles with `intersection: true`), then each block is a sidewalk ring (4 rects) around an interior that is subdivided into 2×2 lots or kept whole as a park/plaza.

**Layout sizing (decided numbers for the planner to start from; all constants live in `CITY_PARAMS`):**

Formula: `width = blocks*B + (blocks+1)*R` with an outer ring road included, `half = width/2`, block `i` spans `[-half + R + i*(B+R), -half + R + i*(B+R) + B]`. With an even block count the central road sits exactly at the origin, so the hole starts on the central intersection.

| Param | Recommended | Reason |
|-------|-------------|--------|
| blocks | 4×4 | Locked ("roughly 4×4") |
| B (block incl. sidewalk) | 22 | interior 22-2*3 = 16, so 2×2 lots of 8×8 |
| S (sidewalk width) | 3 | A row of lamps/benches plus walkway; Pothole hole diameter is 3.0 |
| R (road width) | 6 | Car width 1.5 parked on both edges leaves a 3.0 lane; the hole does not collide with resting props, so lane width is a look matter only |
| width / half | 4*22 + 5*6 = 118 / 59 | about 4.1× the old 72×72 area, at the old prop density (0.05/u²) about 700-1000 props |
| lot | 8×8 | A tower footprint is at most 5.2×5.2 (see §Archetype budget), leaving ≥1.4 margin per side |

Mechanics check (all from in-repo constants): hole speed at each stage is `HOLE_SPEED * (r/1.5)^0.7` = 12.0 / 14.7 / 18.1 / 23.0 / 28.6 u/s for radii 1.5 / 2.0 / 2.7 / 3.8 / 5.2, and the short-side view is 18.0 / 22.0 / 27.2 / 34.5 / 43.0 u (computed from `viewUnitsForRadius`, same exponent), so crossing the map takes about 7.3 screens at every stage, up from about 4 screens at the old 72 width, and the visible ground area is about 984 u² at Pothole and 5609 u² at Abyss (portrait phone estimate) against a 13924 u² map. Do not go above about 130 wide without re-checking the early-game pace (the first benchmark is 30 points inside a 60 s clock).

[VERIFIED: apps/client/src/holeState.ts:37-47 `export const PLAY_BOUNDS: Bounds = { halfW: 36, halfH: 36 };`, `export const HOLE_SPEED = 12;`, `export const SPEED_EXPONENT = 0.7;` and apps/client/src/scene/cameraConfig.ts:9-15 `VIEW_UNITS_SHORT_SIDE = 18`, `VIEW_RADIUS_REF = 1.5`, `VIEW_EXPONENT = 0.7`; speeds and areas computed by script this session]

**Example (small pure functions, each under the 20-line gate):**

```typescript
// packages/shared/src/city/zones.ts — sketch, not final code
export type ZoneKind = 'road' | 'sidewalk' | 'lot' | 'park' | 'plaza';
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface Zone { id: number; kind: ZoneKind; rect: Rect; block?: number; axis?: 'x' | 'z'; intersection?: boolean }

const rect = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });

/** Block i's start along one axis for a layout with an outer ring road. */
export function blockStart(p: CityParams, i: number): number {
  return -halfExtent(p) + p.road + i * (p.block + p.road);
}

/** Sidewalk ring of one block as four non-overlapping rects (N and S full width, W and E between them). */
export function sidewalkRing(b: Rect, s: number): Rect[] {
  return [
    rect(b.x0, b.z0, b.x1, b.z0 + s),
    rect(b.x0, b.z1 - s, b.x1, b.z1),
    rect(b.x0, b.z0 + s, b.x0 + s, b.z1 - s),
    rect(b.x1 - s, b.z0 + s, b.x1, b.z1 - s),
  ];
}
```

Tests are exact because every coordinate is a sum of integers or halves: pairwise rect intersection area must be 0 and the sum of rect areas must equal `width*width`. Add a point-lookup test (10k seeded random points each fall in exactly one zone, using half-open `[x0,x1) × [z0,z1)` so an edge belongs to one rect only).

### Pattern 2: Rule table, slot patterns, and the three-step placement pipeline

**What:** Placement is data. A `PropRule` says: for zone kind K, place archetype D using pattern P with target density N. Patterns are pure geometry generators over a rect; the generator then filters candidates for footprint containment and overlap.

```typescript
// shape of the data (client content/city.ts); patterns live in shared slots.ts
type Pattern =
  | { kind: 'edgeLine'; inset: number; spacing: number }   // along zone edges (sidewalk lamps, road-edge cars)
  | { kind: 'scatter'; perUnitArea: number }               // litter, cones, pebbles on roads/plazas/parks
  | { kind: 'grid'; spacing: number }                      // trees in parks
  | { kind: 'fillLot' };                                   // one building centred in a lot
interface PropRule { zone: ZoneKind; defId: string; pattern: Pattern; weight: number; yaw: 'axis' | 'free' }
```

Pipeline (each step a small function): (1) `slotsFor(zone, rule, rng)` produces candidate poses; (2) keep a candidate only if its footprint box lies fully inside the zone rect (shrunk by a margin) **and** does not overlap any earlier placed footprint plus `PLACE_GAP`; (3) assign uids **after sorting by chunk index**, so each chunk owns a contiguous uid range (needed for culling and the active set).

Rules of thumb that make the tests trivial and the result believable:
- `yaw: 'axis'` for non-round props (cars, benches, buildings, crates): rotation is a multiple of π/2 aligned with the zone axis, so the footprint box is an exact AABB. `yaw: 'free'` only for circular footprints (cans, cones, pebbles, trees), where rotation does not change the circle. This lets non-overlap and containment be exact AABB/circle tests with no conservative padding.
- Cars: `edgeLine` along road rects, inset = half car width + 0.2, spacing = car length + 0.7, skipped inside rects flagged `intersection`. Do not fill every slot (fill about 30-35%) so lanes and gaps read as a street.
- Keep the gap between props in a line ≥ 0.2 so neighbouring sleeping bodies are not in contact (touching bodies share a simulation island and wake together; Phase 2 used `PLACE_GAP = 0.1`).
- Keep the origin clear: the existing `SPAWN_CLEAR_RADIUS = 2` rule still applies (start is the central intersection).
- Determinism: one `mulberry32(seed)` stream consumed in a fixed order (zones in id order, rules in table order). Reuse the existing `mulberry32` export.

[VERIFIED: packages/shared/src/layout.ts:26-30 `export const PLACE_TRIES = 40;`, `export const PLACE_GAP = 0.1;`, `export const SPAWN_CLEAR_RADIUS = 2;` and `mulberry32(seed: number): () => number` at layout.ts:38]

**Test properties (run over a sweep of seeds 1..20 so they are generator properties, not one lucky seed):** every prop footprint ⊂ a zone whose kind is in the rule's allowed set; no two footprints overlap (gap included); no footprint intersects a `lot` building footprint unless it is that building; cars only in non-intersection road rects with yaw along the road axis; lamps/benches/bins/hydrants/signs only in sidewalk; trees only in park; buildings only in lot; every prop's rest pose has `lowestY = 0`.

### Pattern 3: Extend `PropDef` for rectangles and parts, keep the hull rule

**What:** Phase 2's gating math (nextPhase, scoreDepth, wobble lever, class check, `lowestPointY`) works from one primitive's `BodyDims`. Keep that as the **hull**, and add optional detail:

```typescript
// shared manifest.ts additions (all optional so Phase 2 defs and tests are unchanged)
export type PropShape = 'box' | 'cylinder' | 'cone' | 'sphere';          // 'sphere' optional, for crowns and bushes
export interface PropPart {
  shape: PropShape;
  halfX: number; halfZ?: number; height: number;   // halfZ defaults to halfX; for cylinder/cone/sphere halfX is the radius
  offset: { x: number; y: number; z: number };     // from the body origin (hull centre)
  color: string;
  collider?: boolean;                               // default true; false = visual only (roof band, windows)
}
export interface PropDef { /* existing fields */ halfDepth?: number; parts?: PropPart[]; }
```

- **Hull** = the existing fields: `shape`, `footprintRadius` (half width along local x), `halfDepth` (half length along local z, defaults to `footprintRadius`), `height`. The hull must enclose every part; a unit test asserts it (hull box ⊇ all part boxes). The hull is what `stageAllows`, `nextPhase`, `scoreDepth`, `wobbleLever`, `placementRadius` and the tuning test use.
- **Body origin = hull centre** (height/2 at rest, as `seedPoses` already does), so `translation().y == height/2` at rest still holds and existing pose/drift tests keep working.
- **Colliders:** one Rapier collider per part with `collider !== false`, each `setTranslation(offset)` relative to the body (the ring in `holeBody.ts` already attaches 32 colliders to one body, so this pattern is proven in this codebase). All parts get the class `CLASS_MATERIAL`.
- **Exact lowest point:** replace the single-primitive `lowestPointY(dims, y, q)` with a min over parts, each using its own centre `y + (R10*ox + R11*oy + R12*oz)`. Do **not** use the hull as a stand-in: in `nextPhase` a pit prop returns to rest only when `lowestY >= -GROUND_EPS`, and a hull that is wider than the real shape reports "below ground" while the prop is really above it, which keeps the prop in `pit` (ground collision off) and lets it fall through the ground outside the opening until the 4 s `PIT_TIMEOUT` retires it *and awards its points*. Single-part props reduce to today's formulas, so existing `swallowRules.test.ts` expectations stay valid.
- **Rectangular box lowest point:** the current code uses `halfWidth` for both horizontal axes; it becomes `|r10|*halfWidth + |r11|*halfHeight + |r12|*halfDepth`.

[VERIFIED: packages/shared/src/swallowRules.ts:32-37 `function lowestOfBox(d: BodyDims, y: number, q: Quat): number { ... return y - (Math.abs(r10) * d.halfWidth + Math.abs(r11) * d.halfHeight + Math.abs(r12) * d.halfWidth);` and swallowRules.ts:70-74 `nextPhase`: `const clear = i.dist > i.holeRadius + LEAVE_MARGIN; return clear && i.lowestY >= -GROUND_EPS ? 'rest' : 'pit';`]

**Extract one shared `circumscribedRadius(def)`** (hull circumradius: `hypot(footprintRadius, halfDepth)` for box, radius otherwise). Today it exists twice: `placementRadius` in layout.ts and a local `circumscribed` in `stageTuning.test.ts`; both would otherwise diverge once rectangles exist.

### Pattern 4: Render zones as one merged vertex-coloured mesh in the existing hole shader

**What:** `buildGroundGeometry(city)` returns one `BufferGeometry` with a per-vertex `aColor` attribute: one quad per zone at y = 0 (zones partition the area, so there is no overlap and no z-fighting), plus four border quads for the outside-the-map ring in the existing ground colour, plus thin marks above: lane dashes (y = 0.012), kerb edge strips (y = 0.008). Total: roughly 130 zone quads + 4 outside quads + about 300 dashes ≈ 2000 vertices, one draw call.

Shader change is minimal: add `attribute vec3 aColor; varying vec3 vColor;` to the vertex shader, and in the fragment shader replace `uGroundColor` with `vColor` in the line `vec3 ground = mix(uGroundColor, uGroundColor + 0.06, gridFactor(vWorldXZ));`. The hole interior (`hole`), rim band, pulse and tone-mapping chunks are untouched, so the cut-out works on every zone by construction. The existing `holeShader.test.ts` checks (smoothstep edge order, rim ramp string, rim colour, pulse brighten string) keep passing if those lines are not edited.

Rules:
- Build colours with `new Color(hex)` and write `r,g,b` into the attribute: three converts hex to the linear working space (`ColorManagement` working space is linear sRGB), and the shader's `colorspace_fragment` encodes back. Writing raw `hex/255` would render washed out.
- Marks sit above the plane by 0.008-0.012 world units, below the rim lip mesh at y = 0.02 (`mesh.position.set(holeState.pos.x, 0.02, holeState.pos.z)`). With the camera `near=0.1 far=200` (a 16-bit depth buffer resolves about 0.003 at that range, an assumption for old phones), that is a 3-4× margin; narrowing near/far (for example 5 to 100, valid because the camera sits about 36 units from the focus) is an optional safety margin.
- Keep the ground collider as is (single cuboid); zones are not colliders (locked).
- Drop or keep the faint world grid: on varied zones it is noise; the planner/UI audit decides. Do not edit the rim lines.

[VERIFIED: apps/client/src/scene/holeShader.ts:37 `vec3 ground = mix(uGroundColor, uGroundColor + 0.06, gridFactor(vWorldXZ));` and Hole.tsx:26 `mesh.position.set(holeState.pos.x, 0.02, holeState.pos.z);`, Ground.tsx:10 `const SIZE = (Math.max(PLAY_BOUNDS.halfW, PLAY_BOUNDS.halfH) + GROUND_MARGIN) * 2;`; `GROUND_MARGIN` evaluates to 72 (computed from `viewReach` with the cameraConfig constants this session), so the ground mesh must still extend to `bounds + 72`; keep the border ring quads out to that distance]

**Rim visibility on the new palette (UI-SPEC rule: rim must stay clearly visible on every zone).** Contrast ratio (WCAG relative luminance) of the rim colour `#e7d9a8` against each UI-SPEC zone colour, computed this session: asphalt 7.47, kerb 1.80, lot 2.44, park 2.17, plaza 1.50, **sidewalk 1.23, park path 1.16, parking lines 1.23, lane marks 1.00**, hole interior 12.85, old ground 3.55. On sidewalks the rim's outer edge nearly vanishes (the dark hole interior still reads, but the outline does not). Recommended fix, cheap and testable: add a thin dark outline just outside the rim band in the shader (using the existing `uHoleColor`), and add a pure unit test that every palette colour has contrast ≥ 3 against either the rim or the outline colour. Also note R3F's default ACES tone mapping shifts all palette hexes (the UI-SPEC says "checked by eye"), so this is a by-eye item on a phone too.

### Pattern 5: Instanced props with parts baked into one geometry, per-instance tint, and chunk compaction

**Geometry:** `geometryFor(def)` builds each part (Box/Cylinder/Cone/Sphere geometry), translates it by `offset`, writes a per-vertex `color` attribute from `part.color`, and calls `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js`. Result: **one draw call per archetype regardless of part count** (`meshLambertMaterial` with `vertexColors: true`, base colour white). `mergeGeometries` requires identical attribute sets, so give every part a `color` attribute and make all parts either indexed or non-indexed (BoxGeometry, CylinderGeometry, ConeGeometry and SphereGeometry are all indexed). Test: merged vertex count equals the sum of parts, and the merged bounding box matches the hull.

**Per-instance variety:** building body colours vary (UI-SPEC lists four) with a darker roof band. Use vertex colour for the fixed parts (roof band darker grey, body white) and `instanceColor` (`mesh.setColorAt`) for the per-building tint, with a deterministic `variant` index on each `PlacedProp` from the generator rng. Do not make separate archetype ids per tint (draw calls multiply).

**Culling facts from the installed r184 source:**
- `InstancedMesh.computeBoundingSphere()` loops over all `count` instances and is only computed lazily once (`if ( object.boundingSphere === null ) object.computeBoundingSphere();` inside `Frustum.intersectsObject`); it is **not** recomputed when matrices change, so a single `frustumCulled` mesh over moving props has a stale sphere. That is why the current code sets `frustumCulled={false}` [VERIFIED: three@0.184.0 src/objects/InstancedMesh.js:160-190 and src/math/Frustum.js:148-152; apps/client/src/scene/Props.tsx:40 `frustumCulled={false}`].
- `BufferAttribute.addUpdateRange(start, count)` and `clearUpdateRanges()` exist in r184 for partial GPU upload [VERIFIED: three@0.184.0 src/core/BufferAttribute.js:181,190].

**Recommended culling design (constant draw calls):** keep one `InstancedMesh` per archetype. The generator assigns each prop a `chunk` (a grid of half-block chunks, about 14 units, so about 8×8 = 64 chunks, each with a tight 3D `Box3` including max prop height) and uids are contiguous per chunk. Each frame (or when the camera moved or `poseState.version` changed) `Props.tsx` computes the visible chunk set with `new Frustum().setFromProjectionMatrix(projection × viewInverse)` and `frustum.intersectsBox(chunkBox)`, writes matrices **only for live props in visible chunks** into the archetype buffer, sets `mesh.count` to the number written, and uploads `addUpdateRange(0, count*16)`. Use `viewReach(radius)` (already tested in `cameraConfig.test.ts`) only for the physics active set, not for drawing: it is an axis-aligned half-extent bound (26 units at Pothole against a true visible area of about 984 u²), too loose to cull much by itself.

How much this saves: vertex work is negligible either way (roughly 1000 instances × a few dozen vertices), so culling is about **CPU matrix composition and the instance-buffer upload**: at Pothole only the 5-9 visible chunks of 64 are written, an order of magnitude fewer than writing all 1000 every time any body is awake. The fallback (per-(archetype, chunk) meshes with a manually set static `boundingSphere` and `frustumCulled = true`) works with zero custom visibility code but costs more draw calls at Abyss; use it only if compaction proves fiddly. Both are testable headlessly: `Frustum`, `OrthographicCamera` and `Box3` run in Node without a GL context.

### Pattern 6: Active-set filter for the per-frame physics loops (the key PHY-03 change)

**Measured baseline** (temporary vitest, real `stepPhysics`, props ×4 → 1040 bodies, Node 22.23.5, Intel Xeon 2.1 GHz, 4 vCPU; the temp file was deleted afterwards):

| Loop (1040 bodies, hole far from most) | Cost per frame |
|---|---|
| `updatePhases` (translation + rotation + lowestPointY for every body) | 0.310 ms |
| `retireAll` (`retireLost` for every non-gone prop) | 0.295 ms |
| `syncPoses` (`isEnabled` + `isSleeping` per body) | 0.031 ms |
| `scoreFallen` | 0.019 ms |
| `physicsStats()` (DEV readout, 2 Hz only) | 0.211 ms |
| `stepPhysics` total idle / hole sweeping with 36 awake | 1.49-1.56 ms / 1.75-1.99 ms |

The raw engine, measured separately: `world.step()` with 1000 sleeping cuboids is about 0.2 ms, with a second collider per body 0.37 ms, with 2000 bodies 0.49 ms. So the loops that call `translation()` and `rotation()` (each allocates a vector/quaternion object) cost more than the physics. Mid-range phone is likely 3-6× slower than this desktop [ASSUMED], i.e. several ms of a 16.7 ms frame, which is the exact PHY-03 risk.

**Fix:** in `updatePhases` and `retireAll` skip a prop when it is provably unchanged: `phase === 'rest'` and not awake (`pb.awake[uid] === 0`, already maintained by `syncPoses`) and `wobbleT[uid] === 0` and its distance from the hole, read from the **pose buffer** (`poses[uid*7]`, `poses[uid*7+2]`, no engine call), exceeds `holeRadius + maxHullRadius + margin`. Micro-benchmark of exactly this skip loop over 1040 props: 0.0022 ms per frame, visiting 9 props [VERIFIED: measured, /tmp scratch script]. Iterate by chunk uid ranges around the hole when you want to avoid even that loop. Edge cases that must have tests:
- A prop that was resisting (`wobbleT > 0`) must still be visited until its clock is reset, or a stale clock makes the next approach not kick at once.
- A sleeping prop woken by contact with another awake body is awake at the *next* frame's `syncPoses`, and is visited from then on.
- `pit` props are always visited; `gone` props never.

Related small items: `allPropsGone()` → `remaining()` iterates the whole `propPhases` Map every frame; replace with a counter maintained in `markGone` and `resetProps` (single choke points). `physicsStats()` is only called by the DEV readout and tests; keep it out of the frame loop.

### Anti-Patterns to Avoid

- **One giant `generateCity` function:** fails the shared lint gate (20 lines, 15 statements) and cannot be unit-tested piecewise.
- **Reading zone geometry in two places (TS and GLSL):** any hand-written GLSL mirror of the zone layout will drift; draw from the model.
- **Using the hull for `lowestPointY` on compound props:** see Pattern 3 (props fall through the ground).
- **Separate InstancedMesh per part or per tint:** multiplies draw calls; bake parts and use `instanceColor`.
- **Colliders for zones/kerbs:** locked out; also each extra static collider is more broad-phase entries for nothing.
- **Re-creating bodies to "cull":** locked ("keep bodies asleep, cull meshes; disable bodies only if the budget test demands it").
- **Floating-point equality tests on zones:** use half-open integer-grid coordinates so the tests are exact.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Merging multi-part prop meshes | Custom vertex concatenation | `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js` | Handles index/attribute offsets; present in r184 [VERIFIED: examples/jsm/utils/BufferGeometryUtils.js:133] |
| Frustum visibility for chunks | Custom plane maths | `THREE.Frustum.setFromProjectionMatrix` + `intersectsBox` | Exact for the ortho camera including heights; runs headless |
| Seeded randomness | New PRNG | Existing `mulberry32` in `layout.ts` | Already deterministic and tested |
| Sleeping / wake-on-contact | Manual wake logic | Rapier island sleeping (default `canSleep` true) | Measured: bodies sleep about 1.45 s after an impulse hop; CCD is off by default [VERIFIED: measured, `isCcdEnabled()` false; `RigidBodyDesc.dynamic().canSleep` true] |
| Hole cut-out on every surface | Per-zone clipping/stencil | The existing fragment shader with `vColor` | Cut-out is purely a function of world xz and the hole uniforms |
| Rect overlap / containment | Ad-hoc float comparisons | Small tested helpers in `city/footprint.ts` on grid-snapped numbers | One source for generator and tests |

**Key insight:** every hard physical behaviour (rest, tip, rim catch, gating) is already solved by Phase 2 rules that depend only on a single "hull" per prop. Phase 3 should widen the data (rect footprint, parts) without touching those rules, and spend its engineering budget on the placement model and on removing O(N) per-frame JS work.

## Common Pitfalls

### Pitfall 1: Props fall off the world (ground slab and bounds are hard-coded)
**What goes wrong:** Props placed beyond ±48 drop through the void; walls at the old bounds trap or miss them.
**Why it happens:** `GROUND_HALF_EXTENT = 48` in `packages/shared/src/physicsConfig.ts:45` (`export const GROUND_HALF_EXTENT = 48;`) and `PLAY_BOUNDS = { halfW: 36, halfH: 36 }`; `addGround` builds `R.ColliderDesc.cuboid(GROUND_HALF_EXTENT, 0.5, GROUND_HALF_EXTENT)` and `addWalls` reads `PLAY_BOUNDS` [VERIFIED: apps/client/src/physics/worldStatic.ts:17 and 32-34].
**How to avoid:** Derive both from `CITY.bounds` (ground half extent = max(half) + `WALL_MARGIN` + wall thickness + a few units; use a client-side value, or move the constant into a function of bounds). Add a test: every placed prop's pose lies within the ground slab, and the slab covers the walls.
**Warning signs:** Props at one map edge missing after a few seconds; `retireLost` scoring props never touched.

### Pitfall 2: Non-square and compound props break the Phase 2 math silently
**What goes wrong:** A car modelled as a square box has the wrong circumradius, wrong collider and wrong render; a tree's crown rim can be lower than the hull estimate says.
**Why it happens:** `PropShape` is `'box' | 'cylinder' | 'cone'`, `colliderDesc` gives `cuboid(halfWidth, halfHeight, halfWidth)`, `BodyDims` has one `halfWidth` [VERIFIED: packages/shared/src/manifest.ts:2 `export type PropShape = 'box' | 'cylinder' | 'cone';` and apps/client/src/physics/propBodies.ts:47 `R.ColliderDesc.cuboid(d.halfWidth, d.halfHeight, d.halfWidth)`].
**How to avoid:** Pattern 3, with `lowestPointY` min-over-parts and unit tests for tipped single-part vs two-part props.
**Warning signs:** A tipped prop that never leaves `pit`; `physicsRest` "asleep and in place" drift above 0.01 (overlapping colliders push apart).

### Pitfall 3: The 1.4× opening rule blocks big buildings
**What goes wrong:** The Phase 2 tuning test requires every stage's opening to be at least 1.4× the circumscribed radius of every class it allows. Abyss allows every class (`maxClassRank: Number.POSITIVE_INFINITY`), so a tower must have circumradius ≤ 5.2/1.4 = 3.71, which is a 5.2 × 5.2 footprint; Crater (3.8) caps `huge` at circumradius 2.71, a 3.8 × 3.8 footprint; Sinkhole (2.7) caps `large` at 1.93; Manhole (2.0) caps `medium` at 1.43; Pothole caps `small` at 1.07 [VERIFIED: packages/shared/src/stages.ts:17-21 `{ index: 0, name: 'pothole', threshold: 0, radius: 1.5, maxClassRank: 0 },` … `{ index: 4, name: 'abyss', threshold: 380, radius: 5.2, maxClassRank: Number.POSITIVE_INFINITY },`; stageTuning.test.ts:44 `expect(s.radius).toBeGreaterThanOrEqual(1.4 * circumscribed(def));`].
**How to avoid:** Size archetypes to these caps (table below); toy-scale cars (3.0 × 1.5) and towers (≤ 5.2 × 5.2, height 9-14) are consistent with the existing scale (lamp 3.2 tall, kiosk 3.6 wide). Do not weaken the 1.4× margin: it is what lets props reliably drop in, not just fit. If a larger set piece is wanted, that is a rule change for the planner to decide explicitly, not something to slip into the manifest.
**Warning signs:** `stageTuning` failing on the new class only.

### Pitfall 4: Tall buildings hide the hole in the iso view
**What goes wrong:** The camera sits at offset (18, 26, 18) looking at the hole (elevation about 45.5°); a 12-unit tower hides roughly 12 units of ground behind it, which can hide the hole itself.
**Why it happens:** Standard ortho iso occlusion; buildings are the first props taller than the camera lag.
**How to avoid:** Keep tower height ≤ about 10-12 for the first pass, render the rim lip mesh with `depthTest: false` (and a later `renderOrder`) so the rim always shows, and treat "can the player see the hole behind a tower" as a human-verify item. A fade of props within the hole's neighbourhood is a later option [ASSUMED].
**Warning signs:** The player reports "I lost my hole" next to buildings.

### Pitfall 5: Hard-coded counts and `byIsolation` assumptions in existing tests
**What goes wrong:** Many Phase 2 tests assert `260` (`physicsRest.test.ts:102`, `physicsHole.test.ts:20,49`, `reset.test.ts:48,103,110,112`, `manifest.test.ts:17-19`) and pick props with `byIsolation('crate'|'pebble'|'cone'|'lamp')`, which assume every id exists and some placed props are well isolated [VERIFIED: grep this session].
**How to avoid:** Keep the six existing archetype ids (pebble, cone, bin, lamp, crate, kiosk) with their current sizes so Phase 2 tests keep their meaning; replace the literal 260 with `placedProps.length`; make sure at least a few of each of those archetypes sit with open ground around them (rules should leave one clear slot per archetype; `byIsolation` picks the most isolated). `spawnCount`/`maxInstances` stop being authoritative: derive instance buffer sizes from the generated list (Props.tsx uses `def.maxInstances`, `propsRuntime` groups by def).
**Warning signs:** Mass test failures that look like physics regressions but are count/isolation assumptions.

### Pitfall 6: Initial and reset steps wake every body
**What goes wrong:** `settleSleep` steps the world once and then sleeps every body; modified bodies wake on the next step. With 1000 bodies the first step measured 78 ms cold (10 ms once JIT-warm) and a full reset-then-step 8 ms; on a phone this is a visible Play Again hitch (UI-05 is Phase 5, but do not regress). Measured: modifying only 20 bodies then stepping cost 1.9 ms vs 8.1 ms for all 1000 [VERIFIED: measured, Node, scratch scripts].
**How to avoid:** In `resetPropBodies`, only reset bodies that actually moved or were disabled (track a dirty flag from `syncPoses`/`markGone`), then step and sleep only those. `RigidBodyDesc.setSleeping(true)` exists, but in a measured run all 1000 bodies were awake after the first step regardless, so the step-then-sleep approach in `world.ts` stays.
**Warning signs:** `initMs` and Play Again take much longer than at 260 props.

### Pitfall 7: Z-fighting and hole-rim clashes on the ground
**What goes wrong:** Coplanar zone quads, lane marks and kerbs flicker; marks collide with the rim lip at y = 0.02.
**How to avoid:** Zones partition the area (no overlaps), marks at 0.008-0.012, lip stays at 0.02, and test the geometry builder for distinct y layers.

### Pitfall 8: Rim contrast on light zones
See Pattern 4: sidewalk contrast 1.23, lane marks 1.00 against the rim colour. Add a dark outline and a palette contrast test.

### Pitfall 9: Shared changes are invisible to the client until rebuilt
The client imports `@gape/shared` from `dist/` (`"main": "./dist/index.js"`). Run `pnpm --filter @gape/shared build` (or use `turbo`, which does) before client typecheck/tests; stale `dist` produces confusing "export not found" errors.

### Pitfall 10: Contact islands in dense plazas
Props with a gap under the contact prediction distance share an island and wake together. Use gaps ≥ 0.2 in lines and `PLACE_GAP`-or-more between scatter items; the "whole map asleep after 120 idle frames" test (`physicsRest.test.ts:18-23`) stays as the regression guard.

## Archetype budget (starting values for the planner; all satisfy the 1.4× rule)

Opening radius allows circumradius ≤ opening/1.4: Pothole 1.07, Manhole 1.43, Sinkhole 1.93, Crater 2.71, Abyss 3.71.

| Class | Archetype (shape / parts) | Footprint (half x, half z) | Height | Circumradius | Points | Zone |
|-------|---------------------------|---------------------------|--------|--------------|--------|------|
| small | pebble (box, existing) | 0.35, 0.35 | 0.4 | 0.49 | 1 | road, plaza, park |
| small | cone (existing, traffic cone) | r 0.4 | 1.0 | 0.40 | 2 | road, plaza |
| small | can (cylinder) | r 0.15 | 0.35 | 0.15 | 1 | sidewalk, park |
| small | litter bag (cylinder) | r 0.45 | 0.5 | 0.45 | 1 | sidewalk, plaza |
| medium | bin (cylinder, existing) | r 0.55 | 1.1 | 0.55 | 4 | sidewalk, park |
| medium | lamp (cylinder, existing) | r 0.25 | 3.2 | 0.25 | 6 | sidewalk |
| medium | hydrant (cylinder + cap) | r 0.3 | 0.9 | 0.30 | 4 | sidewalk |
| medium | bench (box) | 0.9, 0.35 | 0.8 | 0.97 | 5 | sidewalk, park |
| medium | sign (cylinder pole + plate part) | r 0.3 | 2.6 | 0.30 | 5 | sidewalk |
| large | crate (box, existing) | 1.0, 1.0 | 1.8 | 1.41 | 12 | plaza |
| large | car (box + cabin part) | 1.5, 0.75 | 1.4 | 1.68 | 14 | road edge |
| large | tree (cylinder trunk + sphere/cone crown) | r 1.4 | 4.0 | 1.40 | 12 | park, sidewalk |
| huge | kiosk (box, existing) | 1.8, 1.8 | 3.0 | 2.55 | 25 | plaza |
| huge | bus / van (box + cabin) | 2.4, 0.95 | 2.2 | 2.58 | 30 | road edge |
| huge | small building (box + roof band) | 1.8, 1.8 | 5.0 | 2.55 | 28 | lot |
| huge | big tree | r 2.4 | 6.0 | 2.40 | 28 | park |
| tower (new class) | tall building (box + roof band, 4 tints) | 2.5, 2.5 | 9-12 | 3.54 | 60 | lot |

`tower` is added at the end of `CLASS_ORDER` (currently `['small', 'medium', 'large', 'huge']`); only Abyss (`maxClassRank` infinity) allows it, and `CLASS_MATERIAL` is typed `Record<PropClass, ClassMaterial>`, so the compiler lists every place that must learn the new class [VERIFIED: packages/shared/src/stages.ts:25 `export const CLASS_ORDER: readonly PropClass[] = ['small', 'medium', 'large', 'huge'];` and physicsConfig.ts:68 `export const CLASS_MATERIAL: Record<PropClass, ClassMaterial> = {`]. Give `tower` the huge material or heavier (density 1.5-1.8, friction 0.8, restitution 0.02).

Feasibility arithmetic for the recommended layout (118 wide, 16 blocks): sidewalk ring centreline ≈ 76 u per block (about 1216 u total) → about 500 slots at 2.4 spacing, fill about 40% ≈ 200 sidewalk props; road edges: 10 road lines × 2 edges × (118 - 5×6 intersections)/3.7 ≈ 24 slots each ≈ 480 car slots, fill about 30% ≈ 140 cars/vans; 64 lots (8×8) → about 45 buildings (30 small, 15 towers), the rest parks (trees on a grid of 4, benches, litter) and plazas (crates, kiosks, cones); scatter litter on roads and plazas for the small class. Total about 700-1000 props, consistent with the old density of 0.05 props/u² × 13924 u² ≈ 700. These are estimates from rectangle arithmetic, not from a run of the real generator; the first generator task should report real counts per class.

## Rebalancing against the stage table and benchmark curve

Constants [VERIFIED: packages/shared/src/round.ts:16-21 `openingTime: 60, firstBenchmark: 30, benchmarkMultiplier: 1.3, extension: 20` and stages.ts:17-21 thresholds `0/24/90/200/380`, radii `1.5/2.0/2.7/3.8/5.2`]. `benchmarkAt(n) = round(30 × 1.3^n)`: 30, 39, 51, 66, 86, 111, 145, 188, 245, 318, 414 (n=10), 699 (n=12), 909 (n=13), 1181 (n=14), 1996 (n=16) [VERIFIED: computed with the formula this session].

Keep thresholds and radii unchanged (Phase 2 was tuned and phone-playtested against them; the 13th benchmark is far beyond them). Changes to make:
1. **Counts come from the generator, not `spawnCount`.** `stageTuning.test.ts` currently computes `total = Σ points × spawnCount`; switch it to count placed props per def from the generated city. Keep the existing assertions (reachability: allowed total − threshold ≥ 2 × gap to the next threshold; last threshold within `benchmarkAt(10)` and within total points; every class allowed at some stage; 1.4× opening rule) and add the new ones below.
2. **Points scale with the area, not the stage table.** The old map offered 0.2026 points/u² (1050 points / 5184 u²: small 220, medium 340, large 240, huge 250). Keep that per-class ratio when the map grows ≈ 4×: the totals should be about 4× (≈ 4200 points) so the points a player can sweep per second stay about the same. Perfect-coverage rate at Pothole is about 12 u/s × 3 u wide × 0.042 points/u² (small class) ≈ 1.5 points/s, so reaching 24 for Manhole takes at best 16 s and realistically 30-45 s; a thinner small-class density than 0.04 points/u² risks starving the opening, a denser one trivialises it.
3. **New assertions:** (a) per stage s < 4, at least M props of rank s+1 exist ("something bigger to aim for"); (b) per stage, at least K swallowable-at-stage props lie within a fixed radius of the start and **in every 2×2-block quadrant** (no dead zones); (c) every stage's allowed classes carry ≥ the Phase 2 2× gap margin; (d) total points ≥ `benchmarkAt(13)` (raise from the Phase 2 12th); (e) `tower` count > 0 and every tower circumradius ≤ opening(Abyss)/1.4; (f) `allPropsGone()` can still trigger "City cleared!" in a unit test by marking every prop gone, but no one expects a player to clear 1000 props.
4. **Do not retune the round clock.** At the larger area and hole speeds (12-28.6 u/s) the throughput at later stages far exceeds the benchmark curve, so pacing is limited by time-to-reach, not by supply.

## Performance (PHY-03): budget test and DEV readout

**Measured engine numbers** (Rapier 0.21.0 via `RAPIER.version()`, Node 22.23.5, desktop Xeon 2.1 GHz, all bodies cuboid/cylinder/cone on a 144×144 slab; scratch scripts in /tmp, not committed):

| Scenario | Result |
|---|---|
| 260 / 600 / 1000 / 1500 / 2000 sleeping bodies, idle `world.step()` | 0.23 / 0.16 / 0.21 / 0.35 / 0.49 ms |
| 1000 bodies with a second collider each | 0.37 ms idle |
| 20-40 of 1000-2000 awake | 0.31-0.82 ms |
| kinematic 32-collider ring sweeping 1000 bodies (idle-ish) | mean 0.33 ms, p95 0.49 ms, one 4.0 ms outlier |
| First step with 1000 bodies | 78 ms cold, 10 ms warm |
| World + 1000 bodies + colliders build | 15-20 ms |
| CCD default; `canSleep` default | off; true |
| Frames to sleep after an impulse hop | 87 (1.45 s) |
| Integration defaults | `numSolverIterations` 4, `numInternalPgsIterations` 1, `maxCcdSubsteps` 1 |

[VERIFIED: measured this session with `RAPIER.version()` returning "0.21.0"]. The Rust-side sleeping/broad-phase changelog entries I found (BVH broad phase since Rapier 0.27, persistent-island sleeping rewrite in 0.35) are for the Rust crate, and I could not confirm which Rust version the 0.21.0 JS wasm embeds, so whether a persistent-island sleep rewrite is active in 0.21.0 is [ASSUMED: unknown]; rely on the measured numbers, not the changelog. Source: https://github.com/dimforge/rapier/blob/master/CHANGELOG.md (the rapier.js changelog page ends at 0.19.3 and the repo is archived, with development moved into the main Rapier repository).

**Findings for the plan:**
- CCD stays off (default); leave `PROP_*` damping and the 1/60 step as is.
- Sleeping cost is not the issue; the per-frame JS loops are (Pattern 6). Fix those first.
- Compound colliders cost about +75% step time at 1000 bodies when every body has two colliders (0.21 to 0.37 ms), still small; keep parts ≤ 3 per prop and only the load-bearing parts as colliders (roof bands and windows `collider: false`).
- Boot (`createPhysics`) with 1000 bodies is dominated by the first step; it sits behind the existing "Loading..." gate, so only record it (`initMs`) and bound it.

**Budget test design (`apps/client/src/__tests__/physicsBudget.test.ts`):** boot with the real city (`bootPhysics` from `physicsKit.ts`), then:
1. Deterministic proxies first (these cannot flake): `physicsStats().bodies === placedProps.length`; `awake === 0` after boot and after 120 idle frames; during a scripted sweep (hole driven along a road through several blocks at tier 0, 2 and 4) `awake` never exceeds a fixed bound (suggest 150) and the loop reports it **visited** at most a fixed number of props per frame (export a counter from the active-set code, suggest ≤ 120).
2. Loose wall-clock ceilings, set from measurement with at least a 5× margin because CI machines vary: mean `stepPhysics` ≤ about 4 ms and p95 ≤ about 10 ms over the sweep, `initMs` ≤ about 1500 ms. The idle number on this machine before the active-set fix is already 1.5 ms (mean, 1040 bodies); after the fix expect well under 0.5 ms. The point of the time ceiling is to catch an accidental O(N²) or per-frame allocation storm, not to benchmark.
3. The test must reuse the existing `physicsTiming()` window (60 frames) or collect its own array and compute p95.

**DEV readout:** extend `PhysicsReadout.tsx` `line()` with live (enabled), awake and culled (not currently drawn) counts on the same line, same font and position (UI-SPEC allows this). `physicsStats()` already returns `bodies`, `enabled`, `awake`; add a drawn-instance count exported from the culling code. Keep a pure `formatReadout(stats)` so the string is unit-testable without React.

**Phone caveats [ASSUMED]:** the 3-6× phone slowdown, draw-call cost per call, and 16-bit depth are not measured here; the Phase 2 human-verify list already requires reading the DEV readout on a real phone, and Phase 3 should add the same for the full city.

## Runtime State Inventory

> Not a rename/refactor phase: the data model is replaced, but nothing is renamed in stored state.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | None — verified: no persistence layer in the client; round state is in-memory (`session.ts`) | none |
| Live service config | None — no external services | none |
| OS-registered state | None | none |
| Secrets/env vars | None — only `PORT` is read, by the server | none |
| Build artifacts | `packages/shared/dist/` is consumed by the client; stale after any shared change | rebuild shared before client typecheck/tests (turbo handles it) |

## Code Examples

Pure containment/overlap helpers (sketch for `city/footprint.ts`; all coordinates grid-snapped so tests are exact):

```typescript
export interface Box { x0: number; z0: number; x1: number; z1: number }

/** Exact for yaw multiples of PI/2 (the only yaws used for non-round props); round props ignore yaw. */
export function footprintBox(def: PropDef, pos: Vec2, yaw: number): Box {
  const swap = Math.round(yaw / (Math.PI / 2)) % 2 !== 0;
  const hx = swap ? (def.halfDepth ?? def.footprintRadius) : def.footprintRadius;
  const hz = swap ? def.footprintRadius : (def.halfDepth ?? def.footprintRadius);
  return { x0: pos.x - hx, z0: pos.z - hz, x1: pos.x + hx, z1: pos.z + hz };
}

export const insideBox = (inner: Box, outer: Box): boolean =>
  inner.x0 >= outer.x0 && inner.z0 >= outer.z0 && inner.x1 <= outer.x1 && inner.z1 <= outer.z1;

export const boxesOverlap = (a: Box, b: Box, gap: number): boolean =>
  a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.z0 < b.z1 + gap && a.z1 > b.z0 - gap;
```

Round props can use their bounding square for the overlap test (conservative, simple); test pairs with an exact circle test if tighter packing is wanted.

Active-set skip (sketch for `propBodies.ts`; uses existing `poses`, `propPhases`, `wobbleT`):

```typescript
// Source: this research (measured), existing names from propsRuntime.ts / wobble.ts
function isFarAndIdle(pb: PropBodies, uid: number, view: HoleView): boolean {
  if (pb.awake[uid] === 1 || wobbleT[uid]! > 0 || propPhases.get(uid) !== 'rest') return false;
  const o = uid * POSE_STRIDE;
  const reach = view.radius + MAX_HULL_RADIUS + ACTIVE_MARGIN;
  return Math.hypot(poses[o]! - view.x, poses[o + 2]! - view.z) > reach;
}
```

Merged prop geometry (sketch for `propGeometry.ts`):

```typescript
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Source: three r184 examples/jsm/utils/BufferGeometryUtils.js (mergeGeometries), verified present
function partGeometry(part: PropPart): BufferGeometry {
  const g = basePrimitive(part);                       // Box/Cylinder/Cone/Sphere geometry, centred
  g.translate(part.offset.x, part.offset.y, part.offset.z);
  const c = new Color(part.color);                     // converts hex to linear working space
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]!), 3));
  return g;
}
export const geometryFor = (def: PropDef) => mergeGeometries((def.parts ?? [hullPart(def)]).map(partGeometry))!;
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Random scatter by circumscribed circles (`placeProps`) | Rule-based zone placement with rect/compound footprints | This phase | Realistic city, exact tests |
| One flat colour ground plane | One merged vertex-coloured zone mesh in the same shader | This phase | One draw call, hole cut-out unchanged |
| `frustumCulled={false}` single instanced mesh per archetype | Chunk compaction with a Frustum test | This phase | Fewer writes/uploads, constant draw calls |
| Loop over every body every frame | Active-set filter on the pose buffer | This phase | Per-frame JS cost about 100× lower on idle props (measured micro-benchmark) |

**Deprecated/outdated:**
- `spawnCount` and `maxInstances` as authoritative counts: replaced by generated counts (keep the fields for compatibility only if it avoids test churn; planner's choice).
- `placeProps` (random scatter): superseded; keep `mulberry32` and `PlacedProp`; delete `placeProps` and its tests once nothing imports it, or leave it covered (shared coverage must stay ≥ 80%).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A mid-range phone is 3-6× slower than this desktop for the Rapier step and the JS loops | Pattern 6, Performance | If slower still, the budget test ceilings and the active-set fix matter even more; if faster, there is headroom. Needs the on-device DEV readout (human item) |
| A2 | Draw-call cost on phones is high enough that 60-150 calls (per-chunk meshes) is worse than about 15 (compaction) | Pattern 5 | If draw calls are cheap, the simpler per-chunk meshes would do; no correctness risk |
| A3 | A 16-bit depth buffer on some phones would resolve about 0.003 at near 0.1 / far 200 | Pattern 4 / Pitfall 7 | If depth is finer, offsets are overkill but harmless |
| A4 | Whether the JS 0.21.0 wasm embeds the persistent-island sleep rewrite (Rust 0.35) is unknown | Performance | None for the plan: decisions rest on measured numbers, not on the changelog |
| A5 | Fading or masking props near the hole is a possible later fix for building occlusion | Pitfall 4 | Only matters if a human playtest reports lost-hole cases |
| A6 | Feasibility counts (about 700-1000 props, class totals) come from rectangle arithmetic, not a real generator run | Archetype budget | Counts may differ; the first generator task must report them and the planner may re-tune rules |
| A7 | Class point values and density targets in the archetype table are starting values | Archetype budget, Rebalancing | Tuning test results decide; no external dependency |
| A8 | Dropping the faint world grid is acceptable to the Phase 1/2 look | Pattern 4 | A UI-audit call; low risk |

## Open Questions (RESOLVED)

1. **Should `tower` footprints be larger than 5.2 × 5.2 to look like buildings?**
   - What we know: the locked 1.4× rule caps a swallowable Abyss prop at circumradius 3.71.
   - What's unclear: whether Joshua accepts toy-scale buildings.
   - Recommendation: ship 5.2 × 5.2 towers (height 9-12); revisit only as an explicit rule change.
   - RESOLVED (orchestrator, autopilot): toy-scale towers accepted; plan 03-05 ships tower 5×5×11.
2. **Is a faint outline around the rim acceptable under the UI-SPEC?**
   - What we know: the rim contrast on sidewalks is 1.23.
   - Recommendation: add a dark outline in the shader (reuse `uHoleColor`), covered by a palette contrast test; mark as a by-eye check on a phone.
   - RESOLVED (orchestrator, autopilot): outline accepted; plan 03-01 Task 3 adds it with `palette.test.ts` and updates 03-UI-SPEC.md.
3. **Does `lowestPointY`'s per-part version need a dedicated perf look?**
   - What we know: it runs per visited prop per frame; with the active-set filter only a handful are visited.
   - Recommendation: measure in the budget test, no pre-optimisation.
   - RESOLVED: measured by the 03-07 budget test.
4. **Chunk size.** Half a block (about 14 units, 64 chunks) is the recommendation; the planner may pick the block itself (16 chunks) if the visibility test shows it is enough.
   - RESOLVED: half a block (8×8 chunks), plans 03-03 and 03-08.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | tests, builds | yes | 22.23.5 | — |
| pnpm / turbo | workspace builds | yes (repo scripts) | pnpm 10.27.0, turbo 2.10.0 | — |
| Rapier wasm in Node | headless physics tests | yes | 0.21.0 | — |
| Real phone | frame rate, rim contrast, occlusion | not available here | — | Human-verify items at end of phase (config `human_verify_mode: end-of-phase`) |

**Missing dependencies with no fallback:** none for automated work.
**Missing dependencies with fallback:** device frame rate is verified by a human with the DEV readout.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 (shared: `packages/shared/vitest.config.ts`, include `src/**/*.test.ts`, coverage thresholds 80%; client: default config, tests under `apps/client/src/__tests__`) |
| Config file | `packages/shared/vitest.config.ts`; client has none (defaults) |
| Quick run command | `cd /root/gape/packages/shared && npx vitest run` ; `cd /root/gape/apps/client && npx vitest run src/__tests__/<file>` |
| Full suite command | `cd /root/gape && pnpm test && pnpm lint && pnpm typecheck` (shared must build first; turbo does) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CITY-01 | Zones partition the play area: no overlaps, full coverage, every point in exactly one zone, all five kinds present, intersections flagged | unit (shared) | `npx vitest run src/__tests__/cityZones.test.ts` | ❌ Wave 0 |
| CITY-01 | Generator is deterministic (same seed deep-equal) and stable across a seed sweep; uids contiguous and chunk ranges partition | unit (shared) | `npx vitest run src/__tests__/cityGenerate.test.ts` | ❌ Wave 0 |
| CITY-01 | Ground geometry: one quad per zone, area sum = bounds area, colours = palette per kind (linear), distinct layer heights, covers `bounds + GROUND_MARGIN` | unit (client) | `npx vitest run src/__tests__/groundGeometry.test.ts` | ❌ Wave 0 |
| CITY-01 | Shader keeps hole cut-out/rim strings; vertex colour attribute wired; rim vs palette contrast ≥ threshold | unit (client) | `npx vitest run src/__tests__/holeShader.test.ts` | ✅ extend |
| CITY-02 | Every placed prop footprint is inside a zone of an allowed kind per rule table (lamps/benches/bins/hydrants/signs on sidewalk; cars on road, not in intersections, axis-aligned; trees in park; buildings in lot) | unit (shared, seed sweep) | `npx vitest run src/__tests__/cityPlacement.test.ts` | ❌ Wave 0 |
| CITY-02 | No two footprints overlap (gap included), none within the spawn clear radius, buildings overlap nothing | unit (shared) | same file | ❌ Wave 0 |
| CITY-02 | Nothing floats or is buried: rest pose has `lowestY = 0` for every prop and the pose is on the ground slab | unit (client, via `seedPoses`/`lowestPointY`) | `npx vitest run src/__tests__/cityRest.test.ts` | ❌ Wave 0 |
| CITY-02 | Rect footprints and parts: `circumscribedRadius`, hull encloses parts, multi-part `lowestPointY` equals single-part for one part and is the true minimum for two | unit (shared) | `npx vitest run src/__tests__/swallowRules.test.ts src/__tests__/propShape.test.ts` | ✅ extend / ❌ new |
| CITY-02 | Merged prop geometry vertex count and bounding box match parts and hull; colour attribute present | unit (client) | `npx vitest run src/__tests__/propGeometry.test.ts` | ❌ Wave 0 |
| CITY-03 | Every class from small to tower has archetypes with placed instances; class list order and `tower` only allowed by Abyss | unit (shared + client) | `npx vitest run src/__tests__/stages.test.ts src/__tests__/manifest.test.ts` | ✅ extend |
| CITY-03 | Stage tuning on the generated city: 2× gap reachability per stage, something bigger exists per stage, per-quadrant swallowable-at-stage minimums, 1.4× opening rule for all classes incl. tower, total points ≥ `benchmarkAt(13)` | unit (client) | `npx vitest run src/__tests__/stageTuning.test.ts` | ✅ extend |
| PHY-03 | All bodies exist, all asleep after boot and 120 idle frames, drift ≤ 0.01 | integration (Node/Rapier) | `npx vitest run src/__tests__/physicsRest.test.ts` | ✅ update counts (260 → `placedProps.length`) |
| PHY-03 | Budget: sweep with the full city keeps awake ≤ bound, visited per frame ≤ bound, step mean/p95 and `initMs` under ceilings | integration | `npx vitest run src/__tests__/physicsBudget.test.ts` | ❌ Wave 0 |
| PHY-03 | Active-set edge cases: resisting prop keeps being visited until its clock resets; woken neighbour visited next frame; pit props always visited; far sleeping props skipped | integration | `npx vitest run src/__tests__/physicsActiveSet.test.ts` | ❌ Wave 0 |
| PHY-03 | Culling: visible chunk set at the start view is a small subset, grows with the stage, compaction writes exactly the live props in visible chunks, index-to-uid mapping correct (real `OrthographicCamera` + `Frustum`, no GL) | unit (client) | `npx vitest run src/__tests__/propCulling.test.ts` | ❌ Wave 0 |
| PHY-03 | DEV readout string includes step mean/max, init, live/awake/culled counts | unit (client) | `npx vitest run src/__tests__/physicsReadout.test.ts` | ❌ Wave 0 |
| PHY-03 | Reset/Play Again with the big city restores every body and is bounded in time | integration | `npx vitest run src/__tests__/reset.test.ts` | ✅ update counts |
| All | On-device frame rate with the full city, rim visibility on sidewalks, hole visible behind buildings, no visible pop-in at screen edges | manual (phone) | — (human verify, end of phase) | — |

### Sampling Rate
- **Per task commit:** the touched test file(s) via the quick commands above (client suite runs in about 5 s).
- **Per wave merge:** `pnpm lint` + `pnpm typecheck` + both test suites + `pnpm --filter @gape/shared test:coverage`.
- **Phase gate:** full suite green before `/gsd-verify-work`; shared coverage ≥ 80%.

### Wave 0 Gaps
- [ ] `packages/shared/src/__tests__/cityZones.test.ts`, `cityGenerate.test.ts`, `cityPlacement.test.ts`, `propShape.test.ts` — cover CITY-01/02 (covers the locked "no overlaps, full coverage, slot in right zone kind" tests)
- [ ] `apps/client/src/__tests__/groundGeometry.test.ts`, `propGeometry.test.ts`, `propCulling.test.ts`, `cityRest.test.ts`, `physicsBudget.test.ts`, `physicsActiveSet.test.ts`, `physicsReadout.test.ts`
- [ ] Update literal counts and isolation assumptions in `manifest.test.ts`, `physicsRest.test.ts`, `physicsHole.test.ts`, `reset.test.ts`, `stageTuning.test.ts`
- [ ] Shared pure helpers must exist before client tests can import them (build shared first)
- Framework install: none (vitest already present)

## Security Domain

`security_enforcement` is enabled in `.planning/config.json` (ASVS level 1, block on high). This phase adds no network, authentication, storage or user input surface: all inputs are compile-time constants (city parameters, manifest) and existing touch/keyboard steering.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | minimal | Generator and manifest take only trusted constants; validate invariants (params positive, counts finite) with tests/assertions so a bad constant fails in CI rather than producing NaN poses (existing `writePose` already guards non-finite values) |
| V6 Cryptography | no | The PRNG is for layout only, not security |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Resource exhaustion from an unbounded generator loop or per-frame allocation | Denial of service | Bounded tries (`PLACE_TRIES`), counts capped by rules, budget test; no external input reaches the generator |
| Non-finite numbers reaching the physics engine | Tampering / DoS | Keep the `writePose` finite check; assert generated poses are finite in tests |

## Sources

### Primary (HIGH confidence)
- Repository source read this session: `packages/shared/src/{layout,manifest,stages,growth,physicsConfig,swallowRules,footprint,tiers,round,movement,index}.ts`, `apps/client/src/{content/manifest.ts,holeState.ts}`, `apps/client/src/scene/{Ground,Props,CameraRig,Scene,Hole}.tsx` and `{cameraConfig,holeShader,propGeometry}.ts`, `apps/client/src/physics/{world,propBodies,worldStatic,physicsTiming,debug,holeBody,pitControl,wobble,rapierLoader}.ts`, `apps/client/src/game/{propsRuntime,gameLoop,physicsBoot}.ts`, `apps/client/src/ui/PhysicsReadout.tsx`, tests `stageTuning`, `physicsRest`, `physicsKit`, `manifest`, `holeShader`, shared `layout.test.ts`; `eslint.config.mjs`; `.claude/CLAUDE.md`; planning docs CONTEXT, UI-SPEC, ROADMAP, REQUIREMENTS, STATE, 02-VERIFICATION.
- three@0.184.0 source in `node_modules/.pnpm`: `src/objects/InstancedMesh.js`, `src/math/Frustum.js`, `src/core/BufferAttribute.js`, `examples/jsm/utils/BufferGeometryUtils.js`, package `exports`.
- `@dimforge/rapier3d-compat@0.21.0` typings in `apps/client/node_modules` (`RigidBodyDesc.setSleeping`, `enableCcd`, `integrationParameters`).
- Direct measurements this session (Node 22.23.5, Intel Xeon 2.1 GHz, 4 vCPU): Rapier step scaling, first-step and reset costs, sleeping time, real `stepPhysics` loop breakdown at 1040 bodies, active-set skip micro-benchmark, WCAG contrast of the UI-SPEC palette, view/speed arithmetic.
- npm registry: `npm view @dimforge/rapier3d-compat version` (0.21.0), `npm view three version` (0.187.0).

### Secondary (MEDIUM confidence)
- https://github.com/dimforge/rapier/blob/master/CHANGELOG.md — Rust-side broad-phase (BVH from 0.27) and sleeping-island notes; not mapped to the embedded JS 0.21.0 build.
- https://github.com/dimforge/rapier.js/blob/master/CHANGELOG.md — JS changelog ends at 0.19.3; repo archived, development moved into the Rapier repository.

### Tertiary (LOW confidence)
- Phone-side multipliers, draw-call costs and depth-buffer precision: training knowledge, tagged [ASSUMED].

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; versions and r184 APIs checked in installed source.
- Architecture: HIGH for the generator/model/render patterns (grounded in the existing code and Phase 2 rules); MEDIUM for chunk compaction details (design is sound but untested on a device).
- Pitfalls: HIGH — each is tied to a read line of in-repo code or a measurement.
- Performance numbers: HIGH for this desktop, MEDIUM-LOW for phones (extrapolated, assumption A1).

**Research date:** 2026-12-15
**Valid until:** 30 days for the in-repo facts (the code is the source and Phase 4 starts after); re-check Rapier JS and three versions if the pins are bumped.
