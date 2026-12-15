---
phase: "05"
slug: "real-assets-phone-hardening"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 05 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from the research Validation Architecture; each plan's `<verify><automated>` blocks implement the rows below.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.9 (shared, client, and the new `tools/asset-pipeline`); Playwright 1.63.0 for the e2e smoke in `packages/e2e` (outside `pnpm test`) |
| **Quick run command** | `pnpm --filter @gape/asset-pipeline test <name>` / `pnpm --filter @gape/shared test <name>` / `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| **Full suite command** | `pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build` |
| **E2E command** | `pnpm test:e2e` (builds an E2E client with `VITE_E2E=1` into `packages/e2e/.build`, serves it gzipped on localhost, runs both specs) |
| **Estimated runtime** | ~150 seconds for the full suite (render budget sweep and model bake add about 30 s); ~90 seconds for `pnpm test:e2e` |

## Sampling Rate

- **After every task commit:** the touched package's quick command (each task's `<automated>` line)
- **After every plan wave:** the full suite command
- **Phase gate:** full suite green, `pnpm --filter @gape/asset-pipeline check` prints ok, `pnpm test:e2e` passes once locally; the phone pass is recorded as human verification
- **Max feedback latency:** 150 seconds

## Validation Architecture (from 05-RESEARCH.md)

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 (node env; happy-dom via per-file docblock) for unit and integration; Playwright 1.63.0 (matches the preinstalled chromium-1243) for the e2e smoke |
| Config file | `apps/client/vite.config.ts` (test block, setup file `vitestSetup.ts`); new `tools/asset-pipeline/vitest.config.ts` (05-01); `packages/shared/vitest.config.ts` (existing, 80% coverage); new `packages/e2e/playwright.config.ts` (05-09) |
| Raw-file independence | Only the `convert` command reads `/root/gape-raw-assets`; every CI test reads committed outputs (`apps/client/public/models`, `modelIndex.json`) or synthetic GLBs built in the test |
| Node GLB parsing | `apps/client/src/__tests__/glbStub.ts` parses committed GLBs with three's loader, the meshopt decoder and a texture stub (RESEARCH Pitfall 15) |
| Quick run command | `pnpm --filter @gape/asset-pipeline test` ; `pnpm --filter @gape/shared test <name>` ; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| Full suite command | `pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build` (turbo builds shared first) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CITY-05 | Asset list validated (ids, paths inside the source dir, classes, fit, anchor, yaw, overrides); the real `assets.json` passes | unit | `pnpm --filter @gape/asset-pipeline test assetList` | ✅ exists, green; Wave 0 (05-01) |
| CITY-05 | A synthetic GLB converts within budget: WebP texture, meshopt, quantised, normalised (x/z anchor, base at y 0), deterministic hash | unit/integration | `pnpm --filter @gape/asset-pipeline test convert` | ✅ exists, green; Wave 0 (05-01) |
| CITY-05 | Luma gain floor, cap, ceiling and saturation; budgets per class | unit | `pnpm --filter @gape/asset-pipeline test texture budgets geometry` | ✅ exists, green; Wave 0 (05-01) |
| CITY-05 | Skip-if-unchanged, `--only`, `--force`, safe pruning | unit | `pnpm --filter @gape/asset-pipeline test outputs` | ✅ exists, green; Wave 0 (05-01) |
| CITY-05 | `check` validates committed outputs without raw files (hash, bytes, orphans, ceilings, luma); `report` warns on fit fill < 0.75 and zone contrast < 1.3 without failing | unit | `pnpm --filter @gape/asset-pipeline test check` ; client `modelReport` | ✅ exists, green; Wave 0 (05-04) |
| CITY-04 | Every archetype has at least one committed model; files exist, hash-named, within tris and byte ceilings; total ≤ 8 MB, mean ≤ 100 KB; index validation rejects traversal and bad fields | unit (fs) | `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/modelAssets.test.ts` | ✅ exists, green; Wave 0 (05-04) |
| CITY-04 | Fit maths: contain, height, degenerate input, fill ratio | unit (shared) | `pnpm --filter @gape/shared test modelFit` | ✅ exists, green; Wave 0 (05-02) |
| CITY-04 | Bake: Float32 attributes, node matrix applied, base at hull bottom; every committed model fitted inside its hull box; Lambert material recipe | unit | `pnpm --filter @gape/client exec vitest run src/__tests__/modelBake.test.ts` | ✅ exists, green; Wave 0 (05-04) |
| CITY-04 | Variant range tints × models, one draw per prop, prop keys unchanged | unit (shared + client) | `pnpm --filter @gape/shared test cityPlacement` ; client `propSlots`, `propTint` | partly (cityPlacement and propTint exist, need update) |
| CITY-04 | Store: fallback until ready, stable ready snapshot, permanent failure keeps the primitive, never disposes | unit | `pnpm --filter @gape/client exec vitest run src/__tests__/modelStore.test.ts` | ✅ exists, green; Wave 0 (05-05) |
| CITY-04 | Culling covers fitted model reach | unit | `pnpm --filter @gape/client exec vitest run src/__tests__/propCulling.test.ts` | ✅ extended (05-07) |
| MOB-04 | Loader stays out of the entry chunk; models start after physics settles | unit + build grep | client `modelLoaderGuard`, `modelBoot` | ✅ exists, green; Wave 0 (05-05) |
| MOB-04 | Load order nearest-to-spawn then small class; concurrency 6; one retry; one upload per frame | unit | client `modelOrder`, `modelQueue`, `modelPump` | ✅ exists, green; Wave 0 (05-06) |
| MOB-04 | Title interactive ≤ 3000 ms at Fast 4G + 4x CPU; no model request before Play visible; physics requested before first model; all models within 15 s; bytes ≤ 8 MB reported | e2e (Playwright, production-like build, gzip) | `pnpm --filter @gape/e2e test:e2e titleInteractive` | ✅ exists, green; Wave 0 (05-09) |
| MOB-03 | Visible triangles ≤ 450,000 at every stage, grid position and orientation; first stage ≤ 200,000; prop draw calls ≤ 70 | unit (real culling + index) | `pnpm --filter @gape/client exec vitest run src/__tests__/renderBudget.test.ts` | ✅ exists, green; Wave 0 (05-07) |
| MOB-03 | DPR governor: tiers, window, cooldown, settle, outliers, one-way, persisted start validated, suppression on hidden/transition | unit | client `quality`, `qualityState` | ✅ exists, green; Wave 0 (05-03) |
| MOB-03 | DEV readout shows models loaded/total and the DPR tier | unit | client `readoutText` | ✅ extended (05-06) |
| MOB-03 | A full round with rivals holds about 60 fps (no sustained dips below about 30) on a mid-range phone | manual (phone) | end-of-phase pass | Manual-Only (no GPU here) |
| UI-05 | Warm-up program parity; no GPU resource disposed and no reload across Play Again and Back to Title | unit | client `modelWarmup`, `resetGpu` | ✅ exists, green; Wave 0 (05-07) |
| UI-05 | No frame > 4x the steady median within 500 ms of each transition; long tasks > 50 ms asserted when the steady median ≤ 25 ms | e2e | `pnpm --filter @gape/e2e test:e2e transitions` | ✅ exists, green; Wave 0 (05-09) |
| UI-05 | Transitions look smooth on a phone | manual (phone) | end-of-phase pass | Manual-Only |

### Sampling Rate
- **Per task commit:** the quick run command for the touched package (< 30 s each, except the render-budget sweep and the e2e run).
- **Per wave merge:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage`.
- **Phase gate:** full suite green plus `pnpm test:e2e` run once locally, then `/gsd-verify-work`; the phone pass recorded as human verification.

