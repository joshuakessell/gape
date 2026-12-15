# Phase 3: Dense City - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the open ground plane and random scatter with a believable, dense city: roads, sidewalks, blocks, parks and building lots, with a wide range of primitive-shape props placed where they belong (lamps and benches on sidewalks, cars on roads, trees in parks, buildings on lots), and keep physics and frame rate smooth on a mid-range phone with the full city loaded. Out of scope: rival holes (Phase 4), real 3D models and the asset pipeline (Phase 5, CITY-04/05), the final phone performance gate (Phase 5, MOB-*), sound (v2).

Decision source: Joshua asked on 2026-12-14 for the remaining phases to run on autopilot, taking the recommended option at every decision. Hard-to-reverse questions took the recommended answer; preference questions were delegated to Claude and are recorded as chosen answers.

</domain>

<decisions>
## Implementation Decisions

### City generation
- The city is produced by a pure, seeded generator in `@gape/shared` (grid of blocks separated by roads, each block bordered by sidewalk and assigned a use: building lots, park, plaza/parking), with a fixed seed so the same city appears every round (matches the Phase 1 "same layout every round" assumption). — **Reversibility:** costly — prop placement, scoring totals, stage tuning and Phase 4 rival spawn points all read the city model.
- The city model is plain data (zones as axis-aligned rectangles with a kind: road, sidewalk, lot, park, plaza) plus placement slots; the client only renders it. Unit tests assert no overlaps, full coverage of the play area, and that every slot sits inside a zone of the right kind.
- The play area grows to fit a city of roughly 4×4 blocks (planner sizes it against hole speed, camera range and the Phase 2 stage table), still a fixed map with no respawn; map-edge walls move with it.

### Ground and look
- Roads, sidewalks, lots, parks and plazas are flat ground surfaces drawn on the existing single ground plane (one ground collider stays; surfaces are visual only), so the Phase 2 hole cut-out shader keeps working everywhere. Sidewalk kerbs are visual only, not colliders.
- Bold, playful flat colours consistent with the Phase 1/2 UI contract: dark asphalt roads with lane marks, light sidewalks, green parks, muted lots.

### Props and placement
- Prop variety spans every size class with new archetypes built from primitives: small (litter, cans, cones, pebbles), medium (bins, hydrants, benches, lamps, signs), large (cars, trees, crates, kiosks), huge (vans/buses, small buildings, big trees), and a new top class for tall buildings that only Abyss swallows (class list stays extensible, per Phase 2).
- Placement is rule-based per zone kind: lamps, benches, bins, hydrants and signs along sidewalks; cars parked along road edges (not blocking the whole road); trees, benches and litter in parks; buildings filling lots; litter and cones scattered on roads and plazas. Nothing floats, is buried, or overlaps a building (tests assert it).
- Totals are rebalanced so the Phase 2 stage thresholds and benchmark pacing still work (stage tuning test extended to the new manifest): every stage always has something it can swallow and something bigger to aim for.

### Performance (PHY-03)
- All prop bodies start asleep and only wake near the hole (Phase 2 behaviour); rendering stays one InstancedMesh per archetype, with props grouped so off-screen groups are frustum-culled (for example per-block instanced chunks or bounding-sphere updates).
- A headless budget test measures physics step time with the full city in Node and fails above a set budget; the DEV readout shows step time and live/awake body counts on a phone.
- Target prop count is decided by the planner from the budget (expected several hundred to ~1,000 bodies).

### Decided autonomously
- [City] Q: "Hand-authored map or generator?" → Selected: "seeded generator with a fixed seed" — deterministic, testable, easy to tune.
- [City] Q: "Can the hole swallow road surfaces?" → Selected: "no, surfaces are ground; only props are swallowed".
- [Props] Q: "Do buildings fall like props?" → Selected: "yes, buildings are large rigid-body boxes that resist (wobble) until Abyss, then tip and fall in like any other prop".
- [Props] Q: "Parked cars or moving traffic?" → Selected: "parked only in this phase" — moving traffic is out of scope.
- [Perf] Q: "Cull bodies or just meshes?" → Selected: "keep bodies (asleep), cull meshes; disable bodies only if the budget test demands it".

### Claude's Discretion
- Block and road dimensions, zone colours, exact archetype list, sizes, points and counts, culling mechanism, budget numbers, generator seed.

</decisions>

<code_context>
## Existing Code Insights

- `packages/shared/src/layout.ts` (`placeProps`, mulberry32, separation by circumscribed radius) — the random scatter to be replaced by zone-aware placement.
- `apps/client/src/content/manifest.ts` — 6 archetypes, 260 props, 1050 points; `packages/shared/src/manifest.ts` `PropDef`.
- `packages/shared/src/stages.ts` + `apps/client/src/__tests__/stageTuning.test.ts` — stage table and its tuning checks against the real manifest.
- `apps/client/src/scene/Ground.tsx` + `holeShader.ts` — single ground plane with hole cut-out; `GROUND_MARGIN` derived in `cameraConfig.ts`.
- `apps/client/src/scene/Props.tsx` — one InstancedMesh per archetype, poses from the physics pose buffer.
- `apps/client/src/physics/` — Rapier world, prop bodies, walls (`worldStatic.ts`), timing (`physicsTiming.ts`), DEV readout.
- `apps/client/src/holeState.ts` — `PLAY_BOUNDS` 36×36 half-extents.

</code_context>

<deferred>
## Deferred Ideas

- Moving traffic and pedestrians — later milestone.
- Real models (Phase 5).

</deferred>
