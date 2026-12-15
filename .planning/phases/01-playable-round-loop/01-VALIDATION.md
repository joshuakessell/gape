---
phase: "1"
slug: "playable-round-loop"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-06"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.9 (`@gape/shared`, and `@gape/client` in a node environment added by plan 01-01 under working assumption A5, RESEARCH Open Question 6) |
| **Config file** | `packages/shared/vitest.config.ts` (include `src/**/*.test.ts`, coverage thresholds 80/80/80/80, excludes `src/index.ts`) |
| **Quick run command** | `pnpm --filter @gape/shared test` |
| **Full suite command** | `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build` |
| **Estimated runtime** | ~1 second quick, ~30 seconds full |

Filter note: pass the file filter straight to the script (`pnpm --filter @gape/shared test round`). With `-- round`, vitest runs every file and exits 0 even when nothing matches. Client tests run with `pnpm build && pnpm --filter @gape/client exec vitest run <file>`, because `pnpm --filter @gape/client test` exits 0 silently until a `test` script exists.

Baseline on 2026-12-06: 9 test files and 59 tests pass, coverage 100%, typecheck and build pass. `pnpm lint` fails only because ESLint scans the tracked `.claude/` tooling folder.

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @gape/shared test`, plus `pnpm typecheck` when client files change
- **After every plan wave:** Run `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Before `/gsd-verify-work`:** Full suite must be green, and CI must be green on the pull request
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

Filled in from the PLAN.md files once they exist (`/gsd-validate-phase 1`). Requirement-level map from RESEARCH.md, with the plan that owns each requirement (plans 01-01 to 01-09; waves 1: 01-01, 01-08 · 2: 01-02 · 3: 01-03, 01-04 · 4: 01-05, 01-09 · 5: 01-06 · 6: 01-07):

| Requirement | Plan(s) | Behavior | Test Type | Automated Command | File Exists |
|-------------|---------|----------|-----------|-------------------|-------------|
| RND-01 | 01-01 | `initialRound` starts at the opening time; `tickRound` counts down and tracks elapsed time | unit + client e2e | `pnpm --filter @gape/shared test round`; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/session.test.ts` | ❌ W0 (`round.test.ts`, `session.test.ts`) |
| RND-02 | 01-03 | `benchmarkAt(0)` is 30 and the curve rises strictly | unit | `pnpm --filter @gape/shared test round` | ❌ W0 |
| RND-03 | 01-03 | `applyScore` adds the extension, carries remaining time over, chains across two benchmarks, bounded by `MAX_BENCHMARK_CHAIN` | unit + client | `pnpm --filter @gape/shared test round`; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/benchmark.test.ts` | ❌ W0 |
| RND-04 | 01-01, 01-03 | Timer reaching zero ends the round with reason `timeout` (01-01); eating every prop ends it with reason `cleared` (01-03); paused and ended rounds do not tick (01-05) | unit + client | `pnpm --filter @gape/shared test round`; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/session.test.ts src/__tests__/benchmark.test.ts` | ❌ W0 |
| RND-05 | 01-03 | Rules are config-driven and free of DOM/three imports | unit + lint | `pnpm lint && pnpm test:coverage` | ❌ W0 |
| UI-01 | 01-01, 01-07 | Title with Play starts a round | client e2e + manual | `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/session.test.ts` | ❌ W0 |
| UI-02 | 01-05 | `pauseRound` / `resumeRound` freeze and restore the clock | unit + client | `pnpm --filter @gape/shared test round`; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/pause.test.ts` | ❌ W0 |
| UI-03 | 01-01, 01-07 | Results with Play Again and Back to Title | client e2e + manual | `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/session.test.ts` | ❌ W0 |
| UI-04 | 01-06 | HUD formatting (clock, caption, bar fill) | client unit + manual | `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/format.test.ts` | ❌ W0 |
| MOB-01 | 01-04, 01-09 | `clampStick` / `stickDirection` dead zone, clamp and direction; `screenToGround` test vectors (01-04); a drag moves the hole through `stepGame` (01-04); touch layer on a real phone (01-09, manual) | unit + client | `pnpm --filter @gape/shared test stick`; `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/stickState.test.ts` | ❌ W0 (`stick.test.ts`, `stickState.test.ts`) |
| MOB-02 | 01-06 | Camera keeps the same apparent size in both orientations | client unit + manual | `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/cameraConfig.test.ts` | ❌ W0 |
| FND-01 | 01-02 | `resetGame()` restores hole, props, round and HUD; three cycles in a row are identical | unit (client, node env) | `pnpm build && pnpm --filter @gape/client exec vitest run src/__tests__/reset.test.ts src/__tests__/session.test.ts` | ❌ W0 (needs client vitest) |
| FND-02 | 01-02 | No `holeState.radius` field; every reader uses the single growth radius | typecheck + grep | `pnpm typecheck` | n/a |
| FND-03 | 01-08 | CI workflow exists; lint, typecheck, tests and build pass | CI + local | `pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build` | ❌ W0 (`.github/workflows/ci.yml`) |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `eslint.config.mjs` — add `.claude/**` to the ignores (blocks every CI lint run until done) — plan 01-08
- [ ] `packages/shared/src/__tests__/round.test.ts` — RND-01..05 and UI-02 rules — plans 01-01, 01-03, 01-05
- [ ] `packages/shared/src/__tests__/stick.test.ts` — MOB-01 stick and screen-to-ground maths — plan 01-04
- [ ] `.github/workflows/ci.yml` — FND-03 — plan 01-08
- [ ] `@gape/client` vitest dev dependency, `test` script and `src/__tests__/session.test.ts` — plan 01-01 (assumption A5); FND-01 reset tests build on it in plan 01-02

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Title screen, HUD and results content readable on a phone | UI-01, UI-03, UI-04 | Visual, device-dependent | Open the LAN URL on a phone, check title, play a round, read the HUD, reach results |
| Fits portrait and landscape with no content under the notch or safe areas | MOB-02 | Needs a real device with a notch | Rotate the phone mid-round and on each screen; check HUD corners and buttons |
| Stick responds immediately and feels right | MOB-01 | Feel and latency on touch hardware | Steer around the map with one thumb in portrait |
| Auto-pause when the app is switched or the screen locks | UI-02 | Browser lifecycle events on a real device | Start a round, switch apps, come back; lock and unlock the screen |
| Relaxed pacing (60 s, +20 s, 1.3× curve) feels right | RND-02, RND-03 | Tuning, not correctness | Play three rounds and note where the timer runs out |
| CI runs on a pull request | FND-03 | Only provable by opening a PR | Open a PR and confirm the CI check runs and passes |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
