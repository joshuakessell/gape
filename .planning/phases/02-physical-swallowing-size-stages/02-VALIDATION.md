---
phase: "02"
slug: "physical-swallowing-size-stages"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| GRW-01 | Stage table, `stageForScore`, `applyEaten`, `easeRadius` | unit (shared) | `pnpm --filter @gape/shared test stages growth` | ❌ W0 | ⬜ pending |
| GRW-01 | Every class reachable with the real manifest | unit (client) | `pnpm --filter @gape/client exec vitest run src/__tests__/stageTuning.test.ts` | ❌ W0 | ⬜ pending |
| GRW-02 | `stageAllows` truth table; disallowed prop never enters the pit | unit + Rapier integration | `pnpm --filter @gape/shared test stages` / `.../physicsGating.test.ts` | ❌ W0 | ⬜ pending |
| GRW-03 | One stage-up event per crossing, cleared on reset | unit (client) | `.../stageUp.test.ts` | ❌ W0 | ⬜ pending |
| GRW-04 | Disallowed prop under the hole wobbles and stays up | unit + integration | `.../physicsGating.test.ts` | ❌ W0 | ⬜ pending |
| PHY-01 | Props settle and sleep; poses come from bodies; edge impulse tips | Rapier integration | `.../physicsRest.test.ts` | ❌ W0 | ⬜ pending |
| PHY-02 | Fit falls and scores once; too wide rests on rim; grows then scores; no pop on leaving | Rapier integration + unit | `.../physicsHole.test.ts` / `pnpm --filter @gape/shared test swallowRules` | ❌ W0 | ⬜ pending |
| FND-01 | Play Again ×3 identical, bodies reused, asleep | Rapier integration | `.../reset.test.ts` | ✅ rewrite | ⬜ pending |
| RND-04 | Cleared ending still fires | unit (client) | `.../benchmark.test.ts` | ✅ update | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/shared/src/__tests__/stages.test.ts`, `swallowRules.test.ts`, `physicsConfig.test.ts`; rewrite `growth.test.ts`; update `layout.test.ts`
- [ ] `apps/client/src/__tests__/physicsRest.test.ts`, `physicsHole.test.ts`, `physicsGating.test.ts`, `stageUp.test.ts`, `stageTuning.test.ts`, `physicsLoader.test.ts`; rewrite `reset.test.ts`; update `benchmark.test.ts`, `manifest.test.ts`
- [ ] `pnpm --filter @gape/client add @dimforge/rapier3d-compat@^0.21.0` with the lockfile committed
- [ ] Client test helper: build a physics world and advance N steps with the hole at (x, z)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Tip and tumble look believable | PHY-01 | Feel needs eyes on a phone | Drive along a row of props; edge props tip in, others stay put |
| Wobble reads as "too big" | GRW-04 | Feel | Park under a kiosk as a Pothole; it shakes but stays up |
| Stage-up cue is clear | GRW-03 | Feel | Reach Manhole; banner, chip pop, rim pulse and camera ease are all noticeable |
| Frame rate with physics | PHY-01/02 | Needs a phone GPU/CPU | Full 60 s round; no visible stutter |
| Play waits briefly on mobile data | — | Network | First Play on mobile data starts within a few seconds |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
