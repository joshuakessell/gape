---
phase: "05"
slug: "real-assets-phone-hardening"
status: secured
threats_total: 22
threats_closed: 22
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-15"
---

# Phase 05 — Security

> Register built from the `<threat_model>` blocks of plans 05-01 to 05-09, the SUMMARY threat flags and 05-REVIEW.md fix statuses (9 of 9 warnings fixed, 5 of 7 info items fixed; IN-01 and IN-05 deferred, both test-strength only). `T-05-SC` is a `mitigate` in 05-01 and 05-09 (the only plans that install packages) and an `accept` in 05-02..08 (`T-05-SC-02..08`). ASVS level 1, block on `high`. Every `mitigate` threat was re-checked at grep depth. Tests passed: asset-pipeline 105, shared 304, client 716. `pnpm --filter @gape/asset-pipeline check` printed `ok 64 models`. A fresh production build and an E2E build were made in a temp dir, grepped and deleted. No threat is open at any severity.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| npm registry to workspace | Pipeline libraries (05-01) and Playwright (05-09) enter the lockfile | Package tarballs, optional native `@img/*` binaries |
| `assets.json` / CLI flags to filesystem | Row ids, `src`, `--only`, `--src`, `--index`, `--models-dir` become read, write and delete paths | Strings from a dev-owned list and local CLI |
| Raw GLB/PNG to converter | gltf-transform and libvips parse hand-supplied files | Developer's own raw files |
| Static host to client loader | Client fetches and decodes `public/models/*.glb`, driven by a bundled index JSON | Same-origin binary files, index fields |
| localStorage to renderer | `gape.dpr` sets the canvas pixel ratio | One short string |
| Decoded models to GPU | Uploads compete with the render loop; shared resources live all session | GPU buffers and textures |
| E2E build to production | Test hooks (`window.__gape`) must not ship | Build-time flag `VITE_E2E` |
| Local E2E server to network | Test static server on the developer's machine | Static files from a gitignored build dir |
| Static host cache to players | Cache headers decide what is pinned | `Cache-Control` values |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|------------------------|--------|
| T-05-SC | Tampering (supply chain) | npm installs: `@gltf-transform/{core,extensions,functions}` 4.5.1, `meshoptimizer` 1.3.0, `sharp` 0.35.6 (05-01); `@playwright/test` 1.63.0 (05-09) | high | mitigate | Exact pins in `tools/asset-pipeline/package.json`, `packages/e2e/package.json`; lockfile integrity matches registry `dist.integrity` for all 9 packages plus `tsx` 4.22.4 and `@types/node` 22.20.0; all lockfile resolutions carry sha512, none git/tarball; pnpm 10 runs no install scripts (no `onlyBuiltDependencies`); CI `--frozen-lockfile`; no workspace depends on `@gape/asset-pipeline` or `@gape/e2e`; production bundle grep for gltf-transform, sharp, playwright, meshoptimizer = 0 | closed |
| T-05-SC-02..08 | Tampering | npm installs in plans 05-02..08 | low | accept | No install: lockfile/manifest history shows only 340da83 (05-01), 6bbda0e (05-04, two script lines), 35c3de7 (05-09) (AR-05-01) | closed |
| T-05-01 | Tampering | Row id / `src` / CLI paths | medium | mitigate | `assetList.ts:40` id `^[a-z0-9-]+$`; `:49` `src` plain `.glb`, no separators or `..`; `:120` unknown keys rejected; `paths.ts:25` `insideDir` throws on escape, used by every read/write (`convert.ts:145`, `run.ts:81`); `--only` ids checked as Set members (`run.ts:44`); `assetList.test.ts`, `paths.test.ts` | closed |
| T-05-02 | Tampering | Stale-output pruning | medium | mitigate | `outputs.ts:106,117` deletes only direct-child regular files matching `OUTPUT_NAME` and unreferenced, symlinks skipped; listed rows protected (`run.ts:93`, WR-03); `--only` with missing index throws before writes (`run.ts:86`); `outputs.test.ts:109,125,133` | closed |
| T-05-03 | Denial of service | Raw GLB/texture decoding | low | mitigate | `convert.ts:31-39` one mesh, one primitive, base-colour texture required; sharp default pixel limit kept; hand-run tool only | closed |
| T-05-04 | Denial of service | `fitScale` / `fillRatio` | low | mitigate | `modelFit.ts:21-39` non-finite or non-positive size returns 0; `modelFit.test.ts` | closed |
| T-05-05 | Tampering | `variantRange` | low | mitigate | `variants.ts:9-13` finite >= 1 floored, else tint count; one rng draw per prop; `cityPlacement.test.ts` | closed |
| T-05-06 | Tampering | `gape.dpr` read/write | low | mitigate | Allow-list `quality.ts:58-60` (`'2' '1.5' '1.25'`), capped by device base `:68`; `localStorage` access in try/catch (`qualityState.ts:21,34,48`); recovered tier from `DPR_TIERS` and <= base; `qualityState.test.ts:51,66` | closed |
| T-05-07 | Denial of service | `stepGovernor` | low | mitigate | `quality.ts:26` outliers > 250 ms ignored, `:97` hidden/non-playing frames ignored, `:24` 1.5 s settle, `:22` 3 s cooldown, `:92` floor 1.25; `quality.test.ts` | closed |
| T-05-08 | Tampering | Committed GLBs | medium | mitigate | Content-hashed names (`outputs.ts` `contentName`); `check.ts:55-65` sha256 prefix and bytes vs name and index, orphans and missing; `modelAssets.test.ts:42-48` mirrors in CI; 64 files match `<id>.<sha8>.glb` | closed |
| T-05-09 | Tampering | `parseModelIndex` | medium | mitigate | `models.ts:125` validates every field at load (`:42` file pattern equals id, finite positive bbox, enums, colour); URL from validated file only `:157`; Map lookups `:135`; `modelAssets.test.ts:77-80` | closed |
| T-05-10 | Elevation of privilege | `report` spawns pnpm | low | mitigate | `cli.ts:52,61` `execFileSync` fixed argv, no shell, no user input | closed |
| T-05-11 | Denial of service | `loadModel` / `startModels` | medium | mitigate | `loader.ts:20` same-origin `BASE_URL/models/<hashed>` only; `modelBoot.ts:35` warn once and `noteFailed`, `:47` per-model catch via `runQueue`; `modelBoot.test.ts:86` | closed |
| T-05-12 | Denial of service | Store-owned GPU resources | low | mitigate | `store.ts:7` never disposes shared resources; only intermediate baked geometry disposed (`build.ts:52`); `PropSlot.tsx:37-38` attaches as `<primitive>`; `modelStore.test.ts`, `resetGpu.test.ts` | closed |
| T-05-13 | Denial of service | GPU uploads | medium | mitigate | `pump.ts:9-18` one model per call, throwing upload marks failed (WR-09); `ModelPump.tsx:16` per frame plus `disturbQuality`; `queue.ts:2` concurrency 6; `modelPump.test.ts:22,37`, `modelQueue.test.ts:8` | closed |
| T-05-14 | Denial of service | Retries | low | mitigate | `queue.ts:17` one retry then failed; `modelBoot.ts:47` `retries: 1`; boot idle timeout 1 s (`scheduleBoot.ts:2`, WR-08); `modelQueue.test.ts:31,43` | closed |
| T-05-15 | Denial of service | Render cost over the real city | medium | mitigate | `renderBudget.test.ts:12-20,152-154` caps 450,000 / 200,000 tris and 70 draw calls, 1-unit sweep, 95% headroom (WR-01) | closed |
| T-05-16 | Denial of service | Shader warm-up | low | mitigate | `ModelWarmup.tsx:8` idle callback 2 s timeout, `:30-31` `compileAsync` with `.catch`; `modelWarmup.test.ts` | closed |
| T-05-17 | Tampering | `PROP_RULES` / `MANIFEST` rows | low | mitigate | `city.ts` additions only; existing `manifest.ts` rows unchanged, archetypes appended; `cityContent.test.ts`, `cityPlacement.test.ts`, `renderBudget.test.ts` | closed |
| T-05-18 | Elevation of privilege | E2E hooks | medium | mitigate | `main.tsx:28` `VITE_E2E === '1'` dynamic import; e2e builds to gitignored `packages/e2e/.build` (`globalSetup.ts:18-21`); fresh production build: `__gape`, `VITE_E2E`, `installE2eHooks`, `endRoundNow`, `modelsReady`, `warmedUp`, `e2eHooks` = 0 hits; positive control present in `VITE_E2E=1` build | closed |
| T-05-19 | Information disclosure | E2E static server | low | mitigate | `server.ts:95` binds `127.0.0.1` port 0; `:38-46` `resolveInside` rejects escapes; `:56-57` files only; traversal forms (`/../x`, `/%2e%2e/x`, `/..%2fx`, `/%00`) return 404; closed in teardown | closed |
| T-05-20 | Tampering | Cache headers | low | mitigate | `vercel.json`: immutable year only for `/models/(.*)` (sha8 names) and `/assets/(.*)` (Vite hash); `/` and `/index.html` `no-cache`; `vercelHeaders.test.ts:22,30` | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-05-01 | T-05-SC-02..08 | Plans 05-02..08 add no dependency; confirmed from lockfile and manifest history | plan-time threat model (autopilot run) | 2026-12-15 |

