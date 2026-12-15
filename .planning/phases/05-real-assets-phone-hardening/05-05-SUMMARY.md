---
phase: 05-real-assets-phone-hardening
plan: 05
subsystem: client-rendering
tags: [three, r3f, instancing, gltf, meshopt, lazy-chunk, useSyncExternalStore]
status: complete

requires:
  - phase: 05-02
    provides: variantRange honours PropDef.variants
  - phase: 05-04
    provides: buildModel, modelsFor, modelUrl, the 55 committed models
provides:
  - "model store (status per model, decoded queue, frozen ready views, subscribe)"
  - "lazy loader chunk (glTF loader + meshopt decoder only reachable through one dynamic import)"
  - "one instanced slot per (archetype, model) with primitive fallback; 57 slots"
  - "client variants = tints x models, model picked by seeded variant, no prop moved"
affects: [05-06, 05-07, 05-08, 05-09]

actuals:
  tokens: 11700
  tasks: 2
  commits: 2
plan_head_before: d5eda7b1b75a9f27778e7b9ee3cbba0f7623423b
plan_head_after: bdf4363bb5de49781eac090942cbb5026ab4f48c

tech-stack:
  added: []
  patterns:
    - "external store read through useSyncExternalStore with a stable frozen snapshot per (archetype, model)"
    - "store owns GPU resources for the session; slots attach them as R3F primitives and never dispose"
    - "boot functions take an optional loader argument, so tests inject a fake instead of mocking a dynamic import"

key-files:
  created:
    - apps/client/src/models/store.ts
    - apps/client/src/models/loader.ts
    - apps/client/src/models/slots.ts
    - apps/client/src/scene/instances.ts
    - apps/client/src/scene/PropSlot.tsx
    - apps/client/src/game/modelBoot.ts
    - apps/client/src/__tests__/modelStore.test.ts
    - apps/client/src/__tests__/modelBoot.test.ts
    - apps/client/src/__tests__/modelLoaderGuard.test.ts
    - apps/client/src/__tests__/propSlots.test.ts
  modified:
    - apps/client/src/scene/Props.tsx
    - apps/client/src/main.tsx
    - apps/client/src/content/models.ts
    - apps/client/src/content/manifest.ts
    - apps/client/src/__tests__/propTint.test.ts

key-decisions:
  - "ModelMesh and PrimitiveMesh are separate components chosen by PropSlot (keys 'model' and 'primitive'); each has its own frame writer state, so a swap rewrites from scratch and the new mesh starts at count 0"
  - "bootAssets and startModels take an optional loader function (default is the one dynamic import); tests inject a fake"
  - "SLOTS keeps a slot for every (archetype, model) even if seeded variants leave it with no props, per the plan's one slot per pair"

patterns-established:
  - "Entry chunk is checked for KHR_materials_emissive_strength (0 in the index chunk, present only in loader-*.js)"

requirements-completed: [CITY-04, MOB-04]

duration: 40min
completed: 2026-12-15
---

# Phase 5 Plan 05: Models in the City Summary

**Props now draw as Joshua's real models as each one loads (after physics settles, in a lazy chunk), the primitive stands in until then or for good on failure, and every archetype spreads its props over all its models by seeded variant without moving a prop.**

## Accomplishments

