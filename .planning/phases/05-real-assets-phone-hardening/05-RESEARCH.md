# Phase 5: Real Assets & Phone Hardening - Research

**Researched:** 2026-12-15
**Domain:** GLB asset pipeline (gltf-transform + meshoptimizer + sharp), instanced textured-model rendering in R3F/three 0.184, progressive loading, mobile frame-rate hardening
**Confidence:** HIGH on pipeline and runtime mechanics (all spiked in this session), MEDIUM on phone GPU headroom (no GPU here; SwiftShader only)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Pipeline (CITY-05)**
- A new workspace package `tools/asset-pipeline` (Node ESM script, @gltf-transform/core+functions+extensions, meshoptimizer, sharp for textures) converts raw GLBs into committed web assets in `apps/client/public/models/`. It reads a checked-in asset list (`tools/asset-pipeline/assets.json` or `.mjs`) mapping each model id to: source filename, game archetype, yaw fix (0/90/180/270), and triangle budget. Raw inputs are passed by path (`--src <dir>`), never committed. Documented in `tools/asset-pipeline/README.md` with a "add a new generated asset" walkthrough (generate → drop raw GLB → add a row → run → see in city).
- Conversion per model: weld + simplify (meshopt simplifier) to a triangle budget by size class (small ~600, medium ~1,200, large ~2,500, huge ~4,000, tower ~6,000), normalise to a unit footprint (centred on x/z, base at y=0, facing +x after yaw fix), drop non-colour maps, resize the base colour texture (256 px small/medium, 512 px large and up) and encode WebP (EXT_texture_webp), quantise and meshopt-compress geometry (EXT_meshopt_compression). Output budget: whole model set under ~8 MB, average under ~100 KB.
- Pipeline has unit tests (node --test or vitest) on the pure parts (fit maths, budget table, asset list validation) and a CI-safe check that every committed model referenced by the manifest exists and is within its size budget.

**Game integration (CITY-04)**
- The game keeps its gameplay manifest (archetypes, size classes, points, primitive collider parts). Models are visual only; each placed prop draws a model scaled to its archetype's footprint and height. Colliders stay the primitive compound shapes (cheap, already tuned), adjusted only where a model's silhouette clearly disagrees.
- Variety: archetypes map to one or more models (e.g. car → sedan, suv, compact-hatchback, minivan, pickup-truck, kei-smart-car; tree → medium-tree, large-oak, ornamental-small-tree; building → several low-rise buildings; tower → skyscrapers), chosen per prop by the existing seeded variant stream so the city stays deterministic. New archetypes may be added where good models exist and the placement rules have a natural home (e.g. mailbox, bollard, bicycle, planter), as long as the Phase 2/3 stage-supply tests stay green.
- Rendering: one InstancedMesh per model (geometry + one textured material, MeshLambertMaterial or equivalent cheap shading), driven by the existing pose/culling buffers. Tints: dropped for models (the texture carries colour).
- Every visible primitive in the city is replaced by a model once models are loaded (success criterion 1); the primitive shapes remain only as the loading fallback.

**Loading (MOB-04)**
- Title screen and its JS must not wait for models: models load progressively after first paint (GLTFLoader + MeshoptDecoder, lazy chunk), nearest-to-spawn and small classes first; until a model arrives its props draw as the primitive fallback. Play never blocks on models.
- Compressed assets only (WebP textures, meshopt geometry); HTTP cache-friendly hashed or versioned filenames.
- Measure: a Playwright test with Fast 4G-like throttling (CDP) reports title-interactive time and model bytes; target title interactive within ~3 s on that profile with the city fully upgraded shortly after.

**Frame rate and transitions (MOB-03, UI-05)**
- Render budget: cap device pixel ratio (max 2, adaptive down to 1.25 if frame time stays high), draw calls bounded by models in view (instancing per model), visible triangles bounded (budget test over the culled draw list at every stage).
- Warm up: compile shaders and upload model geometry/textures before the first round (renderer.compile / initTexture during the Title or the Loading state) so starting a round, pausing, showing results and Play Again cause no hitch; Play Again reuses physics and GPU resources.
- A headless frame-time check (SwiftShader) is a smoke test only; the real 60 fps check is the end-of-run phone pass.

**Decided autonomously**
- WebP over KTX2/Basis for textures: no native basisu toolchain needed, universally supported on current phones, small enough at 256-512 px.
- Models visual-only with primitive colliders: keeps physics cost and tuning from Phases 2-4.
- Commit converted models to the repo (small, versioned) rather than a CDN.

### Claude's Discretion
- Exact triangle and texture budgets per class, the model-to-archetype mapping, which extra archetypes to add, yaw fixes, LOD (only if budgets fail), adaptive DPR thresholds.

### Deferred Ideas (OUT OF SCOPE)
- KTX2/Basis textures and LODs if WebP + budgets are not enough on a real phone.
- Generating new models (pipeline supports it; Joshua generates).
- Sound (v2).

### Additional contract found in the phase directory (not CONTEXT, but written for this phase)
`05-UI-SPEC.md` (status: draft, autopilot-generated, untracked in git) constrains Phase 5 rendering. The planner should treat it as binding except where Common Pitfalls 8 and 17 below recommend a documented exception:
- Material: one `MeshLambertMaterial` per model, `map` = base colour, `color` = white x `MODEL_ALBEDO_GAIN` (1.2, in `scene/palette.ts`), no vertex colours, no tint, opaque, FrontSide unless the asset row sets `doubleSided`.
- Texture state: sRGB, `flipY=false`, mipmaps on, `anisotropy = 1`.
- Pipeline texture normalisation: mean sRGB luma floor 0.30 (gain `0.30/mean`, cap 1.6), ceiling 0.85 (never gain above it), fixed saturation 1.15, no hue shift; `lumaException` row field with a reason.
- Fit: scale **uniformly** to fit inside the archetype's primitive bounding box (`min(footprintX/w, footprintZ/d, height/h)`), centred x/z, base y=0.
- Swap: instant, per model, one frame, no fade; one model's geometry+texture upload per frame; physics request issued before the first model request; a failed model keeps its primitive for the session (at most one retry); no loading UI on Title; `Loading...` keeps its physics-only meaning.
- DPR governor: tiers `[2, 1.5, 1.25]`, window 90 frames, slow > 20 ms mean, cooldown 3000 ms, settle 1500 ms, outlier 250 ms, one-way (never upgrades in a session), `localStorage` key `gape.dpr`; pure state machine in `scene/quality.ts`.
- Transitions: no `dispose()` of geometry/materials/textures on reset; no remount of `Canvas`/`Props`; no synchronous task > 50 ms in a transition; headless smoke = no long task > 50 ms and no frame > 4x median in the 500 ms after each screen change.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CITY-04 | Props use real 3D models from Joshua's generated packs, converted to web-ready, phone-sized assets | Pipeline design (section "Asset pipeline"), measured conversion of 65 models to 2.16 MB, archetype↔model mapping (55 models cover all 17 existing archetypes), per-(archetype, model) InstancedMesh rendering, committed-asset CI test |
| CITY-05 | A documented pipeline adds new generated assets to the manifest | `assets.json` row schema, CLI (`convert`, `check`, `report`), generated `modelIndex.json` that the client manifest reads so "add a row, run, see it in the city" needs no client code edit; README walkthrough; synthetic-GLB end-to-end test |
| MOB-03 | A full round holds a smooth frame rate on a mid-range phone | Visible-triangle budget measured over the real culling at every stage (mean 115k-288k, max 167k-417k tris with the recommended budgets; at most 52 prop draw calls), adaptive DPR governor, warm-up that removes shader-compile hitches, phone pass as the only authoritative 60 fps check |
| MOB-04 | First load is fast on mobile data | Measured baseline under CDP Fast 4G + 4x CPU: Play visible at 1.57 s with no model code on the critical path; models total 2.16 MB, load after physics, 6 concurrent fetches (65 models in 2.9 s on the same profile); hashed filenames + cache headers |
| UI-05 | Screen transitions are smooth, with no frame hitches | Hitch sources identified (first-use shader compile of the textured program, texture upload, DPR resize, instance buffer first write), each with a mitigation; JS-side `startRound`/`toTitle` measured at about 1 ms in node; long-task/frame-gap smoke test design |
</phase_requirements>

## Summary

The raw models are all the same shape of input: one mesh, exactly 40,000 triangles, a 2048x2048 PNG base colour, no ORM or normal maps, a two-node scene whose mesh node carries identity transforms, bounding box normalised so the longest side is about 0.99 and centred on the origin on every axis [VERIFIED: inspect run over all 122 files in /root/gape-raw-assets this session]. That uniformity makes the pipeline simple and fast: every model converted in roughly 0.2 s, a 65-model set in about 19 s. With position-and-attribute-aware simplification, the meshopt `Permissive` flag, 256/512 px WebP and meshopt compression, the 65 models the proposed mapping uses total **2.16 MB (average 33 KB)** at the recommended budgets, against the 8 MB / 100 KB ceilings, and are visually indistinguishable from the 40k-triangle originals at 3x the in-game on-screen size (contact sheets viewed).

The runtime design that fits the existing code with the least disturbance: keep the pose buffer, chunk culling and `visibleSlice` exactly as they are; split each archetype's instance list into one **slot per (archetype, model)** chosen from the seeded variant; each slot renders either the primitive fallback mesh or its model mesh, swapped in one React commit when a model is uploaded. Model geometry is baked once at load (dequantise, apply node transform, uniform-fit into the archetype hull box, base at hull bottom) so a model mesh needs no per-instance scale and uses the same instance matrices as the primitive. All textured materials share one compiled Lambert program, so warm-up compiles exactly one extra program, via a hidden zero-count textured instanced mesh, during Title idle. Measured on the proposed mapping and the real city culling, visible triangles peak at about 417k at Abyss (mean 288k) and prop draw calls peak at 52, both comfortably inside a budget a mid-range phone should hold, but only a real phone can confirm that.

