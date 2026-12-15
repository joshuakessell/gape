---
phase: 05-real-assets-phone-hardening
reviewed: 2026-12-15T09:45:00Z
depth: standard
files_reviewed: 98
files_reviewed_list:
  - apps/client/src/App.tsx
  - apps/client/src/content/city.ts
  - apps/client/src/content/manifest.ts
  - apps/client/src/content/modelReport.ts
  - apps/client/src/content/models.ts
  - apps/client/src/e2eHooks.ts
  - apps/client/src/game/modelBoot.ts
  - apps/client/src/main.tsx
  - apps/client/src/models/bake.ts
  - apps/client/src/models/build.ts
  - apps/client/src/models/loader.ts
  - apps/client/src/models/material.ts
  - apps/client/src/models/order.ts
  - apps/client/src/models/pump.ts
  - apps/client/src/models/queue.ts
  - apps/client/src/models/slots.ts
  - apps/client/src/models/store.ts
  - apps/client/src/models/warmup.ts
  - apps/client/src/scene/ModelPump.tsx
  - apps/client/src/scene/ModelWarmup.tsx
  - apps/client/src/scene/PropSlot.tsx
  - apps/client/src/scene/Props.tsx
  - apps/client/src/scene/Quality.tsx
  - apps/client/src/scene/Scene.tsx
  - apps/client/src/scene/instances.ts
  - apps/client/src/scene/palette.ts
  - apps/client/src/scene/propCulling.ts
  - apps/client/src/scene/quality.ts
  - apps/client/src/scene/qualityState.ts
  - apps/client/src/ui/PhysicsReadout.tsx
  - apps/client/src/ui/readoutText.ts
  - apps/client/vercel.json
  - apps/client/src/__tests__/cameraKit.ts
  - apps/client/src/__tests__/cityContent.test.ts
  - apps/client/src/__tests__/glbStub.ts
  - apps/client/src/__tests__/modelAssets.test.ts
  - apps/client/src/__tests__/modelBake.test.ts
  - apps/client/src/__tests__/modelBoot.test.ts
  - apps/client/src/__tests__/modelLoaderGuard.test.ts
  - apps/client/src/__tests__/modelOrder.test.ts
  - apps/client/src/__tests__/modelPump.test.ts
  - apps/client/src/__tests__/modelQueue.test.ts
  - apps/client/src/__tests__/modelReport.test.ts
  - apps/client/src/__tests__/modelStore.test.ts
  - apps/client/src/__tests__/modelWarmup.test.ts
  - apps/client/src/__tests__/propCulling.test.ts
  - apps/client/src/__tests__/propSlots.test.ts
  - apps/client/src/__tests__/propTint.test.ts
  - apps/client/src/__tests__/quality.test.ts
  - apps/client/src/__tests__/qualityState.test.ts
  - apps/client/src/__tests__/readoutText.test.ts
  - apps/client/src/__tests__/renderBudget.test.ts
  - apps/client/src/__tests__/resetGpu.test.ts
  - packages/e2e/.gitignore
  - packages/e2e/README.md
  - packages/e2e/package.json
  - packages/e2e/playwright.config.ts
  - packages/e2e/src/frames.ts
  - packages/e2e/src/globalSetup.ts
  - packages/e2e/src/server.ts
  - packages/e2e/src/throttle.ts
  - packages/e2e/tests/titleInteractive.spec.ts
  - packages/e2e/tests/transitions.spec.ts
  - packages/e2e/tsconfig.json
  - packages/shared/src/__tests__/cityPlacement.test.ts
  - packages/shared/src/__tests__/modelFit.test.ts
  - packages/shared/src/city/types.ts
  - packages/shared/src/city/variants.ts
  - packages/shared/src/index.ts
  - packages/shared/src/manifest.ts
  - packages/shared/src/modelFit.ts
  - tools/asset-pipeline/README.md
  - tools/asset-pipeline/assets.json
  - tools/asset-pipeline/package.json
  - tools/asset-pipeline/src/__tests__/assetList.test.ts
  - tools/asset-pipeline/src/__tests__/budgets.test.ts
  - tools/asset-pipeline/src/__tests__/check.test.ts
  - tools/asset-pipeline/src/__tests__/convert.test.ts
  - tools/asset-pipeline/src/__tests__/fixtures.ts
  - tools/asset-pipeline/src/__tests__/geometry.test.ts
  - tools/asset-pipeline/src/__tests__/outputs.test.ts
  - tools/asset-pipeline/src/__tests__/texture.test.ts
  - tools/asset-pipeline/src/assetList.ts
  - tools/asset-pipeline/src/budgets.ts
  - tools/asset-pipeline/src/check.ts
  - tools/asset-pipeline/src/cli.ts
  - tools/asset-pipeline/src/convert.ts
  - tools/asset-pipeline/src/geometry.ts
  - tools/asset-pipeline/src/outputs.ts
  - tools/asset-pipeline/src/paths.ts
  - tools/asset-pipeline/src/report.ts
  - tools/asset-pipeline/src/run.ts
  - tools/asset-pipeline/src/simplify.ts
  - tools/asset-pipeline/src/texture.ts
  - tools/asset-pipeline/tsconfig.json
  - tools/asset-pipeline/vitest.config.ts
  - eslint.config.mjs
  - package.json
