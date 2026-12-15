---
phase: 03-dense-city
verified: 2026-12-15T04:50:00Z
status: human_needed
score: 4/4 must-haves verified
covered_files:
  - ".planning/phases/03-dense-city/03-01-PLAN.md"
  - ".planning/phases/03-dense-city/03-01-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-02-PLAN.md"
  - ".planning/phases/03-dense-city/03-02-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-03-PLAN.md"
  - ".planning/phases/03-dense-city/03-03-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-04-PLAN.md"
  - ".planning/phases/03-dense-city/03-04-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-05-PLAN.md"
  - ".planning/phases/03-dense-city/03-05-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-06-PLAN.md"
  - ".planning/phases/03-dense-city/03-06-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-07-PLAN.md"
  - ".planning/phases/03-dense-city/03-07-SUMMARY.md"
  - ".planning/phases/03-dense-city/03-08-PLAN.md"
  - ".planning/phases/03-dense-city/03-08-SUMMARY.md"
  - "apps/client/src/__tests__/physicsBudget.test.ts"
  - "apps/client/src/content/city.ts"
  - "apps/client/src/content/manifest.ts"
  - "apps/client/src/game/propsRuntime.ts"
  - "apps/client/src/physics/activeSet.ts"
  - "apps/client/src/physics/propReset.ts"
  - "apps/client/src/scene/Ground.tsx"
  - "apps/client/src/scene/Props.tsx"
  - "apps/client/src/scene/propCulling.ts"
  - "packages/shared/src/city/generate.ts"
  - "packages/shared/src/city/place.ts"
  - "packages/shared/src/city/zones.ts"
covered_digest: "v4:sha256:67020058d7c3b31d160a3d56d1b53d0f506627a7cfca4852febfcb41d8063339"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Full 60 s round on a real mid-range phone (portrait and landscape) with the DEV readout visible, driving across all zones at Pothole, Sinkhole and Abyss size"
    expected: "Frame rate stays smooth (no sustained drops, no stutter when props wake near the hole); readout step time stays a small part of the 16.7 ms frame; live 902, awake count small, drawn count well under 902"
    why_human: "The headless budget test proves step time and awake/visited counts in Node, and the headless Chromium smoke ran on SwiftShader software GL (about 60 fps at the title, 21 to 39 fps in the UI audit), which says nothing about a phone GPU/CPU. ROADMAP criterion 4 is a phone claim."
  - test: "Drive around the city on a phone and look at roads, sidewalks, lots, parks and plazas"
    expected: "The city reads as a believable city, the hole rim is easy to see on every zone (light sidewalk and plaza, dark road, dark lot), the water-blue outside-the-map colour is unmistakable as the edge"
    why_human: "Readability and feel are visual judgement. Rim and prop contrast are only checked as flat-colour ratios before lighting (palette.test.ts, propContrast.test.ts)."
  - test: "Drive next to towers and buildings at every stage"
    expected: "The hole stays visible next to and partly behind buildings (rim lip draws over them) and the HUD is not hidden by building tops; the UI audit flagged the hole as small next to buildings, and the lowering of building (4) and tower (8.5) heights plus the stronger rim were never re-checked in a browser"
    why_human: "Occlusion and hole visibility are visual; the UI-review fixes were verified by unit tests only"
  - test: "Drive at each stage and watch the screen edges"
    expected: "No prop pops in or out at the screen edges, no prop vanishes while it is being carried by the hole or tumbling, and no clipping of tall props or the pit floor by the camera near/far planes"
    why_human: "Chunk culling and the camera depth range are proven analytically and with a headless orthographic frustum, not on a real device and aspect ratio"
  - test: "Play a full round on the phone from Pothole to Abyss and press Play Again several times"
    expected: "Every stage always has something it can swallow nearby and something bigger to aim for; pacing still feels like Phase 2; props sit where they belong with nothing visibly floating, buried or overlapping a building; Play Again has no visible hitch"
    why_human: "Pacing, supply feel and reset hitch are felt, not asserted (the supply counts and the reset bound are covered by stageTuning.test.ts, cityArchetypes.test.ts and reset.test.ts)"
---

# Phase 3: Dense City Verification Report

**Phase Goal:** The play area is a believable, dense city of roads, sidewalks, blocks, parks and buildings, filled with a wide range of props that sit where they belong (built from primitive placeholder shapes until real assets arrive), and it plays smoothly with physics on a phone.
**Verified:** 2026-12-15
**Status:** human_needed
**Re-verification:** No, initial verification

## Regression Gate

