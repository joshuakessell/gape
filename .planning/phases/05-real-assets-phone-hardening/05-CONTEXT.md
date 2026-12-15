# Phase 5: Real Assets & Phone Hardening - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the primitive prop shapes with Joshua's generated 3D models, converted to web-ready, phone-sized assets through a documented, repeatable pipeline; make first load fast on mobile data with progressive model loading; and harden frame rate and screen transitions so a full round with rivals and physics plays smoothly on a mid-range phone. Requirements: CITY-04, CITY-05, MOB-03, MOB-04, UI-05. Out of scope: sound (v2), multiplayer (v2), generating new models (the existing packs are enough; the pipeline must support adding new ones later).

Decision source: Joshua asked on 2026-12-14 for the remaining phases to run on autopilot, taking the recommended option at every decision.

</domain>

<source_assets>
## Source assets (found 2026-12-15)

- 122 generated GLBs from Joshua's Mac (`~/Projects/gape/assets/props/*.glb`), staged read-only into this container at `/root/gape-raw-assets/` (410 MB, not committed). Each is Tripo3D output re-exported by trimesh: one mesh primitive, ~40k triangles, ~23k vertices, POSITION/NORMAL/TEXCOORD_0, one material with a baseColor texture, no ORM/normal maps, arbitrary scale (bbox about 1 unit), +Y up, base not necessarily at y=0, facing direction inconsistent between models.
- Names cover street furniture (traffic-cone, fire-hydrant, mailbox, parking-meter, bollard-fence-post, curbside-trash-can, wheelie-recycle-bin, park-bench, bus-stop-bench, street-lamp, street-sign, stop-sign, traffic-light, newspaper-vending-box, ...), vegetation (sapling, shrub-bush, ornamental-small-tree, medium-tree, large-oak, small-tree-grove, orchard-cluster, flower-planter), vehicles (e-scooter, parked-bicycle, moped-vespa, motorcycle, kei-smart-car, compact-hatchback, sedan, suv, minivan, pickup-truck, limousine, food-truck, box-delivery-truck, city-bus, school-bus, dump-truck, semi-truck, rv-motorhome, boat-on-trailer), kiosks and small structures (atm-kiosk, ticket-booth, newsstand-kiosk, food-cart, gazebo, garden-shed, enclosed-bus-shelter, shipping-container, dumpster, hvac-unit), and buildings from houses up to supertall-skyscraper, stadiums and a power plant.
- Reference only (local, not in the repo): the earlier Godot attempt's pipeline is checked out at `/root/godot-ref/tree/tools/asset-pipeline/` (`postprocess.mjs` uses @gltf-transform + meshopt to strip non-colour maps, fit to footprint/height, base at y=0; `manifest.mjs` has prompt hints; `generate.mjs` is the Tripo3D text-to-image-to-model generator needing TRIPO3D_API_KEY) and `/root/godot-ref/tree/scripts/world/prop_orient.gd` (per-model orientation fixes). Reuse ideas, not Godot code.

</source_assets>

<decisions>
## Implementation Decisions

### Pipeline (CITY-05)
- A new workspace package `tools/asset-pipeline` (Node ESM script, @gltf-transform/core+functions+extensions, meshoptimizer, sharp for textures) converts raw GLBs into committed web assets in `apps/client/public/models/`. It reads a checked-in asset list (`tools/asset-pipeline/assets.json` or `.mjs`) mapping each model id to: source filename, game archetype, yaw fix (0/90/180/270), and triangle budget. Raw inputs are passed by path (`--src <dir>`), never committed. Documented in `tools/asset-pipeline/README.md` with a "add a new generated asset" walkthrough (generate → drop raw GLB → add a row → run → see in city).
- Conversion per model: weld + simplify (meshopt simplifier) to a triangle budget by size class (small ~600, medium ~1,200, large ~2,500, huge ~4,000, tower ~6,000), normalise to a unit footprint (centred on x/z, base at y=0, facing +x after yaw fix), drop non-colour maps, resize the base colour texture (256 px small/medium, 512 px large and up) and encode WebP (EXT_texture_webp), quantise and meshopt-compress geometry (EXT_meshopt_compression). Output budget: whole model set under ~8 MB, average under ~100 KB.
- Pipeline has unit tests (node --test or vitest) on the pure parts (fit maths, budget table, asset list validation) and a CI-safe check that every committed model referenced by the manifest exists and is within its size budget.

