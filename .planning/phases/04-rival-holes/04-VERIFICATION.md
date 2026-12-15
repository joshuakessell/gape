---
phase: 04-rival-holes
verified: 2026-12-15T07:00:00Z
status: human_needed
score: 4/5 must-haves verified
covered_files:
  - .planning/phases/04-rival-holes/04-01-PLAN.md
  - .planning/phases/04-rival-holes/04-01-SUMMARY.md
  - .planning/phases/04-rival-holes/04-02-PLAN.md
  - .planning/phases/04-rival-holes/04-02-SUMMARY.md
  - .planning/phases/04-rival-holes/04-03-PLAN.md
  - .planning/phases/04-rival-holes/04-03-SUMMARY.md
  - .planning/phases/04-rival-holes/04-04-PLAN.md
  - .planning/phases/04-rival-holes/04-04-SUMMARY.md
  - .planning/phases/04-rival-holes/04-05-PLAN.md
  - .planning/phases/04-rival-holes/04-05-SUMMARY.md
  - .planning/phases/04-rival-holes/04-06-PLAN.md
  - .planning/phases/04-rival-holes/04-06-SUMMARY.md
  - .planning/phases/04-rival-holes/04-07-PLAN.md
  - .planning/phases/04-rival-holes/04-07-SUMMARY.md
  - .planning/phases/04-rival-holes/04-08-PLAN.md
  - .planning/phases/04-rival-holes/04-08-SUMMARY.md
  - .planning/phases/04-rival-holes/04-09-PLAN.md
  - .planning/phases/04-rival-holes/04-09-SUMMARY.md
  - apps/client/src/game/gameLoop.ts
  - apps/client/src/game/holeSwallow.ts
  - apps/client/src/game/rivalSystem.ts
  - apps/client/src/scene/holeShader.ts
  - apps/client/src/ui/Results.tsx
  - packages/shared/src/holes.ts
  - packages/shared/src/rivalAi.ts
  - packages/shared/src/rivals.ts
covered_digest: "v4:sha256:8601fcd259b9a2145133f4cb77be164445a818d6c557c374f3dfe62a21c5435d"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Mid-range phone, full round at the default 3 rivals (then ?rivals=6 stress): watch the DEV readout and feel for dips"
    expected: "Smooth play, about 60 fps, no sustained dips below about 30; rival AI time near 0 ms in the readout"
    why_human: "ROADMAP SC5 names a mid-range phone. Node budget tests and a SwiftShader run measure CPU cost only, not phone GPU frame rate. The formal full-round gate is Phase 5 (MOB-03)."
  - test: "Phone: with 3 rivals, check each rim is identifiable by colour on road, sidewalk, park and the outside blue, and is never mistaken for the player's cream rim"
    expected: "Seven rim colours read as distinct and none looks like the player's"
    why_human: "04-04 backstop. Colour contrast was tested numerically; perceived distinctness on a phone screen in daylight is visual."
  - test: "Phone: a rival partly overlapping a larger hole, and a rival behind a tall building (UI-3 fix 71e8017)"
    expected: "Overlap reads as one clean larger circle with no rim inside the larger hole; an occluded rival's lip does not float on the roof; the 8-slot ground shader runs on the phone GPU"
    why_human: "04-04 backstop. The depth-test fix was never viewed on a device."
  - test: "Phone: chips with 3 and 6 rivals on a 360px portrait screen, and several rivals close together"
    expected: "Chips stay readable, do not hide the player's hole, and the farther chip hides where two overlap"
    why_human: "04-06 backstop. Declutter and clamp were tested in unit tests and at 390 wide only."
  - test: "Phone, 360x640 portrait: end a round with rivals (Results card with the Place row) and the longest heading 'Swallowed by Gobbler!'"
    expected: "Card fits without scrolling, heading wraps to two lines and is not cut off; short landscape keeps two columns"
    why_human: "04-07 and 04-08 backstops. The UI review never ran 360x640, and 'Stage 1: Pothole' already wraps at 390."
  - test: "Phone: provoke swallow toasts with ?rivals=7&aggr=1&speed=1.25&grace=0 (DEV build) while a stage-up banner shows"
    expected: "'You swallowed Rusty!' and 'Gulp swallowed Chomp' appear once, below the banner and clear of the hole in portrait, wrap centred at 360px, and the live region speaks them once. Reduced motion fades the 'you' toast."
    why_human: "The toast never appeared in any automated run, including this one. Only unit tests and code reading cover it."
  - test: "Design sign-off on the 25 s opening grace (04-BALANCE.md)"
    expected: "Accept that the player cannot be swallowed in the first 25 s even when fully inside a larger rival, and that no shield cue is shown"
    why_human: "SC3 as written has no grace exception. The grace was added after the plans to fix a balance problem. It is documented and tested, but it narrows the criterion, so the owner should accept it (or add an override) and decide on a visible cue."
