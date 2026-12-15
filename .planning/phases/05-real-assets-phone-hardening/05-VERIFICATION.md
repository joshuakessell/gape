---
phase: 05-real-assets-phone-hardening
verified: 2026-12-15T10:30:00Z
status: human_needed
score: 3/5 must-haves verified
covered_files:
  - .planning/phases/05-real-assets-phone-hardening/05-01-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-01-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-02-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-02-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-03-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-03-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-04-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-04-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-05-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-05-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-06-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-06-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-07-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-07-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-08-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-08-SUMMARY.md
  - .planning/phases/05-real-assets-phone-hardening/05-09-PLAN.md
  - .planning/phases/05-real-assets-phone-hardening/05-09-SUMMARY.md
  - apps/client/src/content/modelIndex.json
  - apps/client/src/e2eHooks.ts
  - apps/client/src/game/modelBoot.ts
  - apps/client/src/models/loader.ts
  - apps/client/src/models/pump.ts
  - apps/client/src/models/queue.ts
  - apps/client/src/models/slots.ts
  - apps/client/src/models/store.ts
  - apps/client/src/models/warmup.ts
  - apps/client/src/scene/ModelPump.tsx
  - apps/client/src/scene/ModelWarmup.tsx
  - apps/client/src/scene/PropSlot.tsx
  - apps/client/src/scene/Quality.tsx
  - apps/client/src/scene/quality.ts
  - apps/client/vercel.json
  - packages/e2e/tests/titleInteractive.spec.ts
  - packages/e2e/tests/transitions.spec.ts
  - packages/shared/src/modelFit.ts
  - tools/asset-pipeline/README.md
  - tools/asset-pipeline/assets.json
covered_digest: "v4:sha256:640e71d704edd5611f41ca610000a150abbb1e4dc5a177d27bc75947ff524081"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Mid-range phone, full round at the default 3 rivals with all 64 models loaded (DEV readout on): watch fps from Title through Results, then repeat at ?rivals=6"
    expected: "About 60 fps, no sustained dips below about 30. The readout shows models 64/64 and the dpr tier it settled on. The DPR governor, if it steps down, settles and stays put."
    why_human: "ROADMAP SC4 and MOB-03. Every automated run here is software-rendered (SwiftShader), so frame times are not representative. The render budget test caps triangles and draw calls but does not measure a phone GPU."
  - test: "Phone, real GPU: reload on Fast 4G (or real mobile data) and time how long until all models are drawn"
    expected: "Title is interactive within about 3 s; all 64 models are fetched within the 15 s target and swap in without a visible pop or stall. Run the e2e spec with E2E_MODELS_BUDGET_MS=15000 on a machine with a real GPU as a cross-check."
    why_human: "ROADMAP SC3 and MOB-04. The 15 s model window was missed in the container (18.6 to 19.9 s, main thread busy under SwiftShader) and the suite asserts only a 30 s ceiling. 05-09-SUMMARY says the 15 s target is unverified by the automated suite."
  - test: "Phone: play Title, Play, Pause, Resume, round end to Results, Play Again, Back to Title, twice, with models loaded"
    expected: "No visible hitch or freeze at any transition, including the first Play after models finish swapping in"
    why_human: "ROADMAP SC5 and UI-05. The transition smoke measured frame gaps and long tasks on SwiftShader (worst gap 83 ms against a 200 ms limit, steady median 50 ms), so it proves no transition adds a gap beyond a steady frame but not that a phone feels smooth."
  - test: "Phone, daylight: look at the city with real models (cars, buses, buildings, towers, small props) and the player's rim"
    expected: "Props read as what they are at game zoom, nothing is louder than the hole or rim, the rim stays identifiable, and no prop is oddly oversized. Check the cars (all read beige/grey by source), the dump truck and the red containers after the UI-1 desaturation."
    why_human: "ROADMAP SC1. Colour balance, silhouette readability and the 6 readability warnings in `pnpm --filter @gape/asset-pipeline report` are visual. 05-UI-REVIEW scored Color 2/4 before fixes; the fix commit e4a28f1 was never viewed on a device."
  - test: "Phone: watch the swap from primitive to model while moving, and the DPR step on a slow phone"
    expected: "A prop swapping from its primitive fallback to its model is not distracting; a DPR step-down (2, 1.5, 1.25) is at most a brief unobtrusive change and happens at most once per 3 s"
    why_human: "05-UI-REVIEW open items 3 and 4: the dpr 2 to 1.25 step fell within seconds under SwiftShader and has never been observed on a real device."