Three things in the obvious approach do not work and are the highest-value findings: (1) `@gltf-transform/functions` `simplify()` is position-only and stalls far above the target on models with attribute seams; the working recipe is `MeshoptSimplifier.simplifyWithAttributes` with the `Permissive` flag (never `Prune`, which crashes the meshopt encoder). (2) The meshopt step always quantises, so GLTFLoader returns normalised Int16 positions plus a node scale/translation; the geometry must be converted to Float32 and the node matrix applied before fitting. (3) UI-SPEC's "uniform fit inside the primitive box" leaves slender props (lamp, sign) at a third of their intended height; they need a documented `fit: 'height'` exception and a base-anchored centre.

**Primary recommendation:** Build `tools/asset-pipeline` in TypeScript (run with `tsx`, tested with vitest), emit content-hashed `public/models/<id>.<hash8>.glb` plus a generated `apps/client/src/content/modelIndex.json` that the client manifest and loader read; render one InstancedMesh per (archetype, model) slot with primitive fallback swapped in one commit; warm up with `compileAsync` + `initTexture`; enforce budgets with a node test over the real culling and the committed index.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Raw GLB → web asset conversion (simplify, yaw, fit-normalise, texture, compress) | Build-time tooling (`tools/asset-pipeline`) | — | Heavy native deps (sharp) and 40k-tri inputs must never reach the browser; run by hand, output committed |
| Asset list, class budgets, archetype mapping data | Build-time tooling (`assets.json`) | Client manifest reads generated index | One source of truth; adding a row must be enough |
| Fit maths (uniform contain, height fit) | `@gape/shared` (pure) | Pipeline report, client runtime | Pure, renderer-free, 80% coverage rule; used by both report and runtime |
| Static model hosting and caching | CDN / static host (`public/models`) | — | Content-hashed filenames allow immutable caching; no server logic |
| Model fetch, decode, bake, upload scheduling | Browser main thread (lazy chunk) | Browser decode worker (ImageBitmap) | GLTFLoader + meshopt decoder run lazily after first paint; WebP decode is off-thread |
| Draw list (chunk culling, per-slot compaction) | Browser main thread (existing `propCulling`) | — | Unchanged; slots only add a second partition level |
| Rendering textured instanced meshes | GPU (WebGL via three/R3F) | — | One draw call per visible slot |
| Adaptive DPR, warm-up | Browser main thread (R3F `useFrame`) driving the GPU | `localStorage` (start tier) | Per-frame measurement and `setDpr` must run inside the frame callback |
| Title-interactive and transition measurement | Test tier (`packages/e2e`, Playwright + CDP) | — | Needs a real browser, throttling and a production build |
| Budget enforcement (triangles, draw calls, sizes) | Test tier (vitest, node) | CI | Deterministic, runs on the committed index; no GL needed |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @gltf-transform/core | 4.5.1 (2026-09-28) | Read/modify/write GLB documents in Node | Standard glTF scripting API; already used by the earlier Godot-era pipeline `postprocess.mjs` [VERIFIED: npm registry, `npm view`] |
| @gltf-transform/functions | 4.5.1 | `weld`, `prune`, `dedup`, `quantize`, `meshopt` transforms | Same; `meshopt()` also reorders and quantises [VERIFIED: source read, `functions/src/meshopt.ts`] |
| @gltf-transform/extensions | 4.5.1 | `EXTMeshoptCompression`, `EXTTextureWebP`, `KHRMeshQuantization` | Same |
| meshoptimizer | 1.3.0 (2026-09-25) | `MeshoptSimplifier.simplifyWithAttributes`, `MeshoptEncoder`, `MeshoptDecoder` | The simplifier gltf-transform wraps; the attribute-aware entry point is not exposed by gltf-transform's `simplify()` [VERIFIED: npm registry; d.ts read] |
| sharp | 0.35.6 (2026-11-28) | Resize, luma/saturation normalise, WebP encode | Prebuilt libvips/libwebp 1.6.0, no install script; works in this container [VERIFIED: `sharp.versions`, `npm view scripts`] |
| three | 0.184.0 (already pinned `^0.184.0`; npm latest is 0.187.0, do not upgrade) | `GLTFLoader` (EXT_texture_webp, EXT_meshopt_compression, KHR_mesh_quantization built in), `MeshoptDecoder` | Import paths `three/addons/loaders/GLTFLoader.js` and `three/addons/libs/meshopt_decoder.module.js`; types compile in the client [VERIFIED: GLTFLoader.js source, `tsc` of a probe file] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| tsx | ^4.19.2 (already in `apps/server`; latest 4.23.16) | Run the TypeScript CLI | Pipeline entry `tsx src/cli.ts` |
| vitest | ^4.1.9 (already in repo) | Pipeline + client tests | Pure tests and synthetic-GLB end-to-end |
| @types/node | ~22 (already in `apps/server`) | Node typings for the tools package | tsconfig `types: ["node"]` |
| @playwright/test | 1.63.x (npm latest 1.66.0) | Throttled title-interactive + transition smoke in `packages/e2e` | Pin 1.63.x: it expects chromium revision 1243, the revision preinstalled at `/opt/pw-browsers` here; 1.66 wants 1259 and fails to launch without `executablePath` [VERIFIED: `browsers.json` of 1.58-1.65 compared, launch error observed] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| gltf-transform `simplify()` | custom call to `simplifyWithAttributes` (recommended) | gltf-transform's wrapper is position-only; measured stalls of 1.3x to 3x over target (orchard-cluster 3756 vs 1200) and smeared UVs on detailed models |
| `gltfpack` (npm 1.3.0 wasm) | gltf-transform + sharp | gltfpack cannot do the luma/saturation normalisation, yaw bake or footprint normalise the spec asks for; would need a second pass anyway |
| WebP | KTX2/Basis | Deferred by CONTEXT; revisit only if texture memory (about 65 MB for all 65 models uncompressed) is a problem on a real phone |
| Pipeline as `.mjs` | TypeScript + tsx (recommended) | Root ESLint gives `.mjs` only the recommended rules and no Node globals (`process`, `console` would be `no-undef` errors); TS gets typescript-eslint and the structural gates; still a Node ESM script |

**Installation:**
```bash
# tools/asset-pipeline/package.json (new workspace package; add "tools/*" to pnpm-workspace.yaml)
pnpm --filter @gape/asset-pipeline add @gltf-transform/core@4.5.1 @gltf-transform/functions@4.5.1 @gltf-transform/extensions@4.5.1 meshoptimizer@1.3.0 sharp@0.35.6
pnpm --filter @gape/asset-pipeline add -D tsx vitest typescript @types/node
pnpm --filter @gape/e2e add -D @playwright/test@1.63.0
```

**Version verification:** `npm view` run this session for every package above; publish dates in the table. [VERIFIED: npm registry]

## Package Legitimacy Audit

> `gsd_run query package-legitimacy check` returned `SUS` for every package, **including packages already in the repo (`tsx`, `@types/node`)**, with the single reason `unknown-downloads`. The cause is environmental: the sandbox proxy returns HTTP 403 for `api.npmjs.org` (download statistics), so `weeklyDownloads` is always null. All other signals are clean (exists, repo URL present, not deprecated, no `postinstall`/`install` script). Verdicts below are therefore my reading of the evidence, not the seam's.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| @gltf-transform/core, /functions, /extensions | npm | years (4.5.1 published 2026-09-28) | not retrievable (stats host blocked) | github.com/donmccurdy/glTF-Transform | SUS (seam, `unknown-downloads` only) / OK on evidence | Approved; planner: verify by lockfile pin and `pnpm install --frozen-lockfile`, no human checkpoint needed |
| meshoptimizer | npm | years | not retrievable | github.com/zeux/meshoptimizer | SUS (seam) / OK on evidence | Approved, same note; it is also a dependency of `@types/three` 0.184.1 (`~1.1.1`) |
| sharp | npm | years | not retrievable | github.com/lovell/sharp | SUS (seam) / OK on evidence | Approved; no install script, prebuilt binaries via optional `@img/*` deps |
| @playwright/test | npm | years | not retrievable | github.com/microsoft/playwright | SUS (seam) / OK on evidence | Approved |
| tsx, @types/node, vitest | npm | already installed in the repo | n/a | github.com/privatenumber/tsx, DefinitelyTyped | SUS (seam, same cause) | Already approved by earlier phases |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** all, for the environmental reason above. Package names here were first named by CONTEXT (locked decision) or already in the repo, and confirmed against the registry and official repositories; they are not WebSearch-discovered. Autopilot has no human, so the planner should add an automated step (`pnpm install --frozen-lockfile` and `npm view <pkg> dist.integrity` against the committed lockfile) instead of `checkpoint:human-verify`.

## Measured Spike Results

All numbers were produced this session on this container (4 CPUs, Node 22.23.5, headless Chromium/SwiftShader, no GPU). Scratch code lived in `/tmp/gp`, `/tmp/gtx`, `/tmp/e2e`; nothing was left in the repo.

### Source models (all 122)
| Fact | Value |
|------|-------|
| Files / total size | 122 / 409 MB (2.3 to 5.7 MB each) |
| Triangles | exactly 40,000 per model |
| Texture | one 2048x2048 PNG, RGB (no alpha), no ORM/normal/emissive |
| Meshes / materials / nodes | 1 / 1 / 2 (root `world` + mesh node, identity transform) |
| Bounding box | longest side 0.978 to 0.989, centred on origin on all three axes (min y = -height/2) |
| Mean sRGB luma of base colour (256 px downsample) | min 0.163, median 0.451, max 0.736; **17 of 122 below the UI-SPEC floor 0.30**, none above 0.85 |
| Aspect | long axis on x for most vehicles; `pickup-truck`, `city-bus`, `school-bus`, `dump-truck`, `semi-truck`, `shipping-container` are long on z |

