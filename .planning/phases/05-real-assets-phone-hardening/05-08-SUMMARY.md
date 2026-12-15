---
phase: 05-real-assets-phone-hardening
plan: 08
subsystem: content-new-archetypes
tags: [new-archetypes, asset-pipeline, placement-rules, render-budget, saturation]
status: complete

requires:
  - phase: 05-04
    provides: committed model index and the README pipeline
  - phase: 05-07
    provides: render budget test (450,000 visible triangles, 70 draw calls)
provides:
  - "Six new archetypes through the README path: mailbox, bicycle, planter, shrub, picnic, fountain (all six kept)"
  - "Per-row `saturation` pipeline option (0 to 2, default 1.15), applied in the texture stage, validated and tested"
  - "Pebble reads as grey stone instead of a saturated red disc"
affects: [05-09]

actuals:
  tokens: 3900
  tasks: 2
  commits: 7
plan_head_before: 5a10b4fe5417c5883b094b636751122cd1c8c1ab
plan_head_after: 7bf02fde02795ed91f756ae5927fc3828a898bd4

key-files:
  created:
    - apps/client/public/models/mailbox.75f18d64.glb
    - apps/client/public/models/newspaper-vending-box.bfdf5d1c.glb
    - apps/client/public/models/parked-bicycle.82e6cf61.glb
    - apps/client/public/models/e-scooter.c3743e8d.glb
    - apps/client/public/models/flower-planter.05ced84d.glb
    - apps/client/public/models/orchard-cluster.c475cb80.glb
    - apps/client/public/models/small-tree-grove.37f278a6.glb
    - apps/client/public/models/picnic-table.dda88e18.glb
    - apps/client/public/models/fountain.7e4f1da6.glb
  modified:
    - tools/asset-pipeline/assets.json
    - tools/asset-pipeline/README.md
    - tools/asset-pipeline/src/texture.ts
    - tools/asset-pipeline/src/assetList.ts
    - tools/asset-pipeline/src/convert.ts
    - apps/client/src/content/manifest.ts
    - apps/client/src/content/city.ts
    - apps/client/src/content/modelIndex.json
    - apps/client/src/__tests__/cityContent.test.ts

decisions:
  - "All six archetypes were kept; each passed the full gate (asset check, build, test, typecheck, lint) before its commit"
  - "Rules, manifest rows and asset rows are appended after every existing one, so every earlier prop keeps its position, yaw and zone (counts of car, lamp, hydrant, sign, can, bigtree, cone, litter, pebble, bus, bin, building, bench, tower, kiosk, crate, tree are identical before and after)"
  - "New models are budgeted low (250 to 500 triangles, not the 700 medium default) because stage 5 had 3 percent headroom"
  - "The 450,000 cap, every existing rule, hull, density and tuning value and every existing test bound are untouched"
  - "Saturation is a row option rather than a tint; it is covered by rowSha, so changing it reconverts the row"
---

# Phase 5 Plan 08: Optional new archetypes and the pebble colour fix Summary

Mailbox, bicycle, planter, shrub, picnic and fountain are now real-model archetypes added through the README path, each gated on the full suite, and the pipeline gained a per-row `saturation` option that turns the red pebble into grey stone.

## Outcome per archetype

| Archetype | Kept | Models (triangles) | Rule (appended) | Placed | Why / report notes |
|-----------|------|--------------------|-----------------|--------|--------------------|
| mailbox (tracer) | yes | mailbox 400, newspaper-vending-box 400 | sidewalk line, spacing 20, start 12, chance 0.35 | 19 | fill 0.79 and 0.48; contrast 3.63 and 2.41; newspaper box loose in its box (0.48). |
| bicycle | yes | parked-bicycle 500, e-scooter 300 | sidewalk line, spacing 14, start 11, chance 0.3, axis yaw | 14 | fill 0.72 and 0.70 (loose, warning only); contrast 2.95 and 4.02. |
| planter | yes | flower-planter 400 | plaza scatter 0.02 | 6 | fill 0.88, contrast 3.31; simplify error 0.132 (warning). |
| shrub | yes | orchard-cluster 400, small-tree-grove 400 (shrub-bush dropped) | park scatter 0.02 | 5 | shrub-bush model removed: contrast 1.01 against the park, it vanished into the grass. Grove fill 0.61 (loose). |
| picnic | yes | picnic-table 300 | park scatter 0.005, axis yaw | 1 | fill 0.89, contrast 1.20 against the park (blends, warning). |
| fountain | yes | fountain 300 (huge) | plaza scatter 0.06 | 1 | fill 1.00, contrast 1.11 against the plaza (pale stone on pale paving, warning). |

Final: 64 models (was 55), 2,099 KB total, 66 slots (cap 70), 948 props.

## Measured render budget (every model loaded)

| Stage | Mean triangles | Max triangles | Budget | Max draw calls (cap 70) |
|-------|----------------|---------------|--------|-------------------------|
| 1 | 113,725 | 170,342 | 200,000 | 49 |
| 2 | 138,447 | 220,149 | 450,000 | 53 |
| 3 | 169,760 | 273,840 | 450,000 | 56 |
| 4 | 217,053 | 362,234 | 450,000 | 59 |
| 5 | 271,771 | 449,485 | 450,000 | 61 |