`pnpm --filter @gape/shared build && pnpm lint && pnpm typecheck && pnpm test` exited 0. Shared: 16 files, 224 tests passed. Client: 35 files, 290 tests passed. No files were modified or committed by this verification (a temporary stats test was created and removed; `git status` is clean).

## Goal Achievement

### Observable Truths (ROADMAP success criteria, plus plan-level truths checked under them)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | The player sees a city made of roads, sidewalks, blocks, parks and building lots instead of an open ground plane | VERIFIED | `content/city.ts` calls `generateCity(CITY_PARAMS, ...)` at load: 169 zones, bounds half-extent 59, 4 x 4 blocks. `Ground.tsx` builds one merged vertex-coloured mesh with `buildGroundGeometry(CITY, GROUND_MARGIN)` under the hole shader. `PLAY_BOUNDS = CITY.bounds` (`holeState.ts:38`), walls and slab follow (`worldStatic.ts:17,33`). Headless Chromium smoke (390x844, touch drag, no page or console errors): screenshot shows asphalt roads with dashed lane marks, kerbed sidewalks, a green park with a tree, lots with buildings, and the hole cut-out. Tests: `cityZones.test.ts`, `groundGeometry.test.ts`, `palette.test.ts` pass. |
| 2 | Props appear where they belong: lamps and benches on sidewalks, cars on roads, trees in parks, buildings on lots, with nothing floating, buried or overlapping a building | VERIFIED | I computed zone kind per placed prop from the real `CITY` (902 props): car 54/54 road; bus 10/10 road; lamp 96/96, hydrant 31/31, sign 25/25 sidewalk; bin 48 sidewalk + 4 park; bench 47 sidewalk + 2 park; tree 17/17 and bigtree 8/8 park; building 14 and tower 18 on lots (32 lots, one each); kiosk 7 and crate 8 plaza; cone road/plaza; pebble, litter, can only on allowed kinds. Zero out-of-zone placements. `cityPlacement.test.ts` (seeds 1 to 20: containment, 0.2 gap, no overlap, start clearance, rest-pose lowest point 0), `cityContent.test.ts` (allowed-zone table), `cityPlacementReal.test.ts`, `physicsRest.test.ts` pass. Runtime uses it: `propsRuntime.ts` `placedProps = CITY.props`, `Props.tsx` instances from `propsByDef`. |
| 3 | The city has wide prop variety across every size class, from litter up to buildings, so every hole stage always has something it can swallow and something bigger to aim for | VERIFIED | `MANIFEST` has 17 archetypes across small (pebble, cone, can, litter), medium (bin, lamp, hydrant, bench, sign), large (crate, car, tree), huge (kiosk, bus, building, bigtree) and the new `tower` class (Abyss only). Real placed counts: small 513, medium 253, large 79, huge 39, tower 18 (902 total; points 603 / 1278 / 1056 / 1091 / 1080). `stageTuning.test.ts` (18 tests: class density bands, 700 to 1100 props, 13th benchmark, per-quadrant supply, 20 smalls within 20 units of the start, 1.4x opening rule incl. tower), `cityArchetypes.test.ts` (every archetype rests at 0 and falls in at its first allowed stage through the real Rapier world) and `cityBuildings.test.ts` (tower resists Crater, falls at Abyss) pass. |
| 4 | With the full city loaded, physics and frame rate stay smooth on a mid-range phone, with distant props asleep or culled | VERIFIED on mechanism; phone frame rate is a human item | Asleep: `activeSet.ts` `isIdleFar` is wired into `propBodies.ts:132` and `pitControl.ts:91`; `physicsBudget.test.ts` boots the full 902-prop city and asserts all bodies asleep at boot and after 120 idle frames, at most 150 awake and 200 visited per frame during sweeps at tiers 0, 2, 4, mean step at most 4 ms, p95 at most 10 ms, init at most 1500 ms. `physicsActiveSet.test.ts` proves the skip sound. Culled: `CameraRig.tsx:47` calls `updateVisibleChunks`, `Props.tsx` writes only `visibleSlice(list)` per archetype (`mesh.count` + upload range), still one instanced draw per archetype; smoke readout showed `live 902 awake 0 ... drawn 175 culled 727` at the title and `live 901 awake 1 ... drawn 162 culled 739` mid-round with step 0.9 / 2.2 ms (software GL). `propCulling.test.ts` and `cameraConfig.test.ts` (near 1, far 300, depth margin) pass; Play Again resets only touched bodies (`propReset.ts`, `reset.test.ts`). Actual phone fps is not observable here; see human_verification 1. |