### Conversion at recommended budgets (65 models, `Permissive`, uv weight 1, normal weight 0.5, WebP q80 effort 6)
| Budget table | small | medium | large | huge | tower | Total | Average | Max single | Build time |
|--------------|-------|--------|-------|------|-------|-------|---------|-----------|-----------|
| CONTEXT ceilings (600/1200/2500/4000/6000 tris; tex 256/256/512/512/512) | 7 models 79 KB | 18 / 389 KB | 10 / 417 KB | 22 / 1211 KB | 8 / 782 KB | **2.88 MB** | 44 KB | 128 KB | 19.7 s |
| **Recommended S (300/700/1400/2200/3200 tris; tex 256/256/512/512/512)** | 7 / 60 KB | 18 / 300 KB | 10 / 323 KB | 22 / 885 KB | 8 / 588 KB | **2.16 MB** | **33 KB** | 100 KB | 18.8 s |
| Intermediate R (400/900/1800/3000/4500 tris; same textures) | 7 / 67 KB | 18 / 337 KB | 10 / 358 KB | 22 / 1034 KB | 8 / 682 KB | 2.48 MB | 38 KB | 114 KB | 19.0 s |

Maximum simplification error (meshopt units, relative to mesh scale) with `Permissive`: 0.156 worst (`cafe-chair` at 300 tris), 0.04 for large and above. Without `Permissive` six models missed their target by up to 3x and carried error up to 0.94. Output is byte-deterministic across two runs on this machine (sha256 prefixes identical for 3 models).

Per-output structure (checked by re-reading the GLBs): `EXT_meshopt_compression`, `EXT_texture_webp`, `KHR_mesh_quantization` all in `extensionsRequired`; vertices compacted (sedan 1400 tris / 1061 verts); texture mime `image/webp`.

### Visual risk (viewed contact sheets, raw vs converted, 280 px cells which is about 3x in-game size)
- At S budgets the sedan, pickup, bus, two-story-office, eight-story-office, supertall-skyscraper, medium-tree and newsstand-kiosk are indistinguishable from the 40k originals.
- Fine-detail small props degrade first: `fire-hydrant` at 600 to 1200 tris with plain `simplify()` was visibly warped; with `Permissive` at 1200 it is clean; `stop-sign` shows distorted 3D lettering at 600 tris (and has **no pole**, so it is excluded from the mapping). No texture seams or UV stretching were visible at the chosen weights; uv weight 0.25 with normal weight 0.1 produced dark shading smears on flat plates (stop-sign), so keep uv 1 / normal 0.5.
- Models read dark under the project light rig (as UI-SPEC predicts); the 17 low-luma textures get gains from x1.01 to x1.42 (worst `hvac-unit` 0.212 → x1.42, `lawn-ornament` x1.35, `traffic-light` x1.30).

### City-scale render budget (real `CITY`, real `updateVisibleChunks`, camera grid every 6 units, 390x844 and 844x390, proposed mapping with S triangle counts)
| Stage (radius) | Visible tris mean / max (portrait) | Visible tris mean / max (landscape) |
|----------------|-------------------------------------|--------------------------------------|
| 0 Pothole (1.5) | 115k / 167k | 118k / 162k |
| 1 Manhole (2.0) | 140k / 213k | 145k / 199k |
| 2 Sinkhole (2.7) | 171k / 264k | 178k / 257k |
| 3 Crater (3.8) | 215k / 348k | 229k / 348k |
| 4 Abyss (5.2) | 266k / 411k | 288k / 417k |

Whole city (all 902 props) is 593k triangles. With the CONTEXT ceilings instead of S the Abyss max would be about 550k. Prop draw calls (distinct visible (archetype, model) slots) peak at 52 across all stages; 53 slots exist for the 17 archetypes. Counts come from chunk visibility, which over-reports against a pure frustum test, so real on-screen numbers are lower. Visible props: mean 175 / max 257 at Pothole, mean 406-438 / max 624-648 at Abyss (902 total). [VERIFIED: temporary vitest run, deleted]

### Load behaviour under CDP "Fast 4G" (latency 165 ms, 9 Mbit/s x 0.9 = 1,012,500 B/s, 4x CPU throttle, 390x844 @3x, headless SwiftShader, gzip-serving static server)
| Measurement | Result |
|-------------|--------|
| Play button visible, current build, no throttle | 196 ms |
| Play button visible, throttled | **1,572 ms** (FCP 1,568 ms, DOMContentLoaded 821 ms) |
| Entry JS / CSS (gzip) | 316,463 B / 2,647 B |
| Physics chunk (gzip), `rapier-*.js` | 1,643,374 B; finishes at 2,753 ms throttled |
| 65 model files (2.2 MB) fetched sequentially | 13.2 s |
| ... with 4 concurrent fetches | 3.7 s |
| ... with 6 concurrent fetches | **2.9 s** (HTTP/1.1 static server; HTTP/2 would be at or below this) |

Consequence: with physics first (UI-SPEC) and 6 concurrent model fetches, the city is fully upgraded at about 2.75 + 2.9 = 5.7 s on this profile, with the Title interactive at about 1.6 s. [VERIFIED: spike scripts] The "9 Mbit/s, 165 ms" definition of DevTools Fast 4G comes from a secondary source [CITED: debugbear.com/blog/chrome-devtools-network-throttling]; the 0.9 factor on throughput is my assumption [ASSUMED].

### JS-side transition cost (node, real engine)
`startRound()` (reset game + reset physics + start rivals) takes 0.5 to 1.5 ms after the first call (4 ms cold); `toTitle()` about 0.4 ms. The hitch risk on transitions is therefore GPU-side first use (shader compile, texture upload, buffer upload), not game logic. [VERIFIED: temporary vitest run, deleted]

### Browser prototype of the runtime path (sedan, 6 instances, three 0.184 in headless Chromium)
GLTFLoader with MeshoptDecoder loaded the quantised/WebP GLB in 32 ms; `initTexture` 4 ms; `compile` 3.6 ms; first render 17 ms (SwiftShader). `renderer.info`: 1 draw call, 1 program, 1 texture, 1 geometry, 10,800 triangles (6 x 1,800). Texture was 512x512 sRGB with `flipY=false`. Position attribute after the bake was `Float32Array`, bbox base at y = -0.7 (hull-centred). [VERIFIED: /tmp/gp/spike/page/proto.html]

## Asset Pipeline Design (CITY-05)

### Package layout
```
tools/asset-pipeline/                 # add "tools/*" to pnpm-workspace.yaml
├── package.json                      # @gape/asset-pipeline, private, type: module, scripts: convert/check/report/test/typecheck
├── tsconfig.json                     # extends ../../tsconfig.base.json, types: ["node"]
├── README.md                         # add-a-new-asset walkthrough, budgets table, troubleshooting
├── assets.json                       # the checked-in asset list (below)
└── src/
    ├── cli.ts                        # arg parsing, dispatch (convert | check | report)
    ├── assetList.ts                  # types + validateAssetList (pure)
    ├── budgets.ts                    # CLASS_BUDGETS, TEXTURE_LUMA_MIN/MAX, TEXTURE_GAIN_MAX, TEXTURE_SATURATION, FIT_FILL_WARN, ZONE_CONTRAST_WARN
    ├── bake.ts                       # yaw rotate, anchor, normalise-to-unit-footprint (pure over arrays)
    ├── simplify.ts                   # simplifyWithAttributes wrapper
    ├── texture.ts                    # lumaGain (pure) + sharp resize/normalise/webp
    ├── convert.ts                    # one model: stages composed, each <= 20 lines
    ├── outputs.ts                    # content hash, filename, stale-file pruning, index write, skip-if-unchanged
    ├── report.ts                     # fill ratio, luma, size table (warn-only)
    └── __tests__/                    # vitest, node env
```
The fit maths used by both the report and the runtime (uniform contain, height fit, fill ratio) lives in `packages/shared/src/modelFit.ts` (pure, tested to the 80% coverage gate, exported from the shared index) so the pipeline and the client import one implementation. The pipeline depends on `@gape/shared` (tools → shared, same direction as apps → shared).

### `assets.json` row schema
```json
{
  "version": 1,
  "assets": [
    { "id": "sedan", "src": "sedan.glb", "archetype": "car", "class": "large", "yaw": 0 },
    { "id": "pickup-truck", "src": "pickup-truck.glb", "archetype": "car", "class": "large", "yaw": 90 },
    { "id": "street-lamp", "src": "street-lamp.glb", "archetype": "lamp", "class": "medium", "yaw": 0, "fit": "height", "anchor": "base" },
    { "id": "fire-hydrant", "src": "fire-hydrant.glb", "archetype": "hydrant", "class": "medium", "yaw": 0, "tris": 1000 }
  ]
}
```
| Field | Required | Meaning |
|-------|----------|---------|
| `id` | yes | `^[a-z0-9-]+$`, unique; also the output name stem (rejects `..`, separators) |
| `src` | yes | file name inside `--src` (no path separators) |
| `archetype` | yes | manifest archetype id; the client reads the model list per archetype from the generated index, in row order |
| `class` | yes | `small|medium|large|huge|tower`: picks default triangle and texture budget |
| `yaw` | yes | 0, 90, 180, 270: rotation about +y baked in so the long axis is on x (and, where known, the front faces +x) |
| `tris` | no | override, must be <= the class ceiling (CONTEXT: 600/1200/2500/4000/6000) |
| `tex` | no | override 128/256/512 |
| `fit` | no | `contain` (default, UI-SPEC) or `height` (slender props, see Pitfall 8) |
| `anchor` | no | `bbox` (default) or `base` (centre x/z on the bottom 6% of vertices; only `street-lamp` needs it) |
| `doubleSided`, `lumaException` | no | UI-SPEC escape hatches (the latter requires a reason string) |

A model shared by two archetypes (`large-oak` for `tree` and `bigtree`) gets one row per archetype use only if the yaw differs; otherwise list it once and let the client's archetype mapping reference it: recommended simplest rule is **one row per file, `archetype` is its primary home**, plus an optional `alsoFor: ["bigtree"]` array. (Both appear in the index so the client lists the model for both.)

### CLI
```
pnpm --filter @gape/asset-pipeline convert -- --src /root/gape-raw-assets [--only id,id] [--force]
pnpm --filter @gape/asset-pipeline check            # validate assets.json + committed outputs, needs no raw files
pnpm --filter @gape/asset-pipeline report -- [--src dir]   # size, luma, fill, error table; warn-only
```
`convert` skips a model when the raw file hash, the row, and the pipeline version in the existing index entry all match (so adding one asset converts one file), writes `apps/client/public/models/<id>.<sha8>.glb`, deletes outputs no index entry references, and rewrites `apps/client/src/content/modelIndex.json`.