findings:
  critical: 0
  warning: 9
  info: 7
  total: 16
  necessity: 0
status: issues_found
fix_status: 9 of 9 warnings fixed, 5 of 7 info items fixed (IN-01 and IN-05 deferred)
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-15T09:45:00Z
**Depth:** standard
**Files Reviewed:** 98 (modelIndex.json, .glb binaries and the lockfile excluded)
**Status:** issues_found

## Summary

The phase is in good shape. Verified rather than assumed:

- `pnpm lint` is clean.
- `pnpm typecheck` passes.
- The `@gape/shared` tests (304) and the asset-pipeline tests (76) pass.
- `pnpm --filter @gape/asset-pipeline check` prints `ok 64 models`.
- The client suite passes 695 of 696 tests. The one failure is `physicsBudget.test.ts` (p95 10.36 ms against a 10 ms wall-clock limit). That file is not part of this phase's diff, and the failure is timing noise under load.
- The existing production build (`apps/client/dist`) has the glTF loader and meshopt decoder in a separate lazy `loader-*.js` chunk. The entry chunk has no `EXT_meshopt_compression` or GLTFLoader code. `__gape` and `VITE_E2E` appear nowhere in the production bundle, so the E2E hooks are not shipped.
- R3F 9.6.1's `removeChild` never disposes `<primitive>` children, so the store-owned geometry and material are not freed on `ModelMesh` unmount. The no-disposal claim holds in the library code.

No security vulnerabilities and no crash-level defects were found. Path handling is sound:

- Asset-list validation rejects separators and `..` in `src`.
- The client validates the model index before it builds any URL.
- Pruning only touches regular-file children whose names match the output pattern.

The findings below are correctness and robustness gaps, mostly in the asset pipeline's edge handling and in tests that claim more than they prove. The most material ones:

- The render-budget test samples too coarsely and misses a real excess at stage 5.
- The texture brightening loop stops short of the luma floor, and five hand-written `lumaException` reasons are factually wrong.
- `convert --only` can prune every other committed model when the index is missing.
- `check` cannot detect `assets.json` edits that were not reconverted.

## Warnings

### WR-01: Render budget test samples at 6-unit spacing and misses a real excess at stage 5

**Status:** fixed (a0389c0). Sweep at 1 unit plus quarter-unit hill-climb, assertion at 95 percent of each cap; landscaping-rock 300 to 120 tris, street-lamp and floodlight-mast 700 to 480. Stage 5 worst case 452,504 to 413,076 (91.8 percent, 36,924 headroom). Cap unchanged.

**File:** `apps/client/src/__tests__/renderBudget.test.ts:15`
**Issue:** `GRID = 6` places hole positions on a coarse lattice, and the test reports stage 5 at 449,485 of 450,000. I reran the same costing code with a 1-unit step (a temporary test file, since removed):

| Stage | 6-unit step | 1-unit step |
| --- | --- | --- |
| 5 | 449,485 | 452,504 |
| 4 | 362,234 | 372,214 |
| 1 | 170,342 | 184,846 |

The real stage-5 worst case exceeds `MAX_TRIANGLES` by 0.56%, so "under the budget everywhere" is false. The 515-triangle margin is also smaller than the sampling error. Any re-simplification or re-class of one model changes the result in either direction.