### Game integration (CITY-04)
- The game keeps its gameplay manifest (archetypes, size classes, points, primitive collider parts). Models are visual only; each placed prop draws a model scaled to its archetype's footprint and height. Colliders stay the primitive compound shapes (cheap, already tuned), adjusted only where a model's silhouette clearly disagrees.
- Variety: archetypes map to one or more models (e.g. car → sedan, suv, compact-hatchback, minivan, pickup-truck, kei-smart-car; tree → medium-tree, large-oak, ornamental-small-tree; building → several low-rise buildings; tower → skyscrapers), chosen per prop by the existing seeded variant stream so the city stays deterministic. New archetypes may be added where good models exist and the placement rules have a natural home (e.g. mailbox, bollard, bicycle, planter), as long as the Phase 2/3 stage-supply tests stay green.
- Rendering: one InstancedMesh per model (geometry + one textured material, MeshLambertMaterial or equivalent cheap shading), driven by the existing pose/culling buffers. Tints: dropped for models (the texture carries colour).
- Every visible primitive in the city is replaced by a model once models are loaded (success criterion 1); the primitive shapes remain only as the loading fallback.

### Loading (MOB-04)
- Title screen and its JS must not wait for models: models load progressively after first paint (GLTFLoader + MeshoptDecoder, lazy chunk), nearest-to-spawn and small classes first; until a model arrives its props draw as the primitive fallback. Play never blocks on models.
- Compressed assets only (WebP textures, meshopt geometry); HTTP cache-friendly hashed or versioned filenames.
- Measure: a Playwright test with Fast 4G-like throttling (CDP) reports title-interactive time and model bytes; target title interactive within ~3 s on that profile with the city fully upgraded shortly after.

### Frame rate and transitions (MOB-03, UI-05)
- Render budget: cap device pixel ratio (max 2, adaptive down to 1.25 if frame time stays high), draw calls bounded by models in view (instancing per model), visible triangles bounded (budget test over the culled draw list at every stage).
- Warm up: compile shaders and upload model geometry/textures before the first round (renderer.compile / initTexture during the Title or the Loading state) so starting a round, pausing, showing results and Play Again cause no hitch; Play Again reuses physics and GPU resources.
- A headless frame-time check (SwiftShader) is a smoke test only; the real 60 fps check is the end-of-run phone pass.

### Decided autonomously
- WebP over KTX2/Basis for textures: no native basisu toolchain needed, universally supported on current phones, small enough at 256-512 px.
- Models visual-only with primitive colliders: keeps physics cost and tuning from Phases 2-4.
- Commit converted models to the repo (small, versioned) rather than a CDN.

### Claude's Discretion
- Exact triangle and texture budgets per class, the model-to-archetype mapping, which extra archetypes to add, yaw fixes, LOD (only if budgets fail), adaptive DPR thresholds.

</decisions>

<code_context>
## Existing Code Insights

- Gameplay manifest: `apps/client/src/content/manifest.ts` (17 archetypes, primitive parts, tints), `packages/shared/src/manifest.ts`, city placement rules `apps/client/src/content/city.ts`, seeded variants `packages/shared/src/city/variants.ts`.
- Rendering: `apps/client/src/scene/Props.tsx` (InstancedMesh per archetype, `propGeometry.ts`, `propTint.ts`), culling `scene/propCulling.ts` (compacted instance buffers), `scene/Ground.tsx`, `scene/Hole.tsx`.
- Loading: `apps/client/src/game/physicsBoot.ts` and `physics/rapierLoader.ts` show the existing lazy-load + "Loading..." pattern; `vite.config.ts`.
- Tests: node env vitest; shared tests need `pnpm --filter @gape/shared build`; happy-dom available per file.

</code_context>

<deferred>
## Deferred Ideas

- KTX2/Basis textures and LODs if WebP + budgets are not enough on a real phone.
- Generating new models (pipeline supports it; Joshua generates).
- Sound (v2).

</deferred>
