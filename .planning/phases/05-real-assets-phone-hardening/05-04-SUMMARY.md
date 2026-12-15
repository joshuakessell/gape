---
phase: 05-real-assets-phone-hardening
plan: 04
subsystem: assets
tags: [glb, meshopt, three, gltf, asset-pipeline, vitest]
status: complete

requires:
  - phase: 05-01
    provides: convert command, hashed outputs, modelIndex.json contract
  - phase: 05-02
    provides: hullSize, fitScale, fillRatio in @gape/shared
provides:
  - "55 committed, content-hashed models covering all 17 archetypes (1.97 MB total, mean 36 KB)"
  - "validated client view of the generated index (models.ts)"
  - "bake, fit and the UI-SPEC Lambert material, proven on every committed file in node"
  - "pipeline check and report commands, client-side readability warnings, README walkthrough"
affects: [05-05, 05-06, 05-07, 05-08, 05-09]

actuals:
  tokens: 9500
  tasks: 3
  commits: 4
plan_head_before: 62ad7b5445089791558e48e181294b536e5f1632
plan_head_after: 6bbda0e00897568bd380b633c4a255f96057455f

tech-stack:
  added: []
  patterns:
    - "client reads the archetype-to-model mapping only from the bundled generated index, validated at module load"
    - "GLB parsing in node through a texture-stub GLTFLoader plugin kept in one test helper (glbStub.ts)"
    - "readability warnings computed where hulls and zones live (client), printed by a test the pipeline report runs"

key-files:
  created:
    - apps/client/src/content/models.ts
    - apps/client/src/content/modelReport.ts
    - apps/client/src/models/bake.ts
    - apps/client/src/models/material.ts
    - apps/client/src/models/build.ts
    - apps/client/src/__tests__/modelAssets.test.ts
    - apps/client/src/__tests__/modelBake.test.ts
    - apps/client/src/__tests__/modelReport.test.ts
    - apps/client/src/__tests__/glbStub.ts
    - tools/asset-pipeline/src/check.ts
    - tools/asset-pipeline/src/report.ts
    - tools/asset-pipeline/src/__tests__/check.test.ts
    - tools/asset-pipeline/README.md
  modified:
    - tools/asset-pipeline/assets.json
    - tools/asset-pipeline/package.json
    - tools/asset-pipeline/src/cli.ts
    - tools/asset-pipeline/src/run.ts
    - apps/client/src/content/modelIndex.json
    - apps/client/src/scene/palette.ts
    - apps/client/public/models/ (54 new GLBs)

key-decisions:
  - "No yaw or anchor row was changed after a visual pass: every vehicle lies along its hull's long axis with the plan's yaw 0/90 values, lamp and sign arms overhang as intended"
  - "Ten rows carry a lumaException (dark source textures at the 1.6 gain cap); nothing else needed one"
  - "MODEL_ALBEDO_GAIN = 1.2, one constant for every model, tuned later in the phone pass"
  - "Readability report is run with the verbose reporter so vitest prints the table on a passing run"

patterns-established:
  - "Index entries are Object.frozen and looked up through Maps (modelById, modelsFor)"
  - "checkOutputs is synchronous, needs no raw files and is exercised on temp copies of committed models"

requirements-completed: [CITY-04, CITY-05]

duration: 15min
completed: 2026-12-15
---

# Phase 5 Plan 04: Real Assets Summary

**All 55 mapped models from Joshua's pack are converted and committed (1.97 MB), the client gets a validated index, a node-proven bake/fit/Lambert recipe, and the pipeline gains `check`, `report` and a README for adding a generated asset.**

## Accomplishments