### `modelIndex.json` entry (generated, committed)
```json
{ "id": "sedan", "archetype": "car", "class": "large", "file": "sedan.78a8b9f0.glb", "bytes": 36312,
  "tris": 1400, "verts": 1061, "tex": 512, "bbox": [1, 0.393, 0.54], "yaw": 0, "fit": "contain",
  "simplifyError": 0.012, "luma": 0.41, "gain": 1.0, "srcSha": "…", "pipeline": 1 }
```
Putting `archetype`, `fit` and `tris` in the generated index lets the client test the visible-triangle budget and the manifest read model lists without a second hand-maintained mapping.

### Conversion stages (one `convert.ts` function per stage)
1. Read GLB; strip metallic-roughness, normal, occlusion, emissive textures.
2. `weld()` (gltf-transform), then own simplify: `MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, attrs[nx,ny,nz,u,v], 5, [0.5,0.5,0.5,1,1], null, targetIndexCount, 1.0, ['Permissive'])`.
3. Bake yaw, centre x/z (bbox or base anchor), base to y=0, uniform scale so the larger horizontal extent is 1.
4. Texture: sharp `resize(N,N,{kernel:'lanczos3'})`, `removeAlpha()`, mean luma from `stats()`, `linear(gain,0)` with gain `min(1.6, 0.30/luma)` only below 0.30, `modulate({saturation:1.15})`, `webp({quality:80,effort:6})`; set mime and add `EXTTextureWebP` as required.
5. `prune()`, `dedup()`, then `meshopt({encoder, level:'high'})` (reorders, quantises, compresses). Write binary.

### Tests and CI
| Test | Where | Needs raw? |
|------|-------|-----------|
| asset list validation: unique ids, id regex, no path separators in `src`, class known, yaw in {0,90,180,270}, `tris` <= class ceiling, `tex` allowed, archetype non-empty; the real `assets.json` passes | `tools/asset-pipeline` | no |
| budget table monotonic and <= CONTEXT ceilings; total/avg constants | same | no |
| `lumaGain`: floor 0.30, cap 1.6, none above 0.85, saturation constant | same | no |
| yaw/anchor/normalise maths on arrays | same | no |
| **synthetic end-to-end**: build a small GLB in-test with gltf-transform (about 2,000-triangle sphere + 64x64 PNG made by sharp), run `convert`, assert triangles <= budget, extensions present, texture is WebP at the target size, base y = 0, x/z centred, larger horizontal extent 1, yaw 90 swaps the long axis, same input gives the same hash | same | no |
| committed-asset check: every index entry has its file, `bytes` matches, sha8 in the name matches the content, no orphan `.glb` in `public/models`, per-model bytes and tris within the class ceiling, total <= 8 MB, mean <= 100 KB, luma >= 0.30 or `lumaException`, every archetype in the manifest has >= 1 model (success criterion 1), every row's archetype exists | `apps/client/src/__tests__/modelAssets.test.ts` | no |
| model-load: parse a committed GLB with GLTFLoader in node, bake, fit, assert hull containment (Code Examples) | client | no |

`turbo run test` and `typecheck` already iterate every workspace package with those scripts, so the tools package joins CI with no workflow change. Re-generation is **not** checked in CI (raw files are absent and libwebp output could differ across sharp versions); only the committed outputs and their index are.

### README outline (CITY-05 deliverable)
1. What it does and the budgets table. 2. Prerequisites (Node 22, `pnpm install`). 3. Generate a model (Tripo3D, outside this repo). 4. Add: copy the raw GLB to a scratch dir, add a row to `assets.json`, `pnpm --filter @gape/asset-pipeline convert -- --src <dir> --only <id>`, run `report`, commit `public/models` and `modelIndex.json`. 5. Orientation: `report` prints the bbox aspect and a suggested yaw for elongated hulls; front/back cannot be detected, view the model in any glTF viewer and set `yaw` 0 or 180 by eye. 6. Troubleshooting (target not reached, texture too dark, model too slender: `fit: height`). 7. Run the game and look.

## Archetype ↔ Model Mapping Proposal

Hull boxes are the existing manifest numbers; fill is the uniform-contain fit of the model's normalised bounding box into the hull box (min over the three axes; 1.0 is perfect), computed from the real bounding boxes with the elongated-hull yaw rule. [VERIFIED: /tmp/gp/spike/mapping.mjs over inspect.json]

### Existing 17 archetypes: 55 models, every one covered (success criterion 1)
| Archetype (hull W x H x D) | Models (yaw) | Min fill | Notes |
|----------------------------|--------------|----------|-------|
| pebble (0.7 x 0.4 x 0.7) | landscaping-rock | 0.89 | |
| cone (0.8 x 1.0 x 0.8) | traffic-cone | 0.81 | |
| can (0.3 x 0.35 x 0.3) | bollard-fence-post, parking-meter | 0.25-0.42 | tiny posts, about 7 px on a phone; no 122-model name is a can; taste call |
| litter (0.9 x 0.5 x 0.9) | jersey-barrier, cafe-chair, lawn-ornament | 0.35-0.47 | street clutter; also on roads, so no vegetation here |
| bin (1.1 x 1.1 x 1.1) | curbside-trash-can, wheelie-recycle-bin | 0.66-0.69 | |
| lamp (0.5 x 3.2 x 0.5) | street-lamp (`fit: height`, `anchor: base`), floodlight-mast (`fit: height`) | contain gives 1.0 m tall lamp | see Pitfall 8 |
| hydrant (0.6 x 0.9 x 0.6) | fire-hydrant (1000 tris) | 0.93 | fine detail, give it more triangles |
| bench (1.8 x 0.8 x 0.7) | park-bench, bus-stop-bench | 0.53-0.82 | long on x already |
| sign (0.6 x 2.6 x 0.6) | street-sign, traffic-light (both `fit: height`) | contain gives 1.4 m tall | `stop-sign` has no pole: excluded |
| crate (2 x 1.8 x 2) | dumpster, shipping-container, hvac-unit | 0.60-0.95 | |
| car (3 x 1.4 x 1.5) | sedan, suv, compact-hatchback, minivan, pickup-truck (90), kei-smart-car | 0.78-0.94 | CONTEXT's list; yaw 90 only for the pickup |
| tree (2.8 x 4 x 2.8) | medium-tree, large-oak, ornamental-small-tree | 0.87-0.92 | CONTEXT's list |
| kiosk (3.6 x 3 x 3.6) | newsstand-kiosk, ticket-booth, atm-kiosk, food-cart, enclosed-bus-shelter | 0.45-0.88 | |
| bus (4.8 x 2.2 x 1.9) | city-bus (90), school-bus (90), box-delivery-truck, food-truck, dump-truck (90), rv-motorhome | 0.57-0.89 | all huge-class vehicles |
| bigtree (4.8 x 6 x 4.8) | large-oak, medium-tree (shared files with `tree`) | 0.81-0.88 | |
| building (3.6 x 4 x 3.6) | two-story-office, bank-branch, two-story-house, townhouse-unit, brownstone-rowhouse, mcmansion, garden-apartment, drugstore | 0.60-0.81 | 14 buildings, 8 models |
| tower (5 x 8.5 x 5) | eight-story-office, high-rise-apartment-tower, four-story-apartment, mid-rise-hotel, slum-midrise, hospital-wing, supertall-skyscraper, sit-down-restaurant | 0.70-0.93 | 18 towers, 8 models; the plate-based skyscrapers (`office-skyscraper`, `luxury-hotel-tower`, `twin-tower-complex`) are excluded: the ground plate eats the footprint |

Models ending up with the highest class among their archetypes use that class's budget (`large-oak` is huge-class because of `bigtree`).

### New archetypes worth adding (optional plan, last, after the swap works)
Append rules at the **end** of `PROP_RULES`: the placer runs rules in order on one stream with overlap rejection against earlier props, so every existing prop keeps its position (verified by reading `place.ts`/03-03 summary: "both draws always happen so the stream never depends on filter outcomes"); only uids after chunk sort shift. Each needs a manifest row (hull, class, points, `id`), a rule row, an entry in the `ALLOWED` zone table of `cityContent.test.ts`, and a green `stageTuning.test.ts`.

| New id | Hull W x H x D, class | Zone and rule | Models | Fit |
|--------|----------------------|---------------|--------|-----|
| mailbox | 0.9 x 0.9 x 0.9, medium | sidewalk line, spacing 20, chance 0.4 | mailbox, newspaper-vending-box | 0.49-0.80 |
| bicycle | 1.6 x 0.85 x 0.6, medium | sidewalk line, chance 0.3 | parked-bicycle, e-scooter | 0.70-0.79 |
| planter | 1.0 x 1.0 x 1.0, medium | sidewalk/plaza scatter | flower-planter | 0.88 |
| shrub | 1.2 x 0.7 x 1.2, medium | park scatter | shrub-bush, orchard-cluster, small-tree-grove | 0.61-0.81 |
| picnic | 1.7 x 0.8 x 1.7, medium | park scatter | picnic-table | 0.89 |
| fountain | 3.6 x 3.2 x 3.6, huge | plaza, one per plaza | fountain | 0.99 |

Skipped on purpose: `stop-sign` (no pole), plate-based skyscrapers, stadiums/arenas/power-plant/cooling-tower (too wide for the lots: lot interior is about 8 x 8 units), `dog-small`, `swing-set`, `playground-slide`, `gazebo`, `garden-shed`, `motorcycle`, `moped-vespa`, `limousine`, `semi-truck`, `boat-on-trailer`, `gas-pump*` and the remaining low-rise buildings: all convert fine and are reserved for later archetypes. Unused names (57): auto-repair-shop, bar-stool-cluster, big-box-store, bleacher-stand, boat-on-trailer, bungalow, car-wash-bay, cathedral, chapel, community-hall, convention-hall, cooling-tower, corner-store-bodega, corporate-hq, detached-garage, diner, dog-small, domed-stadium, drive-thru-kiosk, duplex-house, factory-plant, fire-station, full-gas-station, garden-shed, gas-pump-canopy, gas-pump, gazebo, hardware-store, large-church, limousine, luxury-condo-lowrise, luxury-hotel-tower, mall-section, midrise-apartment, mixed-use-superblock, moped-vespa, motorcycle, office-skyscraper, open-stadium, park-fence, parking-garage, phone-charging-booth, playground-slide, power-plant, sapling, school-wing, semi-truck, small-arena, small-cinema-multiplex, stadium, stop-sign, strip-mall-storefront, supermarket, swing-set, tiny-house-adu, townhome-row, twin-tower-complex.