Two smaller issues in the same file:
- Line 109 re-asserts `<= MAX_TRIANGLES` right after `<= limit`, which is redundant for stage 5 and never tighter for stage 0.
- The cost model ignores displaced and in-pit props.

**Fix:** Sweep with `GRID = 1` (about 10 s in my run) or a geometric worst-case argument. Alternatively, make the limit a deliberate documented soft budget with headroom, for example sampling at 2 and asserting `<= 0.95 * MAX`. Then either raise the budget knowingly or trim a stage-5 contributor.

```ts
const GRID = 1; // fine enough that the sampled worst case is the real worst case (6 under-reported stage 5 by 3,019 tris)
// ...and give the describe block a longer timeout, e.g. { timeout: 60_000 }
```

### WR-02: Texture brightening stops after 3 passes, so five `lumaException` rows are justified by a false reason

**Status:** fixed (b8e4b34, e4a28f1). Up to 8 passes aiming 3 percent above the floor; six false lumaExceptions removed and the rows reconverted. The remaining three (shipping-container, atm-kiosk, dump-truck) were later removed too once UI-1 desaturation made them reach the floor. No lumaException remains in assets.json.

**File:** `tools/asset-pipeline/src/texture.ts:79`, `tools/asset-pipeline/assets.json:15-19`
**Issue:** The loop `for (pass = 1; pass < TEXTURE_MAX_PASSES; ...)` runs at most two corrective encodes and then gives up. The luma floor is also targeted exactly (0.30), with no margin for WebP re-quantisation. Result in the committed index:

| Model | Final luma | Gain |
| --- | --- | --- |
| fire-hydrant | 0.298 | 1.219 |
| street-sign | 0.298 | 1.203 |
| dumpster | 0.299 | 1.118 |
| school-bus | 0.299 | 1.062 |
| hvac-unit | about 0.3 | 1.435 (`lumaException` entry present) |

Their `assets.json` exceptions say "luma 0.298 at the 1.6 gain cap", but the gain is nowhere near 1.6. The pipeline failed to converge, and the exception hides that. `assertLumaBand` is also bypassed for those rows, so a real regression would not be caught.

**Fix:** Aim slightly above the floor and give the loop enough passes to converge:

```ts
const TARGET = TEXTURE_LUMA_MIN * 1.03;
for (let pass = 1; pass < 6; pass++) {
  if (seen.luma >= TEXTURE_LUMA_MIN || gain >= TEXTURE_GAIN_MAX) break;
  gain = Math.min(TEXTURE_GAIN_MAX, gain * (TARGET / Math.max(seen.luma, 1e-3)));
  ...
}
```

Then remove the `lumaException` from the rows that no longer need it. Keep it only where the gain really sits at the cap: shipping-container, atm-kiosk and dump-truck.

### WR-03: `convert --only` (or a missing or typo'd `--index`) prunes every other committed model

**Status:** fixed (bc4dc57). --only stops when the index file is missing; prune never deletes the file of a row that is in the list but has no entry. Tests for both.

**File:** `tools/asset-pipeline/src/run.ts:75-86`
**Issue:** When a row is not selected and has no previous entry (index missing, `--index` pointing at a typo, or a bad merge of `modelIndex.json`), `processRow` drops it from `models`. `pruneOutputs` then treats every output file of those rows as unreferenced and unlinks it. The raw files are deliberately outside the repo, so the only recovery is `git checkout`. Pruning is reasonable for a full run. For a partial run it turns "convert one model" into "delete the other 63".

**Fix:** Prune only on a full run, or when the previous index was non-empty:

```ts
const pruned = only === null ? await pruneOutputs(options.modelsDir, models) : [];
```

Add a test: an `--only` run with a missing index leaves the other files in place.

### WR-04: Bake stage mishandles non-uniform scale and mirrored node matrices

**Status:** fixed (a1ea3eb). Normals use the inverse transpose; a negative determinant reverses winding. Unit and end-to-end tests (rotation, non-uniform scale, mirror). All 64 committed models reconvert to identical bytes, so none had such a node.

