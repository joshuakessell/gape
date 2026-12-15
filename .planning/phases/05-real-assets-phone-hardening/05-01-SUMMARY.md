---
phase: 05-real-assets-phone-hardening
plan: 01
subsystem: asset-pipeline
tags: [gltf-transform, meshoptimizer, sharp, webp, glb, vitest, pnpm-workspace]
status: complete

requires:
  - phase: 04-rival-holes
    provides: the game and CI baseline the new package joins
provides:
  - "@gape/asset-pipeline workspace package with the convert command"
  - "content-hashed model outputs (<id>.<sha8>.glb) and the generated modelIndex.json contract"
  - "validated asset list (tools/asset-pipeline/assets.json) with one row, traffic-cone"
  - "first real model, traffic-cone, committed (300 tris, 8.3 KB)"
affects: [05-02, 05-03, 05-04, 05-05, 05-07, 05-08, 05-09]

actuals:
  tokens: 17300
  tasks: 3
  commits: 3
plan_head_before: 2d53bf031b5747e5f0951280aa2a85eb227c49b3
plan_head_after: e6dd4cadb952e6a8cf85651eb730782ca4b4403f

tech-stack:
  added:
    - "@gltf-transform/core 4.5.1, @gltf-transform/functions 4.5.1, @gltf-transform/extensions 4.5.1 (exact)"
    - "meshoptimizer 1.3.0 (exact)"
    - "sharp 0.35.6 (exact)"
  patterns:
    - "pipeline source lives in tools/*; the tools/**/src ESLint block applies the Phase 0 structural gates"
    - "options objects for more than 3 parameters; one function per conversion stage"

key-files:
  created:
    - tools/asset-pipeline/package.json
    - tools/asset-pipeline/assets.json
    - tools/asset-pipeline/src/budgets.ts
    - tools/asset-pipeline/src/assetList.ts
    - tools/asset-pipeline/src/paths.ts
    - tools/asset-pipeline/src/geometry.ts
    - tools/asset-pipeline/src/simplify.ts
    - tools/asset-pipeline/src/texture.ts
    - tools/asset-pipeline/src/convert.ts
    - tools/asset-pipeline/src/outputs.ts
    - tools/asset-pipeline/src/run.ts
    - tools/asset-pipeline/src/cli.ts
    - apps/client/public/models/traffic-cone.06cb8f07.glb
    - apps/client/src/content/modelIndex.json
    - .gitattributes
  modified:
    - pnpm-workspace.yaml
    - pnpm-lock.yaml
    - eslint.config.mjs

key-decisions:
  - "Index field for the mean colour is `color` (#rrggbb); other new fields are srcSha, rowSha, pipeline, reach, simplifyError, lumaException (null when absent)"
  - "Unused vertices are compacted right after simplification so the unit-footprint bounds are measured on the vertices that survive"
  - "With --only, a row that has no existing entry is left out of the index until it is converted (the index otherwise holds exactly the list rows, in order)"
  - "A missing raw file for a row that must be hashed or converted fails the run with an error naming the row"

patterns-established:
  - "Convert is incremental: skip when raw sha, row sha and pipeline version match and the output file exists"
  - "Only direct children named ^[a-z0-9-]+\\.[0-9a-f]{8}\\.glb$ and unreferenced by the index are ever pruned"

requirements-completed: [CITY-05, MOB-04]
---

# Phase 5 Plan 01: Asset Pipeline Package Summary

**`pnpm --filter @gape/asset-pipeline convert -- --src <dir>` turns raw Tripo GLBs into budgeted, meshopt-compressed, WebP-textured, unit-footprint models with content-hashed names and a generated index; traffic-cone (300 tris, 8.3 KB) is the first committed model.**

## Accomplishments

- New `tools/*` workspace package, joined to turbo lint, typecheck and test with no workflow change; dependencies pinned exactly, lockfile committed, `pnpm install --frozen-lockfile` passes, and each of the five new packages' lockfile integrity equals `npm view <pkg>@<ver> dist.integrity`.
- Conversion recipe per model: strip non-colour maps, weld, attribute-aware simplify (`simplifyWithAttributes`, `Permissive` only), compact vertices, bake node matrix and yaw, anchor (`bbox` or `base`), uniform scale so the larger horizontal extent is 1 and the base is at y = 0, WebP base colour with luma gain (floor 0.30, cap 1.6, ceiling 0.85, saturation 1.15), prune, dedup, meshopt level high (quantised).
- Asset list validated up front: every bad row in one `AssetListError` naming row and field (20 rejection cases tested).
- Incremental runs, `--only`, `--force`, and safe pruning, all tested on a synthetic GLB built in the test (no raw files in CI).
- Real traffic cone: 300 tris, 246 verts, 256 px WebP, 8,528 bytes, luma 0.558, gain 1.0; second run reports `0 converted, 1 skipped`.