---

# Phase 5: Real Assets & Phone Hardening Verification Report

**Phase Goal:** The city is built from Joshua's real 3D models instead of primitives, new generated assets can be added through a documented pipeline, and a complete round with rivals and physics loads quickly and plays smoothly on a mid-range phone.
**Verified:** 2026-12-15
**Status:** human_needed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Props in every size class render as real 3D models, converted to web-ready phone-sized assets, and no primitive placeholder shapes remain in the city | VERIFIED (look is a human item) | `tools/asset-pipeline/assets.json` has 64 rows. Every one of the 23 archetype ids in `apps/client/src/content/manifest.ts` is covered by a row (archetype or `alsoFor`; I computed the uncovered set and it is empty), across all five size classes (small, medium, large, huge, tower). `apps/client/public/models` holds 64 content-hashed GLBs, 2.2 MB total (about 35 KB mean). `modelIndex.json` has 64 entries. `pnpm --filter @gape/asset-pipeline check` printed `ok 64 models`. `models/slots.ts` makes one slot per (archetype, model) and uses the primitive only when an archetype has no model (none today); `scene/PropSlot.tsx` draws `ModelMesh` once the model is ready and `PrimitiveMesh` only while it loads. That matches CONTEXT ("primitive shapes remain only as the loading fallback"). `modelAssets`, `modelBake`, `modelStore`, `propSlots` and `modelWarmup` tests pass against all committed files. |
| 2 | Following the written pipeline, a newly generated asset can be converted, added to the manifest and seen in the city | VERIFIED | `tools/asset-pipeline/README.md` has an "Add a new generated asset" walkthrough (generate, drop raw GLB, add `assets.json` row, `convert --only`, `check`, `report`, view). 05-08 followed that path for six new archetypes (mailbox, bicycle, planter, shrub, picnic, fountain, 9 new models) and each passed the full gate before its commit. The pipeline has 105 passing tests (convert, outputs, prune safety, check, assets.json validation). Client reads the generated index only through `content/models.ts`, validated at load. I did not run `convert` against raw files, to avoid touching committed outputs. |
| 3 | On a throttled mobile connection the title screen becomes interactive quickly while compressed city assets load progressively instead of blocking first load | VERIFIED on the automated profile; 15 s window is a human item | `main.tsx` boots through `scheduleBoot(() => bootAssets())` after first paint, and `modelBoot.ts` starts physics first, then models. The loader and meshopt decoder are a lazy chunk reachable only through one dynamic import (`modelLoaderGuard.test.ts`). `models/order.ts` and `queue.ts` load nearest-to-spawn first with 6 concurrent fetches and one retry. `models/pump.ts` uploads at most one model per frame. 05-09 e2e on Fast 4G (165 ms, 9 Mbit/s, 4x CPU, SwiftShader): Play visible 1.1 to 2.0 s (asserted at most 3 s), physics requested before the first model, first model requested after Play visible, 64 of 64 ready in 20.2 to 20.6 s, 2.15 MB on the wire, never blocking Play. `apps/client/vercel.json` gives `/models/` and `/assets/` one-year `immutable` caching and `no-cache` on `/` and `/index.html` (`vercelHeaders.test.ts` passes). The plan's 15 s model-fetch target was missed (18.6 to 19.9 s) and is asserted only as a 30 s ceiling, so the 15 s target needs a real GPU. |
| 4 | A full round with real assets, physics and rivals holds a smooth frame rate on a mid-range phone from start to results (60 fps target, no sustained dips below about 30) | UNCERTAIN (human) | Automated side is in place: `renderBudget.test.ts` caps visible triangles (450,000) and prop draw calls (70) at every stage, grid position and orientation; the physics and rival budget tests pass; `quality.ts` is a one-way DPR governor (tiers 2, 1.5, 1.25, 90-frame window, step at most once per 3 s, uploads and transitions suppressed, tier remembered under `gape.dpr`) mounted in `App.tsx` through `<Quality />`; model shader warm-up (`ModelWarmup`) and zero-dispose reuse across rounds (`resetGpu.test.ts`) are wired. No phone frame rate was measured. |
| 5 | Moving between title, round, pause, results and Play Again shows no frame hitches, even with the full assets and physics loaded | UNCERTAIN (human) | `transitions.spec.ts` (E2E-only hooks, build-time `VITE_E2E` branch, bundle grep for `__gape` is 0) walks Title to Play, Pause, Resume, Results, Play Again, Results, Title with models ready and warmed up. Worst frame gap was 83 ms against a 200 ms limit over three runs, on a SwiftShader steady median of 50 ms. This shows no transition adds a gap beyond a steady frame there; the "no hitch" feel on a phone is not measured. `resetGpu.test.ts` proves no `dispose` and identical GPU resources across Play Again and Back to Title. |