---

# Phase 4: Rival Holes Verification Report

**Phase Goal:** Rival AI holes roam the city competing with the player for the same props and growing on their own, a larger hole can swallow a smaller one, and rival count, aggression and speed are tunable and cheap enough for a phone.
**Verified:** 2026-12-15
**Status:** human_needed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Several rival holes visibly roam, head toward props they can swallow, and grow through size stages | VERIFIED | `rivalSystem.ts` (`startRivals`, 5 Hz `think` via shared `decide`, per-frame `steer` with the player's `stepHole` and bounds, `ease` to `stageRadius`). `rivalSense.ts` finds only swallowable props. `rivalRoam.test.ts` and `rivalSense.test.ts` pass. In my headless run at `?rivals=6` there were 6 chips and live props fell from 643 to 213, so rivals were eating. 04-BALANCE.md reports a median rival at stage 4 by 60 s. |
| 2 | Rivals compete for the same props: a prop a rival swallowed is gone for the player, and the reverse | VERIFIED | One shared prop pool. `physics/capture.ts` picks one capturing hole per prop (nearest, then lower id). `propOwners` credits the owning hole. `gameLoop.applyPoints` pays by hole id. `rivalCompete.test.ts` covers rival-eats-then-player-cannot, the reverse, and contested props. |
| 3 | A hole that fully fits inside a larger hole is swallowed by it, rival or player | VERIFIED (with a scoped deviation, see Gaps Summary) | `packages/shared/src/holes.ts`: `swallowsHole` requires a strictly larger radius and `fitsInHole`. `resolveHoleSwallows` is pure, smallest first, gain `round(score/2)+10`. `holeSwallow.ts` is called from `stepGame` after scoring and before benchmarks. It disables the ring, transfers pit props, ends the round with `swallowed` and names the killer. `holeSwallow.test.ts` and `holes.test.ts` pass. Headless run: round ended "Swallowed by Chomp!" with Place `7th of 7`. The player is protected for the first 25 s (`OPENING_GRACE`). |
| 4 | Rival count, aggression and speed change from one tuning config, and the next round reflects the new values | VERIFIED | `DEFAULT_RIVAL_CONFIG` and `assertRivalConfig` are in shared. `rivalTuning.ts` holds the current config. `session.startRound` calls `startRivals(currentRivalConfig())`, so values are read at round start. The DEV URL override is gated on `import.meta.env.DEV` and clamped. `rivalTuning.test.ts` passes. The headless run with `?rivals=6` gave 6 rivals. |
| 5 | A round with several rivals holds a smooth frame rate on a mid-range phone | UNCERTAIN (human) | The automated side holds. `rivalBudget.test.ts` runs 3 and 6 rivals through real `stepGame` with ceilings of physics mean 4 ms, AI mean 1 ms, frame mean 6 ms, and awake and visited bounded. The headless readout showed `ai 0.0 ms` and awake 62 to 174 of 643 props. Shader loop is fixed at 8 slots, chips write transforms only on change. No phone frame rate was measured, so this stays a human item. |

**Score:** 4/5 truths verified, 1 routed to human verification.

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `packages/shared/src/{holes,rivals,rivalAi,rivalGoals,rivalSpawn}.ts`, `city/chunks.ts` | VERIFIED | Substantive and re-exported from `index.ts`. Shared suite is 282 tests with about 99.8% statement coverage per the review. |
| `apps/client/src/game/{holes,rivalSystem,rivalSense,rivalTuning,holeSwallow,holeEvents,aiTiming}.ts` | VERIFIED | All wired. Session, gameLoop and main import and call them. |
| `apps/client/src/physics/{capture,rings}.ts`, `propBodies`, `pitControl`, `activeSet`, `world` | VERIFIED | Multi-hole: ring pool, ownership, active set over all views. |
| `scene/{holeShader,holeList,Ground,Hole,palette}`, `content/rivals.ts` | VERIFIED | Shader loops over `MAX_HOLES` (8). Ground and Hole both call `fillHoleList`. |
| `scene/{chipProjection,chipDriver,chipDeclutter,RivalLabelDriver}`, `ui/{RivalLabels,chipRegistry}` | VERIFIED | `RivalLabelDriver` is mounted in `Scene.tsx`, `RivalLabels` in `ScreenRoot.tsx`. |
| `ui/{format,Hud,Results}.tsx` | VERIFIED | `statRows` puts Place first. `EventToast` is the last HUD child. `swallowedBy` heading is wired. |
| `apps/client/src/__tests__/{rivalCompete,rivalRoam,rivalBudget,rivalBalance,holeSwallow,rivalTuning,...}` | VERIFIED | All present and passing. |

### Key Link Verification

| From | To | Status |
|------|----|--------|
| `gameLoop.stepGame` to `stepRivals`, `holeViews`/`stepPhysics`, `applyHoleSwallows`, `applyBenchmarks` (that order) | WIRED |
| `session.startRound` to `startRivals(currentRivalConfig())`; `resetGame` to `stopRivals` and `resetHoleEvents` | WIRED |
| `main.tsx` to `applyRivalOverrides(search, import.meta.env.DEV)` | WIRED |
| `holeSwallow` to `resolveHoleSwallows` (shared), `disableHoleRing`, `transferPitProps`, `endBySwallow` | WIRED |
| `Ground`/`Hole` to `fillHoleList`; `holeShader` to `MAX_HOLES` | WIRED |
| `holeEvents` to `wasOnScreen` (toast only when seen); `Results` to `statRows` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Chips, lips, shader | `allHoles()` | live registry, positions from `stepRivals` | Yes | FLOWING |
| Results Place and swallowed-by | `hud.place`, `hud.swallowedBy` | `notePlaceIfEnded`, `endBySwallow` | Yes. Headless run showed "Swallowed by Chomp!" and "7th of 7". | FLOWING |
| Rival score | `applyPoints(stepPhysics(...))` | physics capture by hole id | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full gate, forced uncached | `pnpm --filter @gape/shared build`, `pnpm lint`, `pnpm typecheck`, `pnpm test --force` | shared 282 and client 437 pass, 3 tasks successful, lint and typecheck clean | PASS |
| Rival integration tests | vitest on rivalCompete, holeSwallow, rivalRoam, rivalBudget, rivalTuning | 59 of 59 pass | PASS |
| Headless smoke (Chromium, SwiftShader, 390x844, `?rivals=6&aggr=1&speed=1.25&grace=0`, dev server I started and killed) | Play, sample every 5 s | 6 chips, live props 643 to 213, round ended "Swallowed by Chomp!" at 0:54 with Place "7th of 7", zero console errors | PASS |
| Swallow toast visible | same run | `.hud__event` never appeared | NOT OBSERVED (human item) |

No screenshots were saved to the repo and the working tree is clean.

### Probe Execution

SKIPPED: no probes declared by this phase.

### Requirements Coverage

| Requirement | Status | Evidence |
|-------------|--------|----------|
| AI-01 | SATISFIED | Rivals spawn, roam, seek swallowable props and grow (SC1) |
| AI-02 | SATISFIED | One prop pool, one owner per capture (SC2) |
| AI-03 | SATISFIED | Strict-containment rule, wired and tested. The 25 s grace for the player is documented. |
| AI-04 | SATISFIED for tunability. Cheapness is shown by CPU budget tests; phone feel is a human item. |

No orphaned requirements. REQUIREMENTS.md maps AI-01 to AI-04 to Phase 4 and all four appear in the plans.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX` or `TODO` markers in `apps/client/src` or `packages/shared/src`. Code review: 0 critical, 3 warnings (WR-01 to WR-03, all fixed with commits), 5 info (IN-02, IN-03, IN-04 fixed). Open and non-blocking: IN-01 (game modules import view modules, architectural, deferred) and IN-05 (a tie branch in `capturingView` that cannot fire, a necessity finding). Security: 26 of 26 threats closed. UI review: 20 of 24 with no blocker, and its three priority fixes were applied.

### Human Verification Required

See the `human_verification` list in the frontmatter. SC5 and the backstop truths declared in plans 04-04, 04-06, 04-07 and 04-08 are phone-only, as is the toast, which no automated run has seen on screen.

### Gaps Summary

There are no blocking gaps. Every artifact exists, is substantive and is wired. The gate passes uncached, and a real headless round shows rivals roaming, eating props and swallowing the player with a correct Results screen.

Three points are not blockers but the owner should know them.

1. **SC3 scoped by the opening grace.** After the balance pass the player cannot be swallowed in the first 25 s, and rivals do not hunt before then. This is intentional and tested (`holeSwallow.test.ts`, `rivalBalance.test.ts`, 04-BALANCE.md), but it was not in the original criterion. If accepted, record it as an override:

   ```yaml
   overrides:
     - must_have: "A hole that fully fits inside a larger hole is swallowed by it, whether the smaller hole is a rival or the player"
       reason: "Balance pass: the player is protected for the first 25 s (OPENING_GRACE) because rivals at 0.85 speed swallowed a greedy bot within 30 s"
       accepted_by: "{owner}"
       accepted_at: "{ISO timestamp}"
   ```

2. **Default rival speed is 0.65, not the 0.85 in the plans and CONTEXT.** The balance pass changed it, and the config is still validated and tunable. The 04-01 plan truth quotes 0.85, which is out of date; the ROADMAP criteria do not name a value.
3. **Balance numbers come from a greedy bot, not a phone player.** Whether rivals feel fair is a human judgement. 04-BALANCE.md also notes that rounds are not bit-identical when replayed in one process, which is worth a look in Phase 5.

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_