**File:** `tools/asset-pipeline/src/convert.ts:91-94`, `tools/asset-pipeline/src/geometry.ts` (`applyMatrix`)
**Issue:** `applyMatrix(..., 'normal')` multiplies normals by the linear part of the world matrix and renormalises. The correct transform is the inverse transpose, so any non-uniform node scale gives wrong normals and therefore wrong Lambert lighting. A matrix with negative determinant (a mirrored node, which generators do emit) flips triangle winding. After the bake the node is reset to identity, so the mesh becomes inside-out under front-face culling. `doubleSided` defaults to false, so such a model would be invisible or wrongly lit with no diagnostic. The tests only cover a pure translation (`convert.test.ts` "bakes a non-identity node transform").

**Fix:** Either fail loudly or handle it:

```ts
const det = determinant3(matrix);
if (det < 0) flipWinding(prim.getIndices()!);        // swap two indices per triangle
const normalMatrix = inverseTranspose3(matrix);       // for the 'normal' kind
```

Alternatively throw `row "<id>": node transform is mirrored, not supported`. Add a test with a scaled and a mirrored node.

### WR-05: Extra vertex attributes would silently corrupt the output when simplification compacts vertices

**Status:** fixed (46de962). Every vertex attribute is remapped with the compaction (any typed array); missing NORMAL or TEXCOORD_0 and morph targets are rejected with a named error. Test with COLOR_0.

**File:** `tools/asset-pipeline/src/convert.ts:55-70`
**Issue:** `simplifyStage` reindexes and compacts only POSITION, NORMAL and TEXCOORD_0, then calls `setArray` on those three accessors. If the raw primitive also carries COLOR_0, TEXCOORD_1, TANGENT or similar, those accessors keep the old vertex count while the index buffer now refers to the compacted numbering. The result is mismatched accessor counts or wrongly assigned data. `singlePrimitive` validates mesh and primitive counts and the base-colour texture, but not the attribute set. Nothing in `convert.ts` or `geometry.ts` checks `listSemantics()` at all.

**Fix:** Before simplifying, strip or reject extra semantics:

```ts
for (const sem of prim.listSemantics()) {
  if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(sem)) prim.setAttribute(sem, null);
}
```

Also reject missing NORMAL or UV with a row-named error. `floats()` already does so for the wrong type, but a missing attribute surfaces as a generic message.

### WR-06: `check` cannot detect an `assets.json` edit that was not reconverted

**Status:** fixed (c8d261a). check compares rowSha and fails on stale entries; also rejects a lumaException on a texture that is dark below the gain cap.

**File:** `tools/asset-pipeline/src/check.ts:86-95`
**Issue:** `check` verifies that each row has an entry, the file hash, the byte count and the budgets. It never compares `entry.rowSha` with `rowSha(row)`. Editing a row's `archetype`, `class`, `yaw`, `fit`, `alsoFor` or `saturation` and forgetting to run `convert` therefore passes `check` (and the CI test that mirrors it). The client reads the stale index, so the game ships the old archetype mapping or fit. The README advertises `check` as the guard that "the same checks run in CI".

**Fix:** Add to `checkFile` or `checkSets`:

```ts
const row = list.assets.find((r) => r.id === entry.id);
if (row && rowSha(row) !== entry.rowSha) problems.push(`${entry.id}: row changed since the last convert (run convert)`);
```

This needs the row list threaded into the per-entry check, plus a test.

### WR-07: DPR governor misreads a 30 fps display cap as slowness and persists the downgrade forever

**Status:** fixed (486a924). Slow threshold = max(20 ms, 1.2 x best frame time seen); a healthy session (10 windows) remembers a start tier one step higher. Live tier still never rises in a session.

**File:** `apps/client/src/scene/quality.ts:9,80`, `apps/client/src/scene/Quality.tsx:28`
**Issue:** The slow threshold is an absolute 20 ms mean frame time. Devices that cap rAF at 30 fps (iOS Low Power Mode, some Android battery savers, thermal presets) always average about 33 ms regardless of GPU load. The governor steps 2 to 1.5 to 1.25 within three windows (about 10 s) and writes the lowered tier to `gape.dpr`. The machine is not struggling, so lowering resolution does not help. The tier is then restored on every later load: `startTier` can only lower, nothing ever raises it, and the stored value is never cleared. One bad session permanently degrades quality on a capable phone.