---

## Unregistered Flags

None. A diff scan of non-test source for network, storage, eval, `innerHTML`, `postMessage`, dynamic import, `process.env`, `child_process`, `import.meta.env`, server `listen`, `unlink`/`writeFile` found only registered surface. `execFileSync('pnpm', fixed argv)` in `packages/e2e/src/globalSetup.ts:13` is dev-only (under T-05-18); `E2E_*` env knobs tune opt-in specs only.

### Recommendations (informational, non-blocking)

- Move `tools/asset-pipeline` libraries from `dependencies` to `devDependencies` to state intent (package is private and unlinked; nothing ships).
- Add a unit test for `packages/e2e/src/server.ts` `resolveInside` with the traversal forms above.
- `asset-pipeline` test fixtures never clean their `mkdtemp` dirs (hygiene).
- `vercel.json` sets no security headers such as `X-Content-Type-Options: nosniff` (outside this register).
- Review carry-over: IN-01 and IN-05 (test strength) deferred.
- Pre-existing dev toolchain advisories from `pnpm audit` (eslint/cross-spawn, brace-expansion, js-yaml, vite/postcss/nanoid, vitest, fflate via drei); none from Phase 5 packages. Update Vite as noted in Phase 4.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 22 | 22 | 0 | gsd-security-auditor (grep-depth, ASVS 1; tests; lockfile integrity vs registry; production and E2E build grep; e2e server traversal run; `pnpm audit`) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: secured` set in frontmatter

**Approval:** secured 2026-12-15