- `models/store.ts`: statuses idle, loading, decoded, ready, failed; FIFO decoded queue; `markReady` builds one frozen `{geometry, material}` view per served archetype and notifies once; `readyModel` returns that same object every call (stable snapshot); `modelCounts` over the slot models. No `dispose(` anywhere in the store.
- `models/loader.ts`: the only importer of `GLTFLoader` and the meshopt decoder; one loader created on first use, `loadAsync(modelUrl(entry))`, then `buildModel`. Build output: `loader-*.js` is a 71 kB lazy chunk, the index chunk has 0 occurrences of `KHR_materials_emissive_strength`.
- `game/modelBoot.ts` plus `main.tsx`: the idle callback now calls `bootAssets` (physics first, models after it settles, true or false). Each model is started once; a rejection warns once and marks the model failed.
- `scene/instances.ts`, `scene/PropSlot.tsx`, `scene/Props.tsx`: matrix and tint writers moved out of Props; PropSlot uses `useSyncExternalStore(subscribeModels, readyModel)` to pick a ModelMesh (store geometry and material attached as primitives, never disposed, no instance colours) or the old PrimitiveMesh (own geometry, tinted).
- Variants: `variantCount` (tints times models) and `modelIndexFor` in `content/models.ts`; the client manifest adds `variants` to every def; `SLOTS` is one slot per (archetype, model), 57 slots (limit 70). `propSlots.test.ts` proves every prop is in exactly one slot, that the city is identical to a no-variants generation in uid, defId, position, yaw, zone and chunk, and that variety is spread.
- Headless Chromium smoke (390x844, scale 2, swiftshader): all 55 GLBs fetched with status 200, no failed requests, no console errors (only the pre-existing THREE.Clock deprecation and swiftshader ReadPixels stall warnings), the city shows real models (buildings, sedans and vans, street lamps, traffic lights, dumpster, container, kiosk). Screenshot at `/tmp/gape-city-models.png`.

## Task Commits

1. Task 1 (tracer): store, lazy loader, boot after physics, slot per archetype with primitive fallback (`908f885`)
2. Task 2: variants widened to tints times models, one slot per (archetype, model) (`bdf4363`)

## Verification

- `pnpm lint` (0 problems), `pnpm typecheck`, `pnpm test` (shared 304, asset-pipeline 72, client 575), `pnpm test:coverage` and `pnpm build` all exit 0.
- Entry chunk `index-*.js`: 0 matches for `KHR_materials_emissive_strength`; the lazy `loader-*.js` holds it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] vitest mock of the dynamic `import('../models/loader')` was unreliable**
- **Found during:** Task 1 (modelBoot.test.ts)
- **Issue:** with `vi.mock` or `vi.doMock` plus `vi.resetModules`, only the first of the concurrent dynamic imports got the mock; the other sixteen reached the real loader and failed on `fetch`.
- **Fix:** `startModels(load)` and `bootAssets(load)` take an optional loader function defaulting to the lazy import; the test injects a fake. `modelBoot.ts` still holds the one `import('../models/loader')` and the guard test still enforces it. Physics is still mocked with `vi.doMock`.
- **Files modified:** `apps/client/src/game/modelBoot.ts`, `apps/client/src/__tests__/modelBoot.test.ts`
- **Commit:** `908f885`

**2. [Plan-detail] ModelMesh/PrimitiveMesh as two components instead of one mesh with a key swap**
- Same observable behaviour: each mounted component has its own writer state (versions start at -1), so the swapped-in mesh is written on its first frame, and a layout effect sets its count to 0 first.

**3. [Plan-detail] "at least two model slots" test condition**
- The behaviour line applies to archetypes with at least two models; an archetype with one model (pebble) cannot span two slots, so the test skips M below 2.

**Other notes:** `manifest.ts` shows a large diff only because the literal defs were dedented two spaces when wrapped in `const DEFS`.

## Known Stubs

None. Models are marked ready the moment they decode; 05-06 replaces that with the per-frame pump and load order (the store API is already shaped for it).

## Notes for later plans

- `landscaping-rock` (pebble) has a saturated red source texture (#fe0025), so pebbles appear as red discs in the city; this is the known source-art issue recorded in 05-04 (lumaException), not a render fault. Worth a look in the 05-08 or phone pass.
- All 55 models start loading in parallel after physics; 05-06 sequences them.
- Each primitive slot builds its own merged geometry (57 small geometries while models load); each is disposed when its model arrives.

## Threat Flags

None. T-05-11 (per-model catch, warn once, mark failed, primitive keeps drawing; URLs only from the validated index) and T-05-12 (store never disposes, slots attach primitives) are implemented as planned.

## Self-Check: PASSED

Created files exist; commits `908f885` and `bdf4363` are on the branch; `commits: 2` measured with `git rev-list --count`.