### Budget table (recommended)
| Class | Default tris | Ceiling (CONTEXT) | Texture | Measured avg KB |
|-------|-------------|-------------------|---------|-----------------|
| small | 300 | 600 | 256 | 8.6 |
| medium | 700 | 1,200 | 256 | 16.7 |
| large | 1,400 | 2,500 | 512 | 32.3 |
| huge | 2,200 | 4,000 | 512 | 40.2 |
| tower | 3,200 | 6,000 | 512 | 73.5 |

Defaults sit below CONTEXT's "~" numbers because on a phone a 0.4-unit cone is about 8 px tall at Pothole and about 4 px at Abyss (view is 18 world units across the short side at radius 1.5, growing as `(r/1.5)^0.7`), so extra triangles are sub-pixel; the CONTEXT numbers stay as validation **ceilings**, and fine-detail items (hydrant 1000) can use a row override. The binding budget is the visible total, tested below.

## Architecture Patterns

### System Architecture Diagram
```
 BUILD TIME (manual, by Joshua)                         RUNTIME (browser)
 ───────────────────────────────                        ─────────────────────────────────────────────
 raw GLB (--src, never committed)                        index.html ─► entry JS (316 KB gz) ─► Title paints
        │                                                                  │
        ▼                                                                  ├─ idle ─► ensurePhysics (rapier chunk 1.64 MB gz)
 assets.json row ─► tools/asset-pipeline                                   │                │ settles
   weld ► simplifyWithAttributes(Permissive)                               │                ▼
   yaw/anchor/normalise ► texture luma+WebP                                │      startModels(): lazy chunk (GLTFLoader + MeshoptDecoder)
   prune/dedup ► meshopt (quantise+compress)                               │                │  order: nearest-to-spawn, small first
        │                                                                  │                │  6 concurrent fetches of /models/<id>.<hash>.glb
        ▼                                                                  │                ▼
 public/models/<id>.<sha8>.glb  +  modelIndex.json ───────────────────────►│        decode ► bake (dequantise, node matrix, uniform fit)
        │ (committed)                                                      │                │  per (archetype, model) fitted geometry
        ▼                                                                  │                ▼
 CI: modelAssets.test, budget tests                                        │      upload queue: ONE model per frame (initTexture)
                                                                           │                │ ready ► store notifies slot
                                                                           ▼                ▼
   pose buffer (poses) + cullState ──► Props: for each (archetype, model) slot ──► slot renders  primitive InstancedMesh  OR  model InstancedMesh
   (unchanged, physics writes)           visibleSlice(slotList) ► writeInstances          (swap = one React commit, same instance matrices)
                                                                           │
   Quality governor (useFrame): frame ms ► tier ► setDpr (same task, before R3F render)
   Warm-up: compileAsync(scene, camera) with hidden zero-count textured instanced mesh (one program)
```

### Recommended client structure (all files <= 200 lines; functions <= 20 lines)
```
apps/client/src/
├── content/
│   ├── modelIndex.json        # generated by the pipeline
│   ├── models.ts              # typed view of the index: modelsFor(archetype), modelUrl(entry), variants count
│   └── manifest.ts            # rows gain `variants` (see Pitfall 10); fallback tints stay
├── models/
│   ├── bake.ts                # toFloat, bakeGltf, fitGeometry (pure three, node-testable)
│   ├── loader.ts              # LAZY: GLTFLoader + MeshoptDecoder, loadModel(url)
│   ├── store.ts               # per-model status 'idle|loading|ready|failed', subscribe(id), geometry/material cache (cache owns GPU resources)
│   ├── order.ts               # load order: min prop distance to origin, then small class first (pure)
│   ├── queue.ts               # concurrency 6 fetch, one-upload-per-frame pump (pure scheduler + hook)
│   └── slots.ts               # partition propsByDef into (archetype, modelIndex) slot lists; static
├── scene/
│   ├── Props.tsx              # maps slots to <PropSlot/>
│   ├── PropSlot.tsx           # primitive or model mesh for one slot
│   ├── instances.ts           # writeInstances (moved from Props.tsx), markUploaded
│   ├── ModelWarmup.tsx        # hidden zero-count textured instanced mesh + compileAsync on idle
│   ├── ModelPump.tsx          # useFrame: initTexture one ready model per frame
│   ├── Quality.tsx            # DPR governor driver
│   └── quality.ts             # pure DPR state machine
├── game/modelBoot.ts          # startModels() after physics settles; mirrors physicsBoot.ts
```

### Pattern 1: Slot per (archetype, model), primitive fallback swapped in one commit
**What:** `slots.ts` groups each archetype's `CityProp[]` by `modelIndex(variant)`; a `PropSlot` owns one InstancedMesh and calls the existing `visibleSlice(list)` + `writeInstances`. While `status !== 'ready'` it renders the primitive geometry (`geometryFor(def)`, shared across slots of the archetype, vertex-colour Lambert as today); when the store says ready it renders the model geometry/material. Same instance matrices because both geometries are centred on the hull origin.
**When to use:** always; it keeps `propCulling`, the pose buffer and physics untouched.
**Why conditional render rather than toggling two meshes:** a mounted model mesh begins with `seen = {pose:-1, cull:-1}`, so its first `useFrame` writes the matrices before R3F renders (callbacks run before the automatic render). Set `count = 0` in a layout effect as insurance.

### Pattern 2: Bake once at load
**What:** after `GLTFLoader` parses, take the first mesh, convert position/normal/uv to `Float32`, apply `mesh.matrixWorld` (undoes the quantisation node transform), then per archetype use: compute bbox, translate to centre x/z and base 0, uniform scale by `fitScale`, translate `-H/2`. Material per model: `MeshLambertMaterial({ map, color: gain })`.
**Why:** one cheap CPU pass at load; instances then need only the pose matrix.

### Pattern 3: One shared textured program, warmed up in Title idle
Three's program cache is keyed by parameters, not material identity. All model materials (map, instanced, no instance colour, same light count) share one program. Mount a `ModelWarmup` with an `InstancedMesh(count=0)` using a 1x1 white `DataTexture` map; call `gl.compileAsync(scene, camera)` in `requestIdleCallback`. `compile` traverses all meshes (visibility irrelevant) and only `traverseVisible` for lights. [VERIFIED: three/src/renderers/WebGLRenderer.js:1372-1470]

### Pattern 4: Pure governor, thin driver
`quality.ts`: `step(state, { frameMs, nowMs, suppressed }) → state` with the UI-SPEC constants; `Quality.tsx` feeds it from `useFrame((s, delta) => …)` and calls `state.setDpr(tier)`. R3F applies `setDpr` synchronously (`gl.setPixelRatio` + `gl.setSize` in a store subscription) so doing it inside a frame callback resizes before R3F's automatic render in the same task. [VERIFIED: @react-three/fiber events-b389eeca.esm.js:1150-1166]. Keep `<Canvas dpr={number}>` constant: `configure()` re-calls `setDpr` whenever the prop differs from the store [VERIFIED: events-b389eeca.esm.js:15712].

### Anti-Patterns to Avoid
- **Disposing model geometry/material/texture in component cleanup:** the cache owns them; StrictMode double-mount or Play Again would force re-upload (UI-SPEC forbids dispose on reset).
- **Setting instance colours on a model mesh:** `instanceColor !== null` changes the program key and forces a second compile; never call `setColorAt` on model meshes.
- **Using gltf-transform `simplify()`:** position-only, stalls on seams (Pitfall 1).
- **Per-instance scale or per-model non-uniform stretch:** bake the fit into geometry; UI-SPEC wants no stretch.
- **Fetching `modelIndex.json` at runtime:** import it (bundled, about 13 KB) so the first model request is one RTT after the lazy chunk, not two.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Mesh simplification | custom decimation | `MeshoptSimplifier.simplifyWithAttributes` + `Permissive` | seam handling, error metrics; hand-rolled collapse loses UVs |
| Geometry compression | custom quantiser/packer | gltf-transform `meshopt()` + three `MeshoptDecoder` | filters, octahedral normals, reorder are subtle |
| Texture resize/encode | canvas/WebGL in Node | sharp (lanczos3, libwebp) | one call, deterministic |
| GLB parse in browser | own parser | three `GLTFLoader` (+ meshopt decoder, WebP, quantization built in) | all three extensions supported at 0.184 |
| Hashing | own | `node:crypto` sha256 | trivial, but do not invent a scheme |
| Static gzip server for e2e | `vite preview` | 25-line `node:http` + `zlib.gzipSync` (spiked) | `vite preview` does not compress, so throttled timings would be about 3x pessimistic vs production |
| Network/CPU throttling | proxy tools | CDP `Network.emulateNetworkConditions` + `Emulation.setCPUThrottlingRate` | exact, in-process |
| Frustum/chunk culling | per-model culling | existing `propCulling` chunk mask | already compacts per archetype; slots reuse it |

**Key insight:** every hard part (simplify, compress, decode, upload scheduling) has a library; the only custom code is glue: slot partition, fit maths, the governor state machine and the tests that pin budgets.

## Runtime State Inventory

Not a rename/refactor/migration phase: omitted. (Primitive geometry stays as the fallback, so no data or registered state changes.) One adjacent note: `localStorage['gape.dpr']` is new client state; reading must validate against the tier list.

## Common Pitfalls