**Score:** 4/4 truths verified (0 present-but-behavior-unverified). Truth 4's phone frame-rate claim cannot be proven in this environment and is carried as human verification, which is why status is `human_needed` and not `passed`.

### Plan-level must-haves spot-checked against the code

| Claim (plan) | Status | Evidence |
|--------------|--------|----------|
| 169 zones tile 118 x 118 exactly; deterministic; invalid params throw (03-01) | VERIFIED | `cityZones.test.ts` passes; real city reports 169 zones, bounds 59 |
| Map-edge walls and ground slab follow the city (03-01) | VERIFIED | `worldStatic.ts` uses `groundHalfExtent(PLAY_BOUNDS)` and `PLAY_BOUNDS` |
| Multi-part props with exact lowest point, collider per part, merged vertex colours (03-02) | VERIFIED | `propColliders.ts`, `swallowRules.ts` `lowestPointY`, `propGeometry.ts` with `vertexColors` in `Props.tsx`; `physicsShapes.test.ts`, `propShape.test.ts` pass |
| Round runs on `CITY.props`, uid equals index, instance capacity from placed list (03-04) | VERIFIED | `propsRuntime.ts` `placedProps = CITY.props`; `Props.tsx` capacity `list.length`; `physicsRest.test.ts` asserts uid == index |
| Phase 2 random scatter retired (03-06) | VERIFIED | grep for `placeProps`, `placementRadius`, `spawnCount`, `maxInstances` in apps and packages (excluding node_modules and dist) returns no files |
| Tower is a new top class only Abyss swallows; per-prop tints, one draw call (03-05) | VERIFIED | `stages.ts` class order, `propTint.ts`, `setColorAt` in `Props.tsx`; `cityBuildings.test.ts`, `propTint.test.ts` pass |
| `remaining()` is a counter; reset is dirty-only (03-07) | VERIFIED | `propsRuntime.ts` `goneCount` kept by `markGone` and `resetProps`; `propReset.ts`; `reset.test.ts` passes |
| DEV readout and test-only hooks stay out of production (03-08, security) | VERIFIED | `App.tsx` renders `PhysicsReadout` and `Stats` only under `import.meta.env.DEV`; no non-test importer of `physics/debug` |

### Required Artifacts (Levels 1 to 4)

| Artifact | Status | Details |
|----------|--------|---------|
| `packages/shared/src/city/{types,zones,generate,place,slots,boxes,chunks,variants}.ts` | VERIFIED | Present, substantive, exported through `index.ts`, consumed by `content/city.ts` |
| `apps/client/src/content/city.ts` | VERIFIED | 25-rule `PROP_RULES` table, `CITY` generated at load, consumed by `holeState`, `Ground`, `propsRuntime` |
| `apps/client/src/content/manifest.ts` | VERIFIED | 17 archetypes, 5 classes, parts and tints |
| `scene/groundGeometry.ts`, `Ground.tsx`, `palette.ts` | VERIFIED | Level 4 flowing: geometry built from the live `CITY` zones, rendered in the smoke run |
| `scene/propGeometry.ts`, `propTint.ts`, `Props.tsx` | VERIFIED | Data flows from `CITY.props` to instance matrices and colours; rendered in the smoke run |
| `scene/propCulling.ts`, `CameraRig.tsx`, `cameraConfig.ts` | VERIFIED | Culling mask updated per frame, consumed by `Props.tsx`; drawn/culled counts live in the readout |
| `physics/activeSet.ts`, `propReset.ts`, `physicsStats.ts`, `propColliders.ts` | VERIFIED | Wired into `world.ts`, `propBodies.ts`, `pitControl.ts` |
| `ui/PhysicsReadout.tsx`, `ui/readoutText.ts` | VERIFIED | DEV-gated, rendered in the smoke run |

### Key Link Verification

All declared key links hold: `CITY = generateCity(...)` (content/city.ts), `PLAY_BOUNDS = CITY.bounds` (holeState.ts:38), `buildGroundGeometry(CITY, GROUND_MARGIN)` (Ground.tsx), `groundHalfExtent(PLAY_BOUNDS)` (worldStatic.ts:17), `placedProps = CITY.props` (propsRuntime.ts), `updateVisibleChunks(camRef.current)` (CameraRig.tsx:47), `visibleSlice(list, ...)` and `setColorAt` (Props.tsx), `isIdleFar` in `propBodies.ts` and `pitControl.ts`.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full regression gate | `pnpm --filter @gape/shared build && pnpm lint && pnpm typecheck && pnpm test` | exit 0; 224 shared + 290 client tests | PASS |
| Props sit in the right zone kinds | temporary vitest over real `CITY` and `MANIFEST` | 902 props, all zone kinds as listed above, 169 zones, 64 chunks | PASS |
| App boots and plays with the city (Chromium, SwiftShader, 390x844, touch) | Playwright smoke against the dev server I started (then killed) | No page errors, no console errors; Play starts a round (`Pothole`, timer, `1 / 30`); city rendered; readout `live 901 awake 1 drawn 162 culled 739` | PASS |
| Budget and culling assertions | `physicsBudget.test.ts`, `physicsActiveSet.test.ts`, `propCulling.test.ts` (inside gate) | pass | PASS |

