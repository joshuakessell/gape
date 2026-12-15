---
phase: 05-real-assets-phone-hardening
plan: 07
subsystem: client-rendering-performance
tags: [shader-warmup, compileAsync, gpu-reuse, culling, render-budget]
status: complete

requires:
  - phase: 05-04
    provides: committed model index, fit data (bbox, reach, fit)
  - phase: 05-05
    provides: model store, slots, PropSlot
provides:
  - "warmupMeshes/warmupDone/markWarmedUp: hidden zero-count textured instanced mesh per doubleSided value, sharing the model program"
  - "ModelWarmup: idle-time gl.compileAsync(scene, camera) mounted in the Canvas after Scene, never unmounted"
  - "propReach: culling reach = max(circumscribed radius, fitted scale x model reach); chunk boxes and CHUNK_PAD use it"
  - "cameraKit.cameraAt shared test camera"
  - "renderBudget test: visible triangles and prop draw calls capped at every stage, grid position and orientation"
affects: [05-08, 05-09]

actuals:
  tokens: 7500
  tasks: 3
  commits: 3
plan_head_before: 294ddfbf5f3615852b2a3e664d64cb5e7874bda1
plan_head_after: 0b58dded23b4a24613244f858a47ce23f763b2bd

key-files:
  created:
    - apps/client/src/models/warmup.ts
    - apps/client/src/scene/ModelWarmup.tsx
    - apps/client/src/__tests__/modelWarmup.test.ts
    - apps/client/src/__tests__/resetGpu.test.ts
    - apps/client/src/__tests__/cameraKit.ts
    - apps/client/src/__tests__/renderBudget.test.ts
  modified:
    - apps/client/src/App.tsx
    - apps/client/src/scene/propCulling.ts
    - apps/client/src/__tests__/propCulling.test.ts

decisions:
  - "The model index has only doubleSided=false rows, so there is one warm-up mesh today; the doubleSided=true mesh appears automatically when a row needs it"
  - "Warm-up failure only warns and still marks warmed up; the game works without it"
  - "Budget test treats every slot as drawing its model (never the cheaper primitive), the worst case"
---

# Phase 5 Plan 07: Shader warm-up, reuse proof, model reach culling, render budget Summary

The one model shader program is compiled in Title idle time through hidden zero-count warm-up meshes, culling now widens each archetype by its fitted models' sideways reach, and a CI test caps the real city's visible triangles and draw calls at every stage, grid position and phone orientation.

## What was built

- **Warm-up (tracer).** `warmupMeshes()` builds one hidden, zero-count, `frustumCulled=false` InstancedMesh per distinct `doubleSided` value in the index, using `modelMaterial` with a 1x1 white texture run through `configureModelTexture`. `ModelWarmup` mounts them as primitives next to `Scene` and, in one idle callback (timeout fallback), awaits `gl.compileAsync(scene, camera)` then `markWarmedUp()`. A rejected compile warns once and still marks warmed up. `modelWarmup.test.ts` proves program parity (type, map, colour space, vertexColors, transparent, alphaTest, side, colour) against all 55 committed models built through `buildModel`, and that a model slot takes no instance colour.
- **Reuse proof.** `resetGpu.test.ts` marks two real models ready, plays a round to Results, Play Again, a second round to Results, Back to Title and a new round, with `dispose` spied on BufferGeometry, Material and Texture prototypes: zero calls, and `readyModel` returns the identical frozen views, geometries and materials. `game/session.ts` contains no `dispose` and was not edited.
- **Culling reach.** `propReach(def)` = max(circumscribedRadius, fitScale(bbox, hull, fit) x entry.reach over `modelsFor`). `CHUNK_PAD` is the largest reach and `chunkBox` uses per-prop reach. Reaches that grew: lamp 0.25 to 1.30, sign 0.30 to 0.56, cone 0.40 to 0.50, bin 0.55 to 0.58, tree 1.40 to 1.46, litter 0.45 to 0.48. The soundness tests now use reach boxes, a stricter check.
- **Render budget.** `renderBudget.test.ts` sweeps all 5 stages, a 6-unit grid over PLAY_BOUNDS and both 390x844 and 844x390 with `updateVisibleChunks` and `visibleSlice`, every model loaded. Run with `MODEL_REPORT=1` to print the table.

## Measured render budget (every model loaded)

| Stage | Radius | Mean triangles | Max triangles | Budget | Max draw calls (cap 70) |
|-------|--------|----------------|---------------|--------|-------------------------|
| 1 | 1.5 | 110,188 | 164,078 | 200,000 | 41 |
| 2 | 2.0 | 133,940 | 210,373 | 450,000 | 43 |
| 3 | 2.7 | 164,651 | 267,363 | 450,000 | 48 |
| 4 | 3.8 | 210,578 | 353,359 | 450,000 | 51 |
| 5 | 5.2 | 263,939 | 436,158 | 450,000 | 52 |

Stage 5 has the least headroom (13,842 triangles, about 3 percent), worst at hole (1, -5) in landscape 844x390. Any model or placement change that adds triangles near the stage 5 maximum will trip the test; that is its purpose.

## Pothole chunk bound

`CHUNK_PAD` stayed 3.5355 (the tower's circumscribed radius is still the widest reach; no model exceeds it), so the "at most 16 of 64 chunks at Pothole" bound is unchanged. Old and new numbers: bound 16 and 16; pad 3.5355 and 3.5355. Per-prop boxes did widen for lamp, sign, cone, bin, tree and litter chunks.

## Deviations from Plan

- [Rule 1 - Bug, plan wording] The plan's `<verify>` and the first draft of `renderBudget.test.ts` produced two `max-depth` lint warnings; the sweep was split into `record` and `sweepStage` helpers and the commit amended before moving on. No behaviour change.
- `pnpm test:coverage` was run once for sanity and succeeded; the full-gate numbers are in the final report.

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None. T-05-15 is mitigated by `renderBudget.test.ts`; T-05-16 by the idle, catch-and-warn compile in `ModelWarmup`.

## Manual-only check

End-of-phase phone pass: no hitch on Play, Pause, Resume, Results or Play Again; no model pops out at a screen edge. Not exercisable in node (needs a GPU).

## Self-Check: PASSED

Commits 5943a55, 73623aa and 0b58dde exist on the branch; created files present; `pnpm lint && pnpm typecheck && pnpm test` pass.