### Wave 0 Gaps
- [x] `tools/asset-pipeline/**` package, tests and `assets.json`; `tools/*` in `pnpm-workspace.yaml`; ESLint block for `tools/**/src/**/*.ts`; `.gitattributes` marking `*.glb` and `*.webp` binary (05-01)
- [x] `packages/shared/src/modelFit.ts` with test and index export; `cityPlacement.test.ts` variant cases (05-02)
- [x] `apps/client/src/__tests__/quality.test.ts`, `qualityState.test.ts` (05-03)
- [x] `apps/client/src/__tests__/modelAssets.test.ts`, `modelBake.test.ts`, `modelReport.test.ts`, `glbStub.ts`; `tools/asset-pipeline/src/__tests__/check.test.ts` (05-04)
- [x] `apps/client/src/__tests__/modelStore.test.ts`, `modelLoaderGuard.test.ts`, `modelBoot.test.ts`, `propSlots.test.ts`; `propTint.test.ts` variant bound updated (05-05)
- [x] `apps/client/src/__tests__/modelOrder.test.ts`, `modelQueue.test.ts`, `modelPump.test.ts` (05-06)
- [x] `apps/client/src/__tests__/modelWarmup.test.ts`, `resetGpu.test.ts`, `renderBudget.test.ts`, `cameraKit.ts` (05-07)
- [x] `packages/e2e` Playwright setup (`@playwright/test@1.63.0` exact, gzip static server, CDP throttle, frame and long-task recorder, `VITE_E2E` hook) (05-09)
- Framework install: `@playwright/test@1.63.0` (05-09); pipeline packages `@gltf-transform/*@4.5.1`, `meshoptimizer@1.3.0`, `sharp@0.35.6` (05-01); all exact-pinned with lockfile integrity checked in verify