### Probe Execution

Step 7c: SKIPPED. No probe scripts are declared by the phase plans, and no `scripts/*/tests/probe-*.sh` exist.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| CITY-01 | 03-01, 03-03, 03-08 | City layout of roads, sidewalks, blocks, parks and buildings | SATISFIED | Truth 1 |
| CITY-02 | 03-02, 03-03, 03-04, 03-05, 03-06 | Props placed where they belong | SATISFIED | Truth 2 |
| CITY-03 | 03-02, 03-05, 03-06 | Wide prop variety across every size class | SATISFIED | Truth 3 |
| PHY-03 | 03-07, 03-08 | Physics smooth on a mid-range phone with the full city (sleeping/culling) | SATISFIED in code and Node tests; phone confirmation pending | Truth 4 |

No orphaned requirements: REQUIREMENTS.md maps CITY-01, CITY-02, CITY-03 and PHY-03 to Phase 3 and every ID appears in at least one plan. CITY-04 and CITY-05 map to Phase 5.

### Code review and audit statuses

- `03-REVIEW.md`: 0 critical, 2 warnings (WR-01 culling by home chunk, WR-02 chunk pad) both fixed with tests; IN-01 and IN-03 fixed; IN-02 (exact float compare for square zone axis) and IN-04 (necessity: camera slack) knowingly not fixed, both latent and non-blocking.
- `03-UI-REVIEW.md` (17/24): top three priority fixes (outside colour, dark props, rim on lots and tall buildings) were applied. Items 4 to 6 (dev FPS panel over the "Pothole" label, DEV readout wrapping in portrait, title ring) were not addressed. I confirmed in my own screenshot that the Stats panel still overlaps the stage label and the readout still wraps in portrait; both are dev-only and not in production builds.
- `03-SECURITY.md`: 20/20 threats closed, 0 open.
- `03-VALIDATION.md`: status validated, nyquist compliant. Some Wave 0 file names in its table differ from what shipped (`cityGenerate.test.ts`, `cityRest.test.ts`, `physicsReadout.test.ts` were folded into `cityPlacement.test.ts`, `physicsRest.test.ts` and `readoutText.test.ts`); coverage is present, only the names differ.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (phase-modified source files) | n/a | TBD, FIXME, XXX, TODO, HACK scan | none | No markers found in files changed since the phase start |
| `apps/client/src/scene/Stats` overlay and `ui/PhysicsReadout.tsx` | n/a | DEV overlay overlaps HUD label and wraps in portrait | Info | Dev-only, absent from production (`import.meta.env.DEV` gate) |

### Deviations worth knowing about (not gaps)

- Plan 03-05 truth text says building 5 high and tower 11 high; the UI-3 fix lowered them to 4 and 8.5 (`manifest.ts`). The truth's intent (building huge class, tower Abyss-only, 1.4x opening rule) still holds and the tests were updated and pass. Treat the plan numbers as superseded.
- ROADMAP.md still shows the `- [ ] **Phase 3: Dense City**` line and the Phase 2 line unchecked (lines 27 and 28), while the Phase 3 plans are all `[x]` and REQUIREMENTS.md marks CITY-01/02/03 and PHY-03 Complete. This is bookkeeping for the orchestrator to settle when closing the phase, not a code gap. The Phase 3 code builds on the Phase 2 physics and stage table and the full suite passes with them.

### Human Verification Required

See the `human_verification` list in the frontmatter (5 items): phone frame rate with the full city, city readability and rim visibility on every zone, hole visibility next to buildings after the height reduction, pop-in and carried-prop culling at screen edges, and full-round pacing plus Play Again feel.

### Gaps Summary

No gaps. Every roadmap success criterion is backed by code that exists, is substantive and is wired into the running game, and the regression gate is green. The phase cannot be fully closed without a real phone because criterion 4 and the readability checks are device and visual claims; ROADMAP's own convention (every phase is checked on a real phone before it closes) points the same way. Phase 5 remains the formal performance gate (MOB-03).

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_