### Pitfall 1: gltf-transform `simplify()` stalls and smears
**What goes wrong:** Targets missed by up to 3x (orchard-cluster 3,756 vs 1,200 target, hvac-unit 2,596 vs 2,500) with error up to 0.94; hydrant and planter visibly warped.
**Why it happens:** the wrapper simplifies by position only, so vertices split by normal/UV seams act as borders.
**How to avoid:** call `simplifyWithAttributes` with `Permissive`, weights `[0.5,0.5,0.5,1,1]`; do **not** add `Prune`: the next `meshopt()` encode then asserts (`encodeVertexBufferLevel` "Assertion failed") [VERIFIED: reproduced].
**Warning signs:** `simplifyError` > 0.1 or `tris` in the index > 5% over target (the report and the `check` command flag both).

### Pitfall 2: Quantised geometry out of GLTFLoader
**What goes wrong:** Reusing `mesh.geometry` directly draws the model at the wrong size and place (node scale about 0.5 and translation are dropped), and `applyMatrix4` on normalised `Int16`/`Uint16` attributes clips.
**Why it happens:** gltf-transform `meshopt()` always quantises (position 14 bit, uv 12 bit, normal 8 bit) and compensates with a node transform [VERIFIED: meshopt.ts, parse output `pos Int16Array true uv Uint16Array true scale 0.4986`].
**How to avoid:** copy attributes to `Float32` first, then `applyMatrix4(mesh.matrixWorld)`, then fit.

### Pitfall 3: Pose origin is the hull centre
**What goes wrong:** Models float or sink by half the hull height.
**Why:** `seedPoses` writes `y = height / 2` and instances are drawn at that pose [VERIFIED: propsRuntime.ts:60 `poses[o + 1] = (DEF_HEIGHT.get(p.defId) ?? 0) / 2;`].
**How to avoid:** after fitting, `translate(0, -hullHeight/2, 0)` so the model's base is at the hull bottom.

### Pitfall 4: A second shader compile at swap time
**What goes wrong:** the first textured model swap hitches 20-100 ms on a phone while the Lambert+map+instancing program compiles.
**How to avoid:** the warm-up mesh (Pattern 3) with a placeholder texture so `USE_MAP` is in the key; never put `instanceColor` on model meshes; compile after lights are in the scene.

### Pitfall 5: R3F `dpr` prop fights the governor
**What goes wrong:** the governor lowers DPR, then any `Canvas` re-render re-applies the prop.
**How to avoid:** pass a constant number (the persisted start tier) and drive changes only through `setDpr`; `App` renders once, so it is stable.

### Pitfall 6: Texture and geometry ownership under StrictMode
**What goes wrong:** the existing `useEffect(() => () => geom.dispose(), [geom])` pattern, copied to model slots, disposes shared GPU resources on dev double-mount and on slot swap.
**How to avoid:** only the primitive geometry (per archetype) keeps that pattern at `Props` unmount; model resources live in the store for the page lifetime.

### Pitfall 7: Burst uploads and the swap frame
**What goes wrong:** 6 concurrent fetches finish together; uploading all at once is a long frame.
**How to avoid:** fetch concurrency 6, but a `ModelPump` `useFrame` uploads at most one ready model per frame (`gl.initTexture(map)`; geometry uploads on first draw and is tiny: 300-3,200 tris), then marks it ready. Initial measure: `initTexture` 4 ms for a 512 px texture on SwiftShader.

### Pitfall 8: UI-SPEC "uniform fit inside the box" vs slender hulls
**What goes wrong:** `lamp` hull is 0.5 x 3.2 x 0.5; `street-lamp` is 0.475 wide (arm) by 0.988 tall, so contain-fit gives a 1.0 m lamp (31% of intended); `street-sign` 1.4 m of 2.6 m.
**How to avoid (recommended exception, flagged for the planner):** row field `fit: "height"` scales to the hull height and lets the arm/plate overhang horizontally (arm reaches about 1.3 units from the pole), colliders unchanged because they are primitive and the overhang is in the air. Also `anchor: "base"` for `street-lamp` (its pole sits 0.16 of 0.48 off the bbox centre, about 0.5 world units after scaling; every other checked model is within 0.01). The pipeline report lists overhanging models.

### Pitfall 9: Dark textures
17 of 122 textures have mean luma < 0.30, down to 0.163 (`park-fence`). The pipeline gain (cap 1.6) plus `MODEL_ALBEDO_GAIN` 1.2 handles most; `hvac-unit` (0.212) and `lawn-ornament` (0.222) land at about 0.30-0.34 after the cap. Do not tune per model beyond `lumaException`.

### Pitfall 10: The variant stream and its tests
`assignVariants` draws `floor(rng() * tints.length)` and untinted archetypes always get 0 [VERIFIED: packages/shared/src/city/variants.ts:9-13], so model variety needs a larger range. Add optional `PropDef.variants` (default `tints.length`), set by the client manifest to `max(1,tints) * max(1,models)`; tint index `v % T`, model index `floor(v / T) % M`. Two tests assert the old range and must be updated: `cityPlacement.test.ts` (variant < tint count, line about 300-308) and `propTint.test.ts` (line about 29). Positions are unaffected (separate stream, seed+1). The fallback tints for cars/buildings change because the draw range changes; cosmetic only.

### Pitfall 11: Bandwidth contention on a slow link
The physics chunk is 1.64 MB gz (2.75 s on Fast 4G); starting models concurrently delays Play. UI-SPEC and measurements agree: models start after `ensurePhysics()` settles (success or failure), via `.finally`. Concurrency 6 (4 gives 3.7 s, 1 gives 13 s for 65 models).

### Pitfall 12: Measuring title-interactive honestly
`vite preview` serves uncompressed (1.15 MB JS instead of 316 KB) so throttled time is pessimistic and unlike Vercel. Use a gzip static server over `apps/client/dist`. CDP throttling applies to wire (encoded) bytes. Use the production build (dev serves unbundled modules). Assert `Play` visible, not just `load`, and that no `/models/` request precedes it.

### Pitfall 13: Playwright version vs preinstalled browser
`playwright-core` 1.66 wants chromium-1259; this container has 1243 which matches 1.63.x [VERIFIED]. In CI a fresh `npx playwright install --with-deps chromium` is needed; keep the e2e package **out of the default `test` script** (name it `test:e2e`) so the existing CI jobs stay unchanged.

### Pitfall 14: ESLint on a new package
Root config gives `.mjs` files the JS recommended rules with no `globals` (`process` is `no-undef`), and structural gates apply only to `packages/shared/src/**` (error) and `apps/**/src/**` (warn). Write the pipeline in TypeScript and add a config block `files: ['tools/**/src/**/*.ts']` with the same `softGates`, ignoring `__tests__` length gates like the others. Gates in force: max-lines 200 (skip blanks/comments), max-params 3, max-lines-per-function 20, max-depth 2, max-statements 15, complexity 12.

### Pitfall 15: GLTFLoader in node tests
`GLTFLoader.parse` reaches `self.URL` for WebP textures and `ImageBitmapLoader`, which do not exist in node (`ReferenceError: self is not defined`, reproduced). Two safe options: (a) test the pure bake/fit on a synthetic in-memory `Mesh` with quantised attributes; (b) integration-test a committed GLB with a texture stub: `loader.pluginCallbacks.unshift(() => ({ name: 'stub', loadTexture: () => Promise.resolve(new Texture()) }))` so the stub runs before the built-in WebP extension (works in node 22 with `MeshoptDecoder`, spiked). `pluginCallbacks` is an internal array, so keep it in one test helper.

### Pitfall 16: Chunk culling boxes know only the hull
`chunkBox` pads each prop by its hull circumscribed radius (lamp 0.25) and `CAMERA_SLACK` is 0.5 [VERIFIED: propCulling.ts:18]. A `fit: height` lamp arm overhangs about 1 unit, so at a screen edge the arm can vanish a frame early. Fix: derive a per-archetype `reach` (max horizontal half-extent of the fitted model from the index `bbox` and fit) and use `max(hull, reach)` in `chunkBox`/`CHUNK_PAD`, or raise `CAMERA_SLACK` to about 1.5. Add a test that every fitted model's horizontal extent is inside `chunkBox` padding.

### Pitfall 17: FIT_FILL_WARN wording
UI-SPEC says warn when the fitted model fills "less than 75% of the box on the binding axis", but the binding axis is 100% by construction. Implement it as the **minimum fill over the three axes** (the loosest axis), warn-only; with the recommended mapping 25 of the 57 existing archetype-model pairs fall under 0.75 (the can/litter stand-ins, kiosks, low-rise buildings, bins, a few vehicles) [VERIFIED: /tmp/gp/spike/pairs.mjs]. Treat it as information, not a gate.

### Pitfall 18: HTTP caching on the static host
`public/` files are copied verbatim (no content hash by Vite), so the pipeline's `<id>.<sha8>.glb` naming is what makes them cacheable forever; the host must send `Cache-Control: public, max-age=31536000, immutable` for `/models/*` [ASSUMED: Vercel defaults public assets to `max-age=0, must-revalidate`; no `vercel.json` exists yet]. Add `headers` in a `vercel.json` when deploying; unhashed `index.html` stays revalidated.

## Code Examples

### Bake and fit (verified in headless Chromium and node)
```typescript
// models/bake.ts -- pure three, no DOM. Source: spiked this session (proto.html), GLTFLoader output shape from parse run.
import { BufferAttribute, BufferGeometry, type Mesh } from 'three';

function toFloat(a: BufferAttribute): BufferAttribute {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) {
    out[i * a.itemSize] = a.getX(i);
    out[i * a.itemSize + 1] = a.getY(i);
    if (a.itemSize > 2) out[i * a.itemSize + 2] = a.getZ(i);
  }
  return new BufferAttribute(out, a.itemSize); // getX denormalises Int16/Uint16 normalised attributes
}

/** Float32 copy of the mesh's position, normal and uv in model space (node transform applied). */
export function bakeMesh(mesh: Mesh): BufferGeometry {
  mesh.updateWorldMatrix(true, false);
  const g = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv'] as const) {
    g.setAttribute(name, toFloat(mesh.geometry.getAttribute(name) as BufferAttribute));
  }
  g.setIndex(mesh.geometry.index!.clone());
  return g.applyMatrix4(mesh.matrixWorld);
}
```
```typescript
// shared/src/modelFit.ts -- pure, exported from the shared index (UI-SPEC contain rule + 'height' exception)
export interface Box3Size { w: number; h: number; d: number }
export type FitMode = 'contain' | 'height';

export function fitScale(model: Box3Size, hull: Box3Size, mode: FitMode): number {
  if (mode === 'height') return hull.h / model.h;
  return Math.min(hull.w / model.w, hull.h / model.h, hull.d / model.d);
}
```
Then in `fitGeometry(base, hull, mode, anchor)`: clone, translate so x/z centre (or base-anchor) and min y are 0, `scale(s,s,s)`, `translate(0, -hull.h/2, 0)`.