## Task Commits

1. Task 1 (tracer): package, pinned installs, conversion stages, synthetic end-to-end test - `340da83`
2. Task 2: complete list validation and pure-rule tests (budgets, luma, yaw, anchor, normalise) - `c7ebecd`
3. Task 3: skip-if-unchanged, `--only`, `--force`, pruning, traffic-cone and `modelIndex.json` committed - `e6dd4ca`

## Verification

- `pnpm --filter @gape/asset-pipeline test`: 6 files, 63 tests pass.
- `pnpm lint` (0 problems), `pnpm typecheck`, `pnpm test` (all 4 turbo tasks pass; client 437 tests) pass.
- Integrity loop over the five pinned packages: all match the registry.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Bounds skewed by unused vertices after simplification**
- **Found during:** Task 1 (synthetic test, x/z centre off by 6e-4 against a 5e-4 tolerance)
- **Issue:** simplification leaves vertices no index references; they stayed in the position buffer, so normalisation measured bounds that the final (compacted) mesh no longer had.
- **Fix:** added `compactVertices` in `geometry.ts` and call it in the simplify stage before the bake stage.
- **Files modified:** `tools/asset-pipeline/src/geometry.ts`, `tools/asset-pipeline/src/convert.ts`
- **Commit:** `340da83`

**2. [Rule 1 - Bug] Missing raw file for a new row gave a bare ENOENT**
- **Found during:** Task 3 test "names the row when its raw file is missing"
- **Fix:** `readRaw` (error names the row and file) moved into `convert.ts` and used by both `convertModel` and the skip check.
- **Commit:** `e6dd4ca`

**3. [Rule 3 - Blocking] pnpm wrote newest dev-dependency specs**
- `pnpm add -D` recorded `tsx ^4.22.4` and `@types/node ^22.20.0`; edited to the plan's `^4.19.2` and `^22.10.0` (same as apps/server). Lockfile already held those resolved versions, so no new versions of them entered it.

**4. [Rule 3 - Blocking] gltf-transform logs at INFO**
- `prune: Removed types...` lines flooded test and CLI output; `makeIo` now sets the logger to WARN.

**Other notes (not deviations in behaviour):** the plan states `tools/**/src` uses `softGates` (warnings); the code was brought to zero warnings anyway, so lint prints no problems. The `plan commit ledger` file was written after the first commit (base = the commit before it), so `plan_head_before` is exact.

## Notes for downstream plans

- `modelIndex.json` entry fields: id, archetype, alsoFor, class, yaw, fit, anchor, doubleSided, lumaException (null when absent), rowSha, file, bytes, tris, verts, tex, bbox, reach, simplifyError, luma, gain, color, srcSha, pipeline. 05-04's `check.ts` should read the mean-colour field as `color`.
- The output is quantised (KHR_mesh_quantization): positions are normalised int16 with a scale and translation on the mesh node, so a loader (GLTFLoader) applies the node matrix; gltf-transform readers must use `node.getWorldMatrix()` as the pipeline test does.
- `pnpm ... convert -- <args>`: the bare `--` is dropped by the CLI; relative paths resolve against `INIT_CWD`.
- Real traffic-cone came out at 8.3 KB, below the 10-20 KB the plan's done-text guessed; well under the 48,000-byte small ceiling.
- `msgpackr-extract` and `esbuild` build scripts are ignored by pnpm 10 (`approve-builds` warning); neither is needed (sharp uses prebuilt `@img` packages).

## Known Stubs

None.

## Threat Flags

None. Mitigations implemented as planned: T-05-SC (exact pins, frozen lockfile, integrity loop), T-05-01 (id and src validation, `insideDir` on every read and write), T-05-02 (prune only matching direct-child files, tested), T-05-03 (single mesh, single primitive and base colour texture required).

## Self-Check: PASSED

Files and commits verified present (`340da83`, `c7ebecd`, `e6dd4ca` are ancestors of HEAD; traffic-cone GLB and `modelIndex.json` tracked).