## Manual-Only Verifications

All batched into the single end-of-phase phone pass (no checkpoint tasks in the plans).

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Full round with real assets, physics and rivals holds about 60 fps, no sustained dips below about 30 | MOB-03 / SC4 | Phone GPU and CPU; headless SwiftShader is not representative | Production build on a mid-range phone over the LAN; play a full round from start to Results with the default rivals; watch the DEV readout and Stats in a DEV build for a second run |
| DPR start tier and one-way downgrade feel right; no visible flash when the tier steps | MOB-03 | Device pixel ratio and fill rate are device-specific | Clear `gape.dpr` in storage, play two rounds, note the tier on the DEV readout, reload and confirm the stored tier is used |
| Transitions show no hitch: Title, Play, Pause, Resume, Results, Play Again, Back to Title | UI-05 / SC5 | Perceived smoothness on a real device | Walk the loop twice, the second time right after the models finish loading |
| Textured models read as bright as the primitives did (`MODEL_ALBEDO_GAIN` 1.2) and stand out from their zones | CITY-04 | Visual judgement | Drive through road, sidewalk, park, plaza and lots at stages 1, 3 and 5; tune only the one constant if needed |
| Primitive-to-model swap pop is acceptable; nearest models arrive first | CITY-04 / MOB-04 | Visual judgement on mobile data | Load on mobile data (not Wi-Fi) and watch the Title and the first seconds of a round |
| Model choices per archetype look right (cars, buildings, trees, kiosks, new archetypes if kept) | CITY-04 | Taste | Pan the whole city at the largest stage |
| Title becomes interactive quickly on real mobile data | MOB-04 / SC3 | Real network | Cold load on 4G; Play should be tappable within about 3 s |

## Per-Task Verification Map

Paths: P = `tools/asset-pipeline/src/__tests__/`, S = `packages/shared/src/__tests__/`, C = `apps/client/src/__tests__/`, E = `packages/e2e/tests/`. Status updates as plans execute.

