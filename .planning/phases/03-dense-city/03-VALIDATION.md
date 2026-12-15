---
phase: "03"
slug: "dense-city"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 03 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from the research Validation Architecture; each plan's `<verify><automated>` blocks implement the rows below.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.9 (both packages) |
| **Quick run command** | `pnpm --filter @gape/shared test <name>` / `pnpm --filter @gape/shared build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| **Full suite command** | `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build` |
| **Estimated runtime** | ~90 seconds |

## Sampling Rate

- **After every task commit:** the touched package's quick command
- **After every plan wave:** the full suite command
- **Max feedback latency:** 90 seconds

## Validation Architecture (from 03-RESEARCH.md)

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 (shared: `packages/shared/vitest.config.ts`, include `src/**/*.test.ts`, coverage thresholds 80%; client: default config, tests under `apps/client/src/__tests__`) |
| Config file | `packages/shared/vitest.config.ts`; client has none (defaults) |
| Quick run command | `cd /root/gape/packages/shared && npx vitest run` ; `cd /root/gape/apps/client && npx vitest run src/__tests__/<file>` |
| Full suite command | `cd /root/gape && pnpm test && pnpm lint && pnpm typecheck` (shared must build first; turbo does) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CITY-01 | Zones partition the play area: no overlaps, full coverage, every point in exactly one zone, all five kinds present, intersections flagged | unit (shared) | `npx vitest run src/__tests__/cityZones.test.ts` | ❌ Wave 0 |
| CITY-01 | Generator is deterministic (same seed deep-equal) and stable across a seed sweep; uids contiguous and chunk ranges partition | unit (shared) | `npx vitest run src/__tests__/cityGenerate.test.ts` | ❌ Wave 0 |
| CITY-01 | Ground geometry: one quad per zone, area sum = bounds area, colours = palette per kind (linear), distinct layer heights, covers `bounds + GROUND_MARGIN` | unit (client) | `npx vitest run src/__tests__/groundGeometry.test.ts` | ❌ Wave 0 |
| CITY-01 | Shader keeps hole cut-out/rim strings; vertex colour attribute wired; rim vs palette contrast ≥ threshold | unit (client) | `npx vitest run src/__tests__/holeShader.test.ts` | ✅ extend |
| CITY-02 | Every placed prop footprint is inside a zone of an allowed kind per rule table (lamps/benches/bins/hydrants/signs on sidewalk; cars on road, not in intersections, axis-aligned; trees in park; buildings in lot) | unit (shared, seed sweep) | `npx vitest run src/__tests__/cityPlacement.test.ts` | ❌ Wave 0 |
| CITY-02 | No two footprints overlap (gap included), none within the spawn clear radius, buildings overlap nothing | unit (shared) | same file | ❌ Wave 0 |
| CITY-02 | Nothing floats or is buried: rest pose has `lowestY = 0` for every prop and the pose is on the ground slab | unit (client, via `seedPoses`/`lowestPointY`) | `npx vitest run src/__tests__/cityRest.test.ts` | ❌ Wave 0 |
| CITY-02 | Rect footprints and parts: `circumscribedRadius`, hull encloses parts, multi-part `lowestPointY` equals single-part for one part and is the true minimum for two | unit (shared) | `npx vitest run src/__tests__/swallowRules.test.ts src/__tests__/propShape.test.ts` | ✅ extend / ❌ new |
| CITY-02 | Merged prop geometry vertex count and bounding box match parts and hull; colour attribute present | unit (client) | `npx vitest run src/__tests__/propGeometry.test.ts` | ❌ Wave 0 |
| CITY-03 | Every class from small to tower has archetypes with placed instances; class list order and `tower` only allowed by Abyss | unit (shared + client) | `npx vitest run src/__tests__/stages.test.ts src/__tests__/manifest.test.ts` | ✅ extend |
| CITY-03 | Stage tuning on the generated city: 2× gap reachability per stage, something bigger exists per stage, per-quadrant swallowable-at-stage minimums, 1.4× opening rule for all classes incl. tower, total points ≥ `benchmarkAt(13)` | unit (client) | `npx vitest run src/__tests__/stageTuning.test.ts` | ✅ extend |
| PHY-03 | All bodies exist, all asleep after boot and 120 idle frames, drift ≤ 0.01 | integration (Node/Rapier) | `npx vitest run src/__tests__/physicsRest.test.ts` | ✅ update counts (260 → `placedProps.length`) |
| PHY-03 | Budget: sweep with the full city keeps awake ≤ bound, visited per frame ≤ bound, step mean/p95 and `initMs` under ceilings | integration | `npx vitest run src/__tests__/physicsBudget.test.ts` | ❌ Wave 0 |
| PHY-03 | Active-set edge cases: resisting prop keeps being visited until its clock resets; woken neighbour visited next frame; pit props always visited; far sleeping props skipped | integration | `npx vitest run src/__tests__/physicsActiveSet.test.ts` | ❌ Wave 0 |
| PHY-03 | Culling: visible chunk set at the start view is a small subset, grows with the stage, compaction writes exactly the live props in visible chunks, index-to-uid mapping correct (real `OrthographicCamera` + `Frustum`, no GL) | unit (client) | `npx vitest run src/__tests__/propCulling.test.ts` | ❌ Wave 0 |
| PHY-03 | DEV readout string includes step mean/max, init, live/awake/culled counts | unit (client) | `npx vitest run src/__tests__/physicsReadout.test.ts` | ❌ Wave 0 |
| PHY-03 | Reset/Play Again with the big city restores every body and is bounded in time | integration | `npx vitest run src/__tests__/reset.test.ts` | ✅ update counts |
| All | On-device frame rate with the full city, rim visibility on sidewalks, hole visible behind buildings, no visible pop-in at screen edges | manual (phone) | — (human verify, end of phase) | — |

### Sampling Rate
- **Per task commit:** the touched test file(s) via the quick commands above (client suite runs in about 5 s).
- **Per wave merge:** `pnpm lint` + `pnpm typecheck` + both test suites + `pnpm --filter @gape/shared test:coverage`.
- **Phase gate:** full suite green before `/gsd-verify-work`; shared coverage ≥ 80%.

### Wave 0 Gaps
- [ ] `packages/shared/src/__tests__/cityZones.test.ts`, `cityGenerate.test.ts`, `cityPlacement.test.ts`, `propShape.test.ts` — cover CITY-01/02 (covers the locked "no overlaps, full coverage, slot in right zone kind" tests)
- [ ] `apps/client/src/__tests__/groundGeometry.test.ts`, `propGeometry.test.ts`, `propCulling.test.ts`, `cityRest.test.ts`, `physicsBudget.test.ts`, `physicsActiveSet.test.ts`, `physicsReadout.test.ts`
- [ ] Update literal counts and isolation assumptions in `manifest.test.ts`, `physicsRest.test.ts`, `physicsHole.test.ts`, `reset.test.ts`, `stageTuning.test.ts`
- [ ] Shared pure helpers must exist before client tests can import them (build shared first)
- Framework install: none (vitest already present)

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Frame rate with the full city | PHY-03 | Phone GPU/CPU | Full 60 s round on a mid-range phone, DEV readout visible; no stutter |
| City reads as believable; rim visible on every zone; hole visible behind buildings; no pop-in at screen edges | CITY-01/02 | Visual judgement | Drive around every zone kind at each stage |

## Per-Task Verification Map (audited)

Paths: S = `packages/shared/src/__tests__/`, C = `apps/client/src/__tests__/`. All green.

| Req | Behaviour | Test files | Status |
|-----|-----------|------------|--------|
| CITY-01 | Zones partition play area, all kinds, intersections flagged, determinism, seed sweep | S cityZones | green |
| CITY-01 | Chunks: contiguous uids, ranges partition | S cityChunks | green |
| CITY-01 | Ground geometry, kerbs/marks, colours, bounds | C groundGeometry, palette | green |
| CITY-01 | Shader rim/cut-out, contrast | C holeShader, propContrast | green |
| CITY-02 | Zone-kind placement rules, no overlap, start clear, axis yaw, variants | S cityPlacement; C cityContent, cityPlacementReal (added) | green |
| CITY-02 | Footprint wholly inside own zone; cars/buses on non-intersection road, axis-aligned; buildings only on lots | C cityPlacementReal (added) | green |
| CITY-02 | Nothing floating or buried (lowestY = 0) | C cityContent, physicsRest | green |
| CITY-02 | Rect footprints, multi-part shapes, merged geometry | S propShape, swallowRules, footprint; C propGeometry, physicsShapes, propTint | green |
| CITY-03 | Every class has archetypes and placed props, stage tuning, 1.4x opening, supply | S stages; C manifest, cityArchetypes, cityBuildings, stageTuning | green |
| PHY-03 | All bodies asleep at boot, budget, active set edges, gating | C physicsRest, physicsBudget, physicsActiveSet, physicsGating, physicsBoot*, physicsHole, physicsCarry | green |
| PHY-03 | Culling, compaction, displaced props still drawn | C propCulling | green |
| PHY-03 | DEV readout (covered by `readoutText`; no separate `physicsReadout` file) | C readoutText | green |
| PHY-03 | Reset / Play Again with the full city | C reset | green |

Audit gap filled: shipped-city zone containment and vehicle placement (`cityPlacementReal.test.ts`). The draft's `cityGenerate`, `cityRest` and `physicsReadout` files were delivered inside `cityZones`, `cityContent` and `readoutText`.

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-15