### Custom simplify (the gltf-transform wrapper is not used)
```typescript
// Source: meshoptimizer 1.3.0 d.ts (simplifyWithAttributes) + spiked recipe
const [indices] = MeshoptSimplifier.simplifyWithAttributes(
  new Uint32Array(prim.getIndices()!.getArray()!), positions, 3,
  attrs /* Float32Array [nx,ny,nz,u,v] per vertex */, 5, [0.5, 0.5, 0.5, 1, 1],
  null, targetTriangles * 3, 1.0, ['Permissive'],
);
```

### Load order (pure)
```typescript
/** Models sorted by the nearest prop to the spawn, ties broken by smaller class first. */
export function loadOrder(entries: readonly { id: string; class: PropClassName }[],
  nearest: ReadonlyMap<string, number>): string[] {
  const rank = (c: PropClassName) => CLASS_ORDER.indexOf(c);
  return [...entries].sort((a, b) => (nearest.get(a.id)! - nearest.get(b.id)!) || rank(a.class) - rank(b.class)).map((e) => e.id);
}
```

### Throttled title-interactive (spiked, `packages/e2e`)
```typescript
// Playwright + CDP. Source: spiked this session against apps/client/dist served with gzip.
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 165,
  downloadThroughput: (9e6 / 8) * 0.9, uploadThroughput: (9e6 / 8) * 0.9 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const t0 = Date.now();
await page.goto(url, { waitUntil: 'commit' });
await page.getByRole('button', { name: 'Play' }).waitFor({ state: 'visible' });
const titleInteractiveMs = Date.now() - t0;                    // measured 1572 ms on the current build
// then: collect page.on('response') for /models/ -> bytes, time of last model, and assert no model response before Play was visible
```
Serve `apps/client/dist` with a small gzip server (`http.createServer` + `zlib.gzipSync` + `content-encoding: gzip`, cached per file); launch with `chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] })` for WebGL.

### Transition smoke (design)
In the page, install a `PerformanceObserver({ entryTypes: ['longtask'] })` and an rAF gap recorder before each action; after tapping Play, Pause, Resume, (round end), Play Again, Quit, wait 500 ms and assert no long task > 50 ms and max frame gap < 4x the run median. Reaching Results quickly needs a build-time hook: build the e2e bundle with `VITE_E2E=1` and expose `window.__gape = { endRoundNow }` guarded by `import.meta.env.VITE_E2E` (dev-only code paths like `?rivals=` already exist for the same reason; the default round is 60 s, `openingTime: 60` in `packages/shared/src/round.ts`). [ASSUMED design; alternative is a 60-70 s test]

### DPR governor skeleton
```typescript
// scene/quality.ts -- pure, constants from UI-SPEC
export const DPR_TIERS = [2, 1.5, 1.25] as const;
export interface Governor { tier: number; frames: number; sumMs: number; lastStepAt: number; settleUntil: number }
export function step(g: Governor, s: { frameMs: number; nowMs: number; suppressed: boolean }): Governor { /* window 90, >20 ms mean, cooldown 3000, settle 1500, outlier 250, floor, one-way */ }
```
Start tier = largest of `DPR_TIERS` at or below `min(devicePixelRatio, 2)`, overridden by a valid persisted tier (`localStorage['gape.dpr']` must be one of the three values, else ignored).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| gltf-transform `simplify()` position-only | `simplifyWithAttributes` + `Permissive` | meshoptimizer 0.2x+ (Permissive flag in current d.ts) | hits budgets on seam-heavy models, no UV smear |
| Draco / uncompressed GLB | `EXT_meshopt_compression` with GLTFLoader decoder | three r12x onward | no wasm Draco decoder (about 300 KB), faster decode |
| PNG/JPEG textures in GLB | `EXT_texture_webp` | three GLTFLoader built-in `GLTFTextureWebPExtension` (line 1502) | 2048 PNG (about 4 MB) → 8-60 KB |
| `renderer.compile` (blocking) | `compileAsync` with `KHR_parallel_shader_compile` | three r13x | non-blocking warm-up; falls back to polling |

**Deprecated/outdated:** Godot reference pipeline (`/root/godot-ref/.../postprocess.mjs`) only strips textures, fits per-item footprint targets and meshopt-compresses; it does not simplify, resize, or WebP-encode, and its `prop_orient.gd` (quarter-turn so vehicles are long on x) is the idea behind the elongated-hull yaw rule here. Reuse ideas, not code (CONTEXT).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Fast 4G = 9 Mbit/s down, 165 ms latency, with a 0.9 throughput factor and equal upload | Measured Spike Results | Title/upgrade timings shift; thresholds in the e2e test would be re-tuned |
| A2 | Vercel serves `public/` with `max-age=0, must-revalidate`, so an immutable header rule is needed | Pitfall 18 | If Vercel already caches long, the `vercel.json` rule is merely redundant |
| A3 | WebP decodes on all target phones (Safari 14+, Chrome/Android) | Standard Stack | Models would fail to load on very old iOS; fallback is the primitive, so game still plays |
| A4 | Front/back facing of vehicles and buildings is not detectable from bounding boxes; 'axis' yaw (0 or half-turn) makes parked direction random anyway | Archetype mapping | Cars could face "wrong" for some models; cosmetic |
| A5 | The proposed model-to-archetype mapping and the six new archetypes are acceptable taste-wise (esp. `can`/`litter` stand-ins) | Archetype mapping | Cosmetic; data-only change in `assets.json` |
| A6 | Phone GPU holds the measured visible-triangle load (mean 115k-288k, max 167k-417k) at 60 fps | Measured Spike Results | If not, lower class budgets or add LOD (deferred); only the phone pass can tell |
| A7 | `VITE_E2E` build hook is acceptable for reaching Results quickly | Code Examples | Alternative is a 60-70 s e2e; small cost |
| A8 | Texture GPU memory about 65 MB for all 65 models (RGBA8 + mips: 256 px 0.35 MB, 512 px 1.4 MB) is fine on a mid-range phone | Standard Stack | If an iOS tab is killed, drop large-class textures to 256 or move to KTX2 (deferred) |

## Open Questions (all RESOLVED for autopilot)

1. **Uniform contain-fit vs slender props (lamp, sign)** - RESOLVED: add a `fit: 'height'` row option (and `anchor: 'base'`) as a documented exception to UI-SPEC; colliders unchanged; culling reach derived from the fitted model (Pitfalls 8 and 16).
2. **Where does the archetype→model list live, so that "add a row" is enough (SC2)?** - RESOLVED: in `assets.json` (`archetype` field, row order), emitted into the generated `modelIndex.json`; the client manifest reads it and sets `variants`; no hand-kept second list.
3. **How do models get chosen "by the seeded variant stream"?** - RESOLVED: extend `PropDef.variants` and `assignVariants` (positions untouched), update two range tests (Pitfall 10).
4. **Hashed names without Vite import?** - RESOLVED: pipeline writes `<id>.<sha8>.glb` in `public/models`; immutable header on the host; index imported into the bundle.
5. **How to test GLTFLoader in node?** - RESOLVED: pure bake tests on synthetic meshes plus one integration test with a texture-stub plugin (Pitfall 15).
6. **Do the budgets hold?** - RESOLVED on paper, deferred to the phone: S budgets give 2.16 MB, visible tris mean 115k-288k, 52 draw calls; ceilings enforced by a node test; the real 60 fps check is the end-of-phase phone pass.
7. **Which extra archetypes?** - RESOLVED: six optional ones (mailbox, bicycle, planter, shrub, picnic, fountain), appended rules only, in a final optional plan.
8. **Contrast report vs zone colours (UI-SPEC)?** - RESOLVED: warn-only; the index stores mean luma (and may store mean RGB); a non-failing client-side report compares to `palette.ts` zone colours, because zones and rules live in the client.
9. **e2e home and CI?** - RESOLVED: `packages/e2e` (existing placeholder), `@playwright/test` 1.63.x, script `test:e2e`, not in the default CI jobs; optional separate workflow job later.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | pipeline, tests | yes | 22.23.5 | - |
| pnpm | workspace | yes | 10.27.0 | - |
| sharp (prebuilt) | texture step | yes | 0.35.6 (libvips 8.18.8, libwebp 1.6.0) | - |
| Raw models | conversion | yes, read-only | `/root/gape-raw-assets` 122 files, 409 MB | none needed in CI |
| Chromium headless shell (SwiftShader) | e2e smoke | yes | `/opt/pw-browsers/chromium_headless_shell-1243` (Playwright 1.63.x) | `/usr/bin/google-chrome` 158 via `executablePath` |
| GPU | frame-rate truth | **no** | SwiftShader software GL only | real-phone pass (human, end of phase) |
| `api.npmjs.org` | download stats for the legitimacy seam | no (proxy 403) | - | evidence-based review |
| Godot reference | idea source | yes | `/root/godot-ref/tree/tools/asset-pipeline` | - |