- `assets.json` holds the 55-row mapping (7 small, 9 medium, 10 large, 21 huge, 8 tower); `convert` produced 55 hashed GLBs, 2,015,204 bytes in total (limit 8 MB), mean 36.6 KB (limit 100 KB), largest 99.5 KB (mid-rise-hotel), every file under its class ceiling. Triangle counts land within 0.3 percent of target (for example 1398 for 1400, 2192 for 2200).
- A visual pass before committing: a three/Chromium contact sheet in `/tmp` (outside the repo) showed every model upright with its base on the hull floor, vehicles along the hull's long axis, no texture seams. No yaw or anchor edits were needed. The dark rows are genuinely saturated in the source pack (landscaping rock, dumpster, shipping container, ATM kiosk are strong reds, HVAC and cafe chair blues, dump truck pink, school bus dark grey), so that is Joshua's art, not a pipeline fault.
- `content/models.ts`: `parseModelIndex` validates every field at module load (id and file patterns, class, yaw, fit, anchor, doubleSided, finite and positive sizes, repeated ids), `MODELS`, `modelById`, `modelsFor` (Map based, index order, `alsoFor` included), `modelUrl`.
- `models/bake.ts`, `material.ts`, `build.ts`: Float32 bake with the node matrix applied, uniform fit into the hull base-down (`contain` or `height`), one Lambert material (colour white times 1.2, sRGB, flipY false, mipmaps, anisotropy 1), `buildModel` returns one fitted geometry per served archetype. No GLTFLoader import in any of them.
- `modelBake.test.ts` parses all 55 GLBs in node (meshopt decoder, texture-stub plugin) and checks Float32 attributes, triangle count equals the index, hull containment or exact hull height, reach and base on hull bottom.
- `checkOutputs` plus `pnpm --filter @gape/asset-pipeline check` (prints `ok 55 models`) and `report` (per-model table, then the client readability report: 36 warnings today, 24 loose fits and 12 low contrasts, none failing).
- README with the "Add a new generated asset" walkthrough, budgets, orientation and troubleshooting.

## Task Commits

1. Task 1 (tracer): 55-row mapping and converted models, index (`4ab474f`); validated index view and CI asset check (`a2226ce`)
2. Task 2: bake, fit, material, buildModel and node proof on every GLB (`77b3837`)
3. Task 3: check and report commands, readability warnings, README (`6bbda0e`)

## Verification

- `pnpm lint` (0 problems), `pnpm typecheck`, `pnpm test` (shared 304, asset-pipeline 72, client 549), `pnpm test:coverage` and `pnpm build` all exit 0.
- `pnpm --filter @gape/asset-pipeline check` prints `ok 55 models`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] convert errors did not name the failing row**
- **Found during:** Task 1 (first full run failed with a bare "texture luma 0.223 ..." message and no id)
- **Fix:** `processRow` in `run.ts` wraps a conversion failure as `row "<id>": ...`. All ten luma failures were then found with a probe script in `/tmp` (not committed) instead of ten reruns.
- **Files modified:** `tools/asset-pipeline/src/run.ts`
- **Commit:** `4ab474f`

**2. [Plan-directed] lumaException on ten rows**
- landscaping-rock, fire-hydrant, street-sign, traffic-light, dumpster, shipping-container, hvac-unit, atm-kiosk, school-bus, dump-truck failed the luma floor at the 1.6 gain cap; each row got a one-line reason, as the plan prescribes. After conversion several of these land at 0.28 to 0.30 and stay inside the check via the exception.

**3. [Rule 3 - Blocking] vitest hid the report table on a passing run**
- The client report test prints with `console.info` only when `MODEL_REPORT=1`, but the default reporter does not show it for a passing file; the report command now passes `--reporter=verbose`.
- **Files modified:** `tools/asset-pipeline/src/cli.ts`

**Other notes:** the README names the key variable `TRIPO3D_API_KEY` (from the 05-CONTEXT reference to the earlier pipeline). The `yaw?` hint fires on three rows (wheelie-recycle-bin, traffic-light, shipping-container); all sit in square or round hulls where it makes no difference, so no row was changed. Colliders were not edited, as the plan states; the fill warnings are the record to revisit (can/parking-meter 0.25, bollard 0.41, jersey barrier 0.45, bus-stop-bench 0.53, signs 0.52 to 0.56).

## Known Stubs

None.

## Threat Flags

None. Mitigations as planned: T-05-08 (hash, size, orphan and missing checks in `modelAssets.test.ts` and `checkOutputs`), T-05-09 (field validation at load, Map lookups, traversal/slash/NaN/unknown-fit tests), T-05-10 (`execFileSync` with a fixed argument list, no shell).

## Self-Check: PASSED

Created files and the four task commits (`4ab474f`, `a2226ce`, `77b3837`, `6bbda0e`) verified present; `check` prints `ok 55 models`.