**Fix:** Make the threshold relative to the observed display cadence (for example, slow only if the mean exceeds 1.2 times the median of a calibration window and exceeds 20 ms). Alternatively, expire the stored tier (store `{tier, at}` and ignore it after some days or when the device ratio changes), or do not persist steps taken in the first N seconds after a screen change.

### WR-08: Model boot uses `requestIdleCallback` without a timeout and can be starved on a busy phone

**Status:** fixed (b3397a2). scheduleBoot passes { timeout: 1000 }; unit test with fake timers.

**File:** `apps/client/src/main.tsx:21`
**Issue:** `ModelWarmup` correctly passes `{ timeout: 2000 }` because a busy Title may never go idle. `bootAssets` does not. On a slow phone the render loop runs continuously from the first frame, and idle periods can be rare or absent, so model loading (and physics) may be deferred indefinitely. The phase's own acceptance criterion is that all models arrive within a bounded time. The previous code had the same pattern for physics only. This phase raised the stakes by chaining about 64 model fetches behind it.

**Fix:**
```ts
if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void bootAssets(), { timeout: 2000 });
```

### WR-09: `pumpOnce` can strand a model if the upload throws

**Status:** fixed (7649a93). A throwing upload marks the model failed and the pump carries on; test added.

**File:** `apps/client/src/models/pump.ts:5-10`
**Issue:** `takeDecoded()` removes the model from the queue before `upload(model)` runs. If `upload` throws (context loss, a `gl.initTexture` error), the exception escapes `useFrame` and R3F's loop. The model is gone from the queue, stays in status `decoded` forever, and is never marked ready or failed. `modelCounts()` then never reaches `ready + failed === total`, so the E2E wait times out and the readout is stuck. The `failed` path exists exactly for this, but the pump does not use it.

**Fix:**
```ts
try { upload(model); } catch (e) { noteFailed(model.id); console.warn('[gape] model upload failed', model.id, e); return true; }
markReady(model);
```

Add a pump test with a throwing upload.

## Info

### IN-01: Titleinteractive spec compares a polled timestamp against event timestamps

**Status:** not fixed (-). Opt-in E2E spec; left for the phone pass.

**File:** `packages/e2e/tests/titleInteractive.spec.ts:97`
**Issue:** `titleInteractiveMs` is the time `waitFor` observed the Play button, which includes Playwright polling latency under 4x CPU throttle. `firstModelMs` is the CDP request event time. A model request that legitimately starts a few hundred ms after Play really became visible, but before it was observed, fails `firstModelMs >= titleInteractiveMs`. That is a flaky false negative, and it matters here because the E2E run is opt-in and slow. The same file's `expect.poll(...).toBe(MODEL_COUNT)` would never settle if a retried fetch produced two `requestfinished` events for one model.
**Fix:** Compare against a page-side first-contentful marker (for example a `performance.mark` set when Play mounts), or assert `>= titleInteractiveMs - tolerance`. Use `toBeGreaterThanOrEqual(MODEL_COUNT)` for the count.

### IN-02: Asset list accepts unknown fields, so a typo in `assets.json` is silently ignored

**Status:** fixed (5ee0737). Unknown row fields are rejected by name.

**File:** `tools/asset-pipeline/src/assetList.ts:155-169`
**Issue:** `validateAssetList` checks known fields only, then returns `raw as AssetList`. A misspelt optional field (`doublesided`, `lumaexception`, `saturaton`, `alsofor`) passes validation. It is also hashed into `rowSha`, so it triggers a reconvert but has no effect. The author believes the setting is applied.
**Fix:** Reject keys outside the known set in `checkRow`.

### IN-03: Index file is written non-atomically and read without shape validation

**Status:** fixed (d01c9b8). Index written to a temp file then renamed; shape validated on read; a malformed file name means reconvert. An unreadable index is an error naming the file, not an empty index.

**File:** `tools/asset-pipeline/src/outputs.ts:61-84`
**Issue:** `writeFile` truncates `modelIndex.json` in place. An interrupt mid-write leaves a truncated file, and the next `readIndex` throws a bare `SyntaxError`, blocking every later `convert` until `git checkout`. `readIndex` also does `JSON.parse(...) as ModelIndex` with no check that `models` is an array, so a hand-edited index crashes later in `run.ts` with an unhelpful message. `upToDate` passes `prev.file` straight to `insideDir`, so a malformed `file` throws a path error instead of triggering a reconvert.
**Fix:** Write to `file + '.tmp'` then `rename`. Validate `version === 1 && Array.isArray(models)` in `readIndex`, and treat an unreadable or mismatched index as empty (and say so).