| Plan | Wave | Task | Req | Behaviour | Test files | Status |
|------|------|------|-----|-----------|------------|--------|
| 05-01 | 1 | 1 | CITY-05, MOB-04 | Pipeline package, pinned installs with lockfile integrity, conversion stages on a synthetic GLB and the real cone (temp dir) | P convert | green |
| 05-01 | 1 | 2 | CITY-05 | Asset-list validation; budgets, luma gain, yaw, anchor, normalise rules | P assetList, budgets, texture, geometry, convert | green |
| 05-01 | 1 | 3 | CITY-05 | Skip-if-unchanged, `--only`, `--force`, safe prune; real traffic cone committed | P outputs (+ full pipeline suite, `pnpm test`) | green |
| 05-02 | 1 | 1 | CITY-04 | Hull size, contain and height fit, fill ratio | S modelFit (+ coverage) | green |
| 05-02 | 1 | 2 | CITY-04 | Optional `PropDef.variants`, `variantRange`, prop keys unchanged | S cityPlacement, modelFit; C propTint, cityContent | green |
| 05-03 | 1 | 1 | MOB-03 | Pure governor and frame driver calling `setDpr`; constant start tier | C quality | green |
| 05-03 | 1 | 2 | MOB-03 | `gape.dpr` persistence and validation; suppression on hidden, transitions, rotation | C quality, qualityState (+ `pnpm test`) | green |
| 05-04 | 2 | 1 | CITY-04, CITY-05 | 55-row list converted and committed; validated client index | C modelAssets; P (full pipeline suite) | green |
| 05-04 | 2 | 2 | CITY-04 | Bake, fit and material on every committed model | C modelBake, modelAssets, palette | green |
| 05-04 | 2 | 3 | CITY-05 | `check`, `report`, readability warnings, README | P check; C modelReport | green |
| 05-05 | 3 | 1 | CITY-04, MOB-04 | Store, lazy loader, boot after physics, slot swap with primitive fallback | C modelStore, modelBoot, modelLoaderGuard, physicsLoader, propCulling, propTint; entry-chunk grep | green |
| 05-05 | 3 | 2 | CITY-04 | Variants over tints × models; one slot per (archetype, model) | C propSlots, propTint, cityContent, stageTuning, propContrast, modelBoot | green |
| 05-06 | 4 | 1 | MOB-04 | Load order, bounded queue with one retry, one upload per frame | C modelOrder, modelQueue, modelPump, modelBoot, modelStore, modelLoaderGuard | green |
| 05-06 | 4 | 2 | MOB-03 | Upload disturbs the DPR governor; DEV readout models and tier | C readoutText, quality, qualityState, modelPump | green |
| 05-07 | 4 | 1 | UI-05, MOB-03 | Warm-up program parity, idle `compileAsync`; no dispose or reload across rounds | C modelWarmup, resetGpu, reset, session | green |
| 05-07 | 4 | 2 | CITY-04 | Culling covers fitted model reach | C propCulling, propSlots | green |
| 05-07 | 4 | 3 | MOB-03 | Visible-triangle and draw-call budget sweep | C renderBudget | green |
| 05-08 | 5 | 1 | CITY-04, CITY-05 | Mailbox through the README path, kept only if the suite stays green | full suite + `check` | green |
| 05-08 | 5 | 2 | CITY-04 | Bicycle, planter, shrub, picnic, fountain, each gated | full suite + `check`; C renderBudget, stageTuning, cityContent, propSlots | green |
| 05-09 | 6 | 1 | MOB-04 | Pinned Playwright, gzip server, throttled title-interactive spec | E titleInteractive (lockfile integrity loop) | green |
| 05-09 | 6 | 2 | UI-05, MOB-04 | E2E hooks behind `VITE_E2E`; transition smoke; models ready within 30 s | E transitions, titleInteractive; C modelLoaderGuard; production bundle grep | green |
| 05-09 | 6 | 3 | MOB-04 | Immutable caching for hashed files; e2e README | C vercelHeaders (added by the audit); `pnpm build` | green |

Every task carries an `<automated>` command; no three consecutive tasks lack automated verification.

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-15

## Success Criteria Map

| Criterion | Automated proof |
|-----------|-----------------|
| SC1 every size class renders real models, no primitive placeholders remain | C modelAssets (every archetype covered), modelBake, modelStore, propSlots; primitives only as the load or failure fallback |
| SC2 a new generated asset can be converted, added and seen in the city by following the written pipeline | P convert, assetList, outputs, check; README "Add a new generated asset"; 05-08 exercises the new-archetype path |
| SC3 Title interactive quickly on throttled mobile while assets load progressively | E titleInteractive; C modelLoaderGuard, modelBoot, modelOrder, modelQueue, modelPump; entry-chunk grep |
| SC4 full round holds a smooth frame rate on a mid-range phone | C renderBudget, quality, qualityState (proxies); fps itself is Manual-Only |
| SC5 no frame hitches between title, round, pause, results and Play Again | C modelWarmup, resetGpu; E transitions; phone feel is Manual-Only |

## Validation Audit 2026-12-15

| Metric | Count |
|--------|-------|
| Gaps found | 1 |
| Resolved | 1 (`apps/client/src/__tests__/vercelHeaders.test.ts`: immutable cache on `/models` and `/assets`, no-cache on `/` and `/index.html`) |
| Escalated | 0 |

Not automatable here (stay in Manual-Only): 60 fps, model look, DPR flash, swap visibility on 4G, 15 s model load on a real GPU. E2E specs (`packages/e2e/tests/titleInteractive.spec.ts`, `transitions.spec.ts`) are automated but opt-in (`pnpm test:e2e`), not part of CI. Review item IN-05 (test-strength hardening) and IN-01 are known, deferred in 05-REVIEW.md.