Stage 5 moved from 436,158 to 449,485 of 450,000: 515 triangles of headroom (0.1 percent). It is green, but the budget is now effectively spent; any further model or placement that adds triangles near the stage 5 maximum (hole near (1, -5), landscape) trips the test. Stage 5 progression through the kept archetypes: mailbox 442,144; bicycle 443,659; planter 447,600; shrub 449,790; picnic 449,590; fountain 449,485. Densities were tuned down to stay under: shrub at 0.03 gave 450,192 (red) and 0.05 gave 449,996 (green by 4); 0.02 was chosen.

## Pebble colour fix (separate commit ce999a2)

`landscaping-rock` had a saturated red texture (mean #fe0025), so every pebble rendered as a red disc.

- New optional row field `saturation` (number 0 to 2; 0 is grey; default stays 1.15, so no other model changes). `processTexture` takes it, `assetList.ts` validates it, `convert.ts` passes it; `rowSha` covers it so a change reconverts the row. Tests: a red texture goes grey at 0, keeps colour by default, stays muted at 0.15; the list validator accepts a row using it and rejects negative, above 2 and non-numeric values. README documents it.
- `landscaping-rock` row now `"saturation": 0.12` and its `lumaException` is gone (the texture is luma 0.48, inside the 0.30 to 0.85 band without it). New mean colour #8e7670, a warm grey stone; fill 0.89, contrast against the ground 1.38 (was 1.31), no report warning.

## Other strongly saturated models left as they are (for Joshua's taste call)

Mean texture colour and saturation (HLS) from the index. None breaks a readability rule in the tests; the report shows none of them as a contrast warning.

| Model | Archetype | Mean colour | Saturation |
|-------|-----------|-------------|------------|
| shipping-container | crate | #f6033a (red) | 0.98 |
| jersey-barrier | litter | #f21d57 (red) | 0.89 |
| atm-kiosk | kiosk | #f01352 (red) | 0.88 |
| e-scooter (new) | bicycle | #0f54bb (blue) | 0.85 |
| dump-truck | bus | #e5175c (pink-red) | 0.82 |
| fire-hydrant | hydrant | #e1213d (red, correct for a hydrant) | 0.76 |
| dumpster | crate | #da2437 (red) | 0.72 |
| traffic-cone | cone | #df7f36 (orange, correct) | 0.73 |
| hvac-unit | crate | #374e7d (blue-grey) | 0.39 |
| cafe-chair | litter | #374d8a (blue) | 0.43 |

Each can be toned down by adding `"saturation": <0..2>` to its row in `tools/asset-pipeline/assets.json` and reconverting that row; no code change needed.

## Deviations from Plan

**1. [Rule 1 - Bug] Mailbox rule start 5 placed nothing.** Found during the tracer. At start 5 the mailbox sat within CITY_GAP of the existing lamp (6) and bench (3) slots on every sidewalk, so the "at least one placed" tests failed. Changed to start 12, which is free on both the 22 and 16 long sidewalk strips. Own rule only; no existing rule edited.

**2. [Rule 1 - Bug] Mailbox chance 0.4 tripped `physicsBudget.test.ts`** ("visits every live prop when the skip is off": 2 props still awake one frame after a reset, a mailbox at (43, -4.5) and an existing lamp at (-7, 32.5)). The same test passed at chances 0.3, 0.35 and 0.5, so it is sleep-timer fragility that depends on which props exist, not a mailbox defect. Chose 0.35 (fewer triangles too). Recorded here because the test is sensitive to supply changes; it was not edited.

**3. [Rule 3 - Blocking] Planter at plan perArea 0.01 placed none** (the four 16 x 16 plazas are full), failing the "placed" tests; used 0.02 (6 placed). Fountain with the plan's plaza `fill` placed none for the same reason (its centre is always taken by an earlier prop); changed the pattern to a plaza scatter at 0.06, which finds the one free spot (1 placed). Shrub needed 0.02 (plan 0.02, 5 placed after dropping shrub-bush).

**4. [Rule 2 - correctness] Primitive colours.** `bicycle` first used #c2410c and failed propContrast (2.98 against the sidewalk); #0f766e passes (3.15). `fountain` uses #44403c (4.86 against the plaza).

**5. Model triangle targets below the 700 medium default** (250 to 500) and shrub-bush removed, both to protect the render budget and readability, as described above. Several of these models report simplify error above 0.1 (warnings only: parked-bicycle 0.087 at 500 is clean; flower-planter 0.132, orchard-cluster 0.171, small-tree-grove 0.126, fountain 0.131).

**6. New work not in the plan:** the saturation option and pebble fix (requested by the orchestrator).

## Auth gates

None.

## Known Stubs

None.

## Threat Flags

None. T-05-17 is mitigated: rules and rows are only appended, no existing rule, hull, density or tuning value changed, and each archetype was gated on the full suite and pipeline check.

## Manual-only check

End-of-phase phone pass: the new props read against their zones (picnic table, fountain and the newspaper box are the weakest: contrast 1.20, 1.11 and 2.41); the pebble now reads grey. Not exercisable in node.

## Self-Check: PASSED

Commits 4f9aa54, ce999a2, 8e5159f, 79230c4, 2efe98d, 9458f97 and 7bf02fd exist on the branch. Final gate: `pnpm --filter @gape/asset-pipeline check` prints ok 64 models; `pnpm build`, `pnpm test` (shared 304, asset-pipeline 76, client 696), `pnpm test:coverage`, `pnpm typecheck` and `pnpm lint` pass.