### IN-04: `check` crashes with a raw ENOENT when the models directory does not exist

**Status:** fixed (c8d261a). check reports "models directory ... does not exist" instead of throwing.

**File:** `tools/asset-pipeline/src/check.ts:70`
**Issue:** `checkOrphans` calls `readdirSync(modelsDir)` unguarded. A fresh checkout without `public/models` (or a typo'd path in tests) produces a stack trace instead of the per-problem lines the command promises.
**Fix:** Catch ENOENT and report `models directory missing`. Return `[]` for orphans, and let `checkFile` report each missing file.

### IN-05: Test assertions are weaker than their names claim

**Status:** not fixed (-). Test-strength gaps (React tree dispose test, whenIdle test, three/examples/jsm guard alias) left for a later test-hardening pass.

**File:** `apps/client/src/__tests__/resetGpu.test.ts:13-58`, `apps/client/src/__tests__/modelWarmup.test.ts`, `apps/client/src/__tests__/modelLoaderGuard.test.ts:12-16`
**Issue:** Three separate gaps:
- `resetGpu` spies on `dispose` while only stepping the game and calling `startRound` and `toTitle`. No React tree or R3F renderer is mounted, so it cannot catch a regression in `PropSlot`/`ModelMesh` unmount disposal, the real risk. It proves only that the game loop never calls `dispose`.
- The warm-up test compares material fields (`programKey`), not three's real program parameters, and never exercises the `whenIdle` timeout path in `ModelWarmup.tsx`.
- The loader import guard recognises only the `three/addons/...` specifiers. An import of the same code via `three/examples/jsm/...` would pass the guard and put the loader in the entry chunk. It also uses a regex to parse source.

**Fix:** Mount `Props` in a `@react-three/test-renderer` (or equivalent) and unmount a slot while spying on dispose. Add a `whenIdle` test with fake timers. Add the `three/examples/jsm` aliases to `ADDONS`, or assert on the built chunk graph.

### IN-06: Index validation does not check archetypes against the manifest

**Status:** fixed (comment and cleanup) (50148bf). The manifest imports models.ts, so the archetype check cannot move into parseModelIndex; the header now says it lives in modelAssets.test.ts, and buildModel disposes the baked geometry in a finally.

**File:** `apps/client/src/content/models.ts:109-114`
**Issue:** The header comment promises a bad index is a "startup invariant". `parseModelIndex` checks shapes, but not that `archetype` and `alsoFor` exist in `MANIFEST`. An unknown archetype only surfaces at load time, when `defOf` in `build.ts` throws and the whole model is marked failed. `buildModel` also does not dispose `baked` or the loaded material if `fitToHull` throws. Those are CPU-only (nothing is on the GPU yet), so this is cosmetic. `modelAssets.test.ts` covers the check, but only in tests.
**Fix:** Either move the archetype check into `parseModelIndex` (with the manifest passed in, or exposed as a second startup assertion), or reword the comment. Wrap the loop in `buildModel` with `try/finally` for `baked.dispose()`.

### IN-07: `INIT_CWD` fallback can mis-resolve relative `--src` paths when the CLI is run outside pnpm

**Status:** fixed (2c6d4f5). INIT_CWD is trusted only when npm_lifecycle_event is set.

**File:** `tools/asset-pipeline/src/paths.ts:15-18`
**Issue:** `resolveCliPath` prefers `process.env.INIT_CWD`. If the shell inherited a stale `INIT_CWD` from an earlier `npm`/`pnpm` invocation (common in terminals started from a package script, or in CI), running `tsx src/cli.ts convert --src ./raw` directly resolves `./raw` against that old directory. The convert command then reads from, and writes beside, the wrong place with no hint.
**Fix:** Honour `INIT_CWD` only when `process.env.npm_lifecycle_event` is set, otherwise use `process.cwd()`. Optionally echo the resolved `--src` in the first output line.

---

_Reviewed: 2026-12-15T09:45:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
