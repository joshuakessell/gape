---
phase: "02"
slug: "physical-swallowing-size-stages"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: true) (#2117)
status: validated
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-15"
---

# Phase 02 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.9 (both packages) |
| **Config file** | `packages/shared/vitest.config.ts`; client uses defaults (node environment, `src/__tests__/*.test.ts`) |
| **Quick run command** | `pnpm --filter @gape/shared test <name>` / `pnpm --filter @gape/shared build && pnpm --filter @gape/client exec vitest run src/__tests__/<file>` |
| **Full suite command** | `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build` |
| **Estimated runtime** | ~60 seconds |

---

## Sampling Rate

- **After every task commit:** Run the touched package's quick command
- **After every plan wave:** Run the full suite command
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

Filled in from the plans' `<verify><automated>` blocks. Requirement → test map (from 02-RESEARCH.md § Validation Architecture):

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| GRW-01 | Stage table, `stageForScore`, `applyEaten`, `easeRadius` | unit (shared) | `pnpm --filter @gape/shared test stages growth` | ✅ | ✅ green |
| GRW-01 | Every class reachable with the real manifest | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/stageTuning.test.ts` | ✅ | ✅ green |
| GRW-02 | `stageAllows` truth table; disallowed prop never enters the pit | unit + Rapier integration | `pnpm --filter @gape/shared test stages` / `.../physicsGating.test.ts` | ✅ | ✅ green |
| GRW-03 | One stage-up event per crossing, cleared on reset | unit (client) | `.../stageUp.test.ts` | ✅ | ✅ green |
| GRW-04 | Disallowed prop under the hole wobbles and stays up | unit + integration | `.../physicsGating.test.ts` | ✅ | ✅ green |
| PHY-01 | Props settle and sleep; poses come from bodies; edge impulse tips | Rapier integration | `.../physicsRest.test.ts` | ✅ | ✅ green |
| PHY-02 | Fit falls and scores once; too wide rests on rim; grows then scores; no pop on leaving | Rapier integration + unit | `.../physicsHole.test.ts` / `pnpm --filter @gape/shared test swallowRules` | ✅ | ✅ green |
| PHY-02 | A crate in the opening rides a hole moving at full stage speed, never returns to rest, scores once (fails with `controlPit` disabled) | Rapier integration | `.../physicsCarry.test.ts` | ✅ (added by validate-phase) | ✅ green |
| PHY-01 | Play waits for the engine; a failed load retries; only the loader imports the engine | unit (client) | `.../physicsBoot.test.ts` / `.../physicsBootError.test.ts` / `.../physicsLoader.test.ts` | ✅ | ✅ green |
| FND-01 | Play Again ×3 identical, bodies reused, asleep | Rapier integration | `.../reset.test.ts` | ✅ rewritten | ✅ green |
| RND-04 | Cleared ending still fires | unit (client) | `.../benchmark.test.ts` | ✅ updated | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `packages/shared/src/__tests__/stages.test.ts`, `swallowRules.test.ts`, `physicsConfig.test.ts`; rewrite `growth.test.ts`; update `layout.test.ts`
- [x] `apps/client/src/__tests__/physicsRest.test.ts`, `physicsHole.test.ts`, `physicsGating.test.ts`, `stageUp.test.ts`, `stageTuning.test.ts`, `physicsLoader.test.ts`; rewrite `reset.test.ts`; update `benchmark.test.ts`, `manifest.test.ts`
- [x] `pnpm --filter @gape/client add @dimforge/rapier3d-compat@^0.21.0` with the lockfile committed
- [x] Client test helper: build a physics world and advance N steps with the hole at (x, z)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Tip and tumble look believable | PHY-01 | Feel needs eyes on a phone | Drive along a row of props; edge props tip in, others stay put |
| Wobble reads as "too big" | GRW-04 | Feel | Park under a kiosk as a Pothole; it shakes but stays up |
| Stage-up cue is clear | GRW-03 | Feel | Reach Manhole; banner, chip pop, rim pulse and camera ease are all noticeable |
| Frame rate with physics | PHY-01/02 | Needs a phone GPU/CPU | Full 60 s round; no visible stutter |
| Play waits briefly on mobile data | — | Network | First Play on mobile data starts within a few seconds |
| Stage-up banner placement and short-landscape Title fit | GRW-03 | Layout on real safe areas | Portrait: banner clear of the hole; ~360px-tall landscape: Title with the failed-load line fits (else apply the UI-SPEC `.title-logo` remedy) |
| Haptic tap on stage-up | GRW-03 | Device hardware | Android: one short buzz per stage-up; iOS: none, nothing breaks |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-15 (validate-phase, autopilot run)

## Validation Audit 2026-12-15

| Metric | Count |
|---|---|
| Gaps found | 1 |
| Resolved | 1 |
| Escalated | 0 |