**Missing dependencies with no fallback:** a phone GPU for MOB-03/UI-05 acceptance (already a known human item, as in Phases 3 and 4).
**Missing dependencies with fallback:** none blocking.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 (node env; happy-dom via per-file docblock) for unit; Playwright 1.63.x for e2e smoke |
| Config file | `apps/client/vite.config.ts` (test block, setup file `vitestSetup.ts`); new `tools/asset-pipeline/vitest.config.ts` and `packages/shared/vitest.config.ts` (existing, 80% coverage) |
| Quick run command | `pnpm --filter @gape/client test -- modelAssets renderBudget quality modelBake` and `pnpm --filter @gape/asset-pipeline test` |
| Full suite command | `pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build` (shared must be built first: `pnpm --filter @gape/shared build`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CITY-05 | asset list validated; real `assets.json` passes | unit | `pnpm --filter @gape/asset-pipeline test assetList` | no, Wave 0 |
| CITY-05 | synthetic GLB converts within budget, WebP + meshopt, normalised, deterministic | unit/integration | `pnpm --filter @gape/asset-pipeline test convert` | no, Wave 0 |
| CITY-05 | lumaGain floor/cap/ceiling/saturation | unit | `pnpm --filter @gape/asset-pipeline test texture` | no, Wave 0 |
| CITY-04 | every archetype has >= 1 committed model; files exist, hashed, within size/tri budgets; total <= 8 MB, mean <= 100 KB | unit (fs) | `pnpm --filter @gape/client test modelAssets` | no, Wave 0 |
| CITY-04 | fit maths (contain, height) and hull containment of every fitted committed model | unit | `pnpm --filter @gape/shared test modelFit`; client `modelBake` | no, Wave 0 |
| CITY-04 | bake: Float32, node matrix applied, base at hull bottom (synthetic quantised mesh + one real GLB via texture stub) | unit | `pnpm --filter @gape/client test modelBake` | no, Wave 0 |
| CITY-04 | slot partition covers every prop exactly once; deterministic; variant range | unit | `pnpm --filter @gape/client test propSlots` and shared `cityPlacement` (updated) | partly (cityPlacement exists, needs update) |
| CITY-04 | fallback visible until ready, swap in one store step, failure keeps primitive, one upload per frame | unit | `pnpm --filter @gape/client test modelStore` | no, Wave 0 |
| MOB-04 | load order nearest-to-spawn then small first; concurrency 6 | unit | `pnpm --filter @gape/client test modelOrder` | no, Wave 0 |
| MOB-04 | title interactive <= 3000 ms at Fast 4G + 4x CPU; no model request before Play visible; physics requested before first model; model bytes reported | e2e (Playwright, production build) | `pnpm --filter @gape/e2e test:e2e` | no, Wave 0 |
| MOB-03 | visible triangles <= 450,000 at every stage and orientation; stage-0 <= 200,000; prop draw calls <= 70 | unit (real culling + index) | `pnpm --filter @gape/client test renderBudget` | no, Wave 0 |
| MOB-03 | DPR governor: tiers, window, cooldown, settle, outliers, one-way, persisted start validated | unit | `pnpm --filter @gape/client test quality` | no, Wave 0 |
| MOB-03 | full round with rivals holds 30+ fps on a mid-range phone | manual (phone) | end-of-phase pass | manual-only: no GPU here |
| UI-05 | no GPU resource disposed and no remount across Play Again/Back to Title | unit | `pnpm --filter @gape/client test resetGpu` (spy on `dispose`) | no, Wave 0 |
| UI-05 | no long task > 50 ms and no frame > 4x median within 500 ms of each transition (headless smoke) | e2e | `pnpm --filter @gape/e2e test:e2e transitions` | no, Wave 0 |
| UI-05 | transitions look smooth on a phone | manual (phone) | end-of-phase pass | manual-only |

### Sampling Rate
- **Per task commit:** the quick run command for the touched package (< 30 s each).
- **Per wave merge:** `pnpm lint && pnpm typecheck && pnpm test`.
- **Phase gate:** full suite green plus e2e run once locally, then `/gsd-verify-work`; phone pass recorded as human verification.

### Wave 0 Gaps
- [ ] `tools/asset-pipeline/**` package, tests, `assets.json`; add `tools/*` to `pnpm-workspace.yaml`; ESLint block for `tools/**/src/**/*.ts`
- [ ] `packages/shared/src/modelFit.ts` + test + index export
- [ ] `apps/client/src/__tests__/{modelAssets,modelBake,propSlots,modelStore,modelOrder,renderBudget,quality,resetGpu}.test.ts`
- [ ] `packages/e2e` Playwright setup (`@playwright/test@1.63.0`, gzip static server, CDP throttle, long-task observer, `VITE_E2E` hook)
- [ ] Update `cityPlacement.test.ts` and `propTint.test.ts` for the new variant range
- [ ] `.gitattributes`: `*.glb binary`

## Security Domain

Applicable ASVS level 1 (config: `security_asvs_level: 1`, enforcement on).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | no accounts in this phase |
| V3 Session Management | no | - |
| V4 Access Control | no | static public assets only |
| V5 Input Validation | yes | validate `assets.json` (id regex, `src` without separators, allowed enums); validate `localStorage['gape.dpr']` against the tier list; never build asset URLs from user input (only from the bundled index) |
| V6 Cryptography | limited | `node:crypto` sha256 for content hashes only (integrity naming, not a security control); no custom crypto |
| V12 Files and Resources | yes | pipeline reads only files under `--src`, writes only under `public/models` and the index path; reject `..`; cap texture input pixels (sharp default `limitInputPixels` 268 MP, inputs are 4 MP) |
| V14 Configuration | yes | lockfile pinned deps, `--frozen-lockfile`, no install scripts in the new packages, cache headers for `/models/*` |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Path traversal via asset row `src`/`id` | Tampering | id regex `^[a-z0-9-]+$`, `src` basename only, resolve and assert prefix |
| Malicious or oversized GLB/PNG as pipeline input (resource exhaustion) | DoS | pipeline is a dev tool on Joshua's own files; sharp pixel limit; fail on more than one mesh or primitive; per-file timeout optional |
| Prototype pollution from JSON index keys | Tampering | use `Map`/own-property checks when keying by model id, ids validated against the regex |
| Corrupted/tampered model served from a static host | Tampering | content-hashed names; CI test verifies index hash equals file content; same-origin only, no third-party CDN |
| Tampered `localStorage` value | Tampering | allow-list parse to `[2, 1.5, 1.25]`, else ignore |
| Supply-chain (new native dep `sharp`) | Tampering | exact version pins, lockfile, no postinstall, official repos only |

## Project Constraints (from CLAUDE.md)

- **Stack:** stay on R3F + three + `@gape/shared`; game rules/pure logic in `packages/shared` (renderer-free; no `three`, React, DOM there) so multiplayer can reuse them. Fit maths is pure and goes in shared; GLTFLoader/three code stays in the client.
- **Quality gates:** ESLint max-lines 200, max-params 3 (use an options object), max-lines-per-function 20, max-depth 2, max-statements 15, complexity 12 (errors in `packages/shared/src`, warnings in `apps/**/src`; the new `tools` block should match the apps severity); 80% coverage in `packages/shared`.
- **Conventions:** named exports only (no default except config files); `import type` for type-only imports (`verbatimModuleSyntax`); shared package uses explicit `.js` extensions, client omits them; new shared modules must be re-exported from `packages/shared/src/index.ts`; tests in `__tests__/<module>.test.ts`; `noUncheckedIndexedAccess` is on (handle `T | undefined`); comments explain why, no per-frame logging in the client; per-frame state in mutable singletons, UI state in the external store; no React state for per-frame values.
- **Platform:** phones first, touch input, limited GPU and memory, thermal throttling; art from Joshua's packs and new art through the same pipeline.
- **Build order:** `@gape/shared` must be built before the client/tools typecheck or test (turbo `^build`); `public-hoist-pattern[]=*three*` keeps a single three instance.
- **GSD workflow:** edits go through a GSD command; this research file is the only artifact written. No commit was made (per instruction).
- **Determinism:** prop layout uses seed 1337; any change to placement order changes the world, so new archetype rules are appended last.

## Sources

### Primary (HIGH confidence)
- Local repository reads this session: `apps/client/src/content/{manifest,city}.ts`, `scene/{Props,propGeometry,propTint,propCulling,CameraRig,Ground,Hole,Scene,cameraConfig}.ts(x)`, `game/{physicsBoot,session,propsRuntime,holes}.ts`, `physics/rapierLoader.ts`, `App.tsx`, `main.tsx`, `vite.config.ts`, `ui/Title.tsx`, `packages/shared/src/{manifest,stages,city/variants,city/place}.ts`, `eslint.config.mjs`, `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, 03-03/03-05/03-08/04-06/04-07 SUMMARYs, 03/04-VERIFICATION, `05-CONTEXT.md`, `05-UI-SPEC.md`
- `node_modules` source reads: three 0.184.0 `WebGLRenderer.js` (compile/compileAsync/initTexture), `GLTFLoader.js` (webp extension, image loader selection), `@react-three/fiber` 9.6.1 `events-b389eeca.esm.js` (setDpr, resize subscription), `@gltf-transform/functions` 4.5.1 `src/{simplify,meshopt}.ts`, `meshoptimizer` 1.3.0 `meshopt_simplifier.d.ts`, `@types/three` 0.184.1
- npm registry via `npm view` (versions, publish dates, scripts, repository)
- Hands-on spikes in `/tmp` (conversion of all 122 and 65 models, contact sheets, browser prototype, node GLTFLoader parse, culling sweep, throttled load runs, determinism)

### Secondary (MEDIUM confidence)
- [DebugBear: Chrome DevTools network throttling](https://www.debugbear.com/blog/chrome-devtools-network-throttling) for the Fast 4G (165 ms, 9 Mbit/s) and Slow 4G definitions
- [Chrome DevTools throttling docs](https://developer.chrome.com/docs/devtools/settings/throttling) (confirms custom profile fields; lists no preset values)

### Tertiary (LOW confidence)
- Vercel static caching defaults, WebP phone support: training knowledge only (A2, A3)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - every package installed and exercised here; versions from the registry; the one caveat is the blocked download-stats endpoint
- Architecture: HIGH - runtime path prototyped in a browser and in node against the real culling and city data
- Pitfalls: HIGH for 1-7, 10-15 (reproduced or read in source); MEDIUM for 8, 9, 16-18 (design judgement or assumption)
- Phone performance: MEDIUM-LOW - budgets are measured, frame rate is not; only the phone pass can confirm

**Research date:** 2026-12-15
**Valid until:** 2027-01-14 for library versions (three, Playwright move quickly; the repo pins three 0.184 and the plan should pin Playwright 1.63.x); asset numbers stay valid while the raw set and manifest hulls are unchanged