**Score:** 3/5 truths verified, 2 routed to human verification (SC4, SC5). SC3 is verified on the automated profile with its 15 s target carried as a human item.

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `tools/asset-pipeline/{src,assets.json,README.md}` | VERIFIED | Exact-pinned gltf-transform, meshoptimizer, sharp. Convert, check, report, safe prune, per-row `saturation`. Index written atomically. |
| `apps/client/public/models/*.glb`, `content/modelIndex.json` | VERIFIED | 64 files, 2.2 MB, hashes match names (`check` ok). |
| `packages/shared/src/modelFit.ts`, `PropDef.variants`, `city/variants.ts` | VERIFIED | `hullSize`, `fitScale`, `fillRatio` exported; one seeded draw per prop so no prop moves. Shared suite 304 passing. |
| `apps/client/src/models/{store,loader,slots,order,queue,pump,warmup,bake,build,material}.ts` | VERIFIED | Wired through `modelBoot`, `PropSlot`, `ModelPump`, `ModelWarmup`. |
| `apps/client/src/scene/{PropSlot,Props,instances,ModelPump,ModelWarmup,propCulling}.tsx/ts` | VERIFIED | `ModelPump` mounted in `Scene.tsx`, `ModelWarmup` and `Quality` in `App.tsx`. Culling widened by fitted model reach. |
| `apps/client/src/scene/{quality,qualityState,Quality}` | VERIFIED | Governor wired to `setDpr` via the frame callback; `App.tsx` passes a constant `dpr` so a re-render cannot undo a step. |
| `packages/e2e/**`, `apps/client/src/e2eHooks.ts`, `apps/client/vercel.json` | VERIFIED | Playwright pinned at 1.63.0, outside `pnpm test` and CI by design. |

### Key Link Verification

| From | To | Status |
|------|----|--------|
| `main.tsx` to `scheduleBoot` to `bootAssets` to `startModels` (lazy loader import) | WIRED |
| `store` decoded queue to `ModelPump` (`pumpOnce`, one upload per frame, `disturbQuality`) to `PropSlot` swap | WIRED |
| `slots.ts` (archetype x model) to `Props.tsx` to `PropSlot` (model or primitive) | WIRED |
| `App.tsx` to `Quality` to `setDpr`; `readStartDpr` to `Canvas dpr` | WIRED |
| `ModelWarmup` (idle callback with 2 s timeout) to `gl.compileAsync` to `markWarmedUp` | WIRED |
| `assets.json` to `convert` to `public/models` plus `modelIndex.json` to `content/models.ts` to `manifest` variants | WIRED |
| `vercel.json` headers to hashed `/models/` and `/assets/` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `ModelMesh` geometry and material | `readyModel(...)` views | decoded GLB through `buildModel` from the committed files | Yes (all 64 parsed in node by `modelAssets.test.ts`) | FLOWING |
| Per-prop instance matrices | `PropSlot` writer from the city props and fitted scale | seeded city placement, `fitScale` | Yes | FLOWING |
| DEV readout `models R/T dpr D` | `modelCounts()`, `currentDpr()` | live store and governor | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Shared build, then full tests | `pnpm --filter @gape/shared build && pnpm test`, then once more with `--force` to bypass the turbo cache | shared 21 files and 304 tests, asset-pipeline 8 files and 105 tests, client 68 files and 716 tests, 4 of 4 tasks successful | PASS |
| Pipeline integrity | `pnpm --filter @gape/asset-pipeline check` | `ok 64 models` | PASS |
| Archetype coverage | node script over `assets.json` (archetype and `alsoFor`) against `manifest.ts` ids | 23 ids, 0 uncovered | PASS |
| Prod bundle has no test hooks | 05-09 `grep -c __gape apps/client/dist/assets/*.js` | 0 (not re-run; 05-SECURITY re-checked it on a fresh build) | PASS (carried) |
| e2e suite (Fast 4G load, transitions) | not run by me (opt-in, slow); measured values taken from 05-09-SUMMARY | see SC3 and SC5 | CARRIED |

### Probe Execution

SKIPPED: no probes declared by this phase.

### Requirements Coverage

| Requirement | Status | Evidence |
|-------------|--------|----------|
| CITY-04 | SATISFIED | 64 hashed, meshopt, WebP models covering all 23 archetypes, drawn in the city; primitive only as a loading fallback. Look on a phone is a human item. |
| CITY-05 | SATISFIED | README walkthrough, `convert`/`check`/`report`, exercised by 05-08 adding six archetypes. |
| MOB-03 | NEEDS HUMAN | Governor, budgets, warm-up and reuse are in place and tested; no phone frame rate measured. |
| MOB-04 | SATISFIED on the automated profile | Lazy loader chunk, ordered bounded progressive load, Play visible in 1.1 to 2.0 s on Fast 4G, immutable caching. The 15 s model window is a human item. |
| UI-05 | NEEDS HUMAN | Transition smoke and zero-dispose proof pass; phone feel not measured. |

No orphaned requirements: REQUIREMENTS.md maps CITY-04, CITY-05, MOB-03, MOB-04 and UI-05 to Phase 5, and all five appear in the plans.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK` or `PLACEHOLDER` markers in `apps/client/src`, `packages/shared/src`, `tools/asset-pipeline/src` or `packages/e2e`. Code review (98 files): 9 of 9 warnings fixed (WR-01 to WR-09), 5 of 7 info items fixed; IN-01 and IN-05 deferred and both test-strength only. Security: 22 of 22 threats closed, `status: secured`. Validation: `validated`, `nyquist_compliant: true`. UI review 19/24; its three priority fixes were applied (UI-1 saturation, UI-2 duplicate React key, car colours documented). No stub, hollow-prop or disconnected-data pattern found in the model, slot or pump wiring.

### Human Verification Required

See the `human_verification` list in the frontmatter. Everything that depends on a real phone GPU, real mobile data or the eye is there: 60 fps with models and rivals (SC4), the 15 s model window and swap visibility (SC3), hitch-free transitions (SC5), model look and readability (SC1), and the DPR step flash.

### Gaps Summary

There are no blocking gaps. Every artifact exists, is substantive and is wired. The full gate passes (shared 304, asset-pipeline 105, client 716, forced uncached) and `check` reports `ok 64 models`.

Points the owner should know, none a blocker:

1. **15 s model-fetch target missed in the container.** The plan asked for all models fetched in 15 s on Fast 4G; the container measured 18.6 to 19.9 s because SwiftShader keeps the main thread busy (the same load took 14.9 s with no CPU throttle). The ROADMAP criterion says only "quickly" and "progressively", which the measured Play-visible time and progressive order satisfy. The suite asserts 30 s and reports the 15 s flag. Re-run with `E2E_MODELS_BUDGET_MS=15000` on a real GPU.
2. **No-primitive claim is scoped.** SC1 says no placeholder shapes remain. In code, primitives are drawn only until a prop's model is ready (or for an archetype with no model; none today). That matches CONTEXT, but on a slow load a player can briefly see primitives. The swap is a human item.
3. **Colour balance.** 05-UI-REVIEW found loud saturated props and near-monochrome cars. Saturation was reduced per row and the car colours are documented as coming from the source models, but the result was not re-viewed on a device.
4. **e2e is outside CI by design.** The Fast 4G and transition specs run only through `pnpm test:e2e`, so those measurements are not re-checked on every PR.

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_
