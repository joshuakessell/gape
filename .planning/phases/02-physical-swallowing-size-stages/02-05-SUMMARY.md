---
phase: 02-physical-swallowing-size-stages
plan: 05
subsystem: ui
tags: [stage-up, hud, banner, live-region, rim-pulse, haptics, reduced-motion]

requires:
  - phase: 02-physical-swallowing-size-stages
    provides: stage radius easing and tier gating (02-02), engine boot (02-03), camera and hole speed curve (02-07)
provides:
  - One stage-up cue per stage increase (noteStageUp), cleared with the round
  - HUD fields stageSeq and lastCue; StageBanner keyed on stageSeq
  - liveMessage announces "Stage up! <Name>" ahead of goal text
  - stageFx shared rim pulse (0.6 s linear decay) driving the shader rim and the lip scale
  - haptics.buzz, one 40 ms vibration per stage-up where navigator.vibrate exists
affects: [Phase 5 mobile pass (phone checks below), Phase 3 content]

actuals:
  tokens: 5200
  tasks: 2
  commits: 2

plan_head_before: 6ee20cfb93566d26b806da048ed825a4a3835b05
plan_head_after: d882f7be936424052f44d918bab163a9e15499e4
commits: 2

tech-stack:
  added: []
  patterns:
    - "Mutable singleton (stageFx) read in useFrame, decayed in exactly one place (Hole.tsx), never React state"
    - "Banner keyed on a per-round counter so each stage-up remounts it and replays the CSS animation"

key-files:
  created:
    - apps/client/src/game/stageFx.ts
    - apps/client/src/game/haptics.ts
    - apps/client/src/__tests__/stageUp.test.ts
  modified:
    - apps/client/src/game/store.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/ui/Hud.tsx
    - apps/client/src/ui/format.ts
    - apps/client/src/styles.css
    - apps/client/src/scene/Hole.tsx
    - apps/client/src/scene/holeShader.ts
    - apps/client/src/scene/Ground.tsx
    - apps/client/src/__tests__/format.test.ts

key-decisions:
  - "noteStageUp is called every running frame after applyBenchmarks, so a goal and a stage-up on one frame leave lastCue 'stage' and the live region speaks the stage-up"
  - "The pulse is triggered from noteStageUp (session) and decayed only in Hole's useFrame, so stepGame never decays it and node tests see the peak value 1"
  - "Short-landscape banner (one row, max-height 480px) added in the same styles.css edit, per the approved UI-SPEC"

requirements-completed: [GRW-03]

coverage:
  - id: E1
    description: "Reaching a new stage shows a Stage up! banner above the new stage name under the HUD bar, replayed per stage-up, with the chip popping to the new name"
    requirement: GRW-03
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/stageUp.test.ts#cues once per stage increase and never pauses the round"
        status: pass
    human_judgment: false
  - id: E2
    description: "Exactly one cue per increase; a two-threshold frame gives one cue naming the landing stage; no cue before the first stage; Play Again clears it"
    requirement: GRW-03
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/stageUp.test.ts#stage-up cue in the game loop"
        status: pass
    human_judgment: false
  - id: E3
    description: "Live region says 'Stage up! Manhole' once per stage-up; goal announcements unchanged when no stage-up"
    requirement: GRW-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/format.test.ts#stage-up live text"
        status: pass
    human_judgment: false
  - id: E4
    description: "Rim pulse jumps to 1, decays linearly over 0.6 s, never negative, never re-rises on the same stage, resets with the round"
    requirement: GRW-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/stageUp.test.ts#stage-up rim pulse"
        status: pass
    human_judgment: false
  - id: E5
    description: "One 40 ms vibration per stage-up (one for a two-stage jump); nothing called and nothing thrown where vibrate is missing"
    requirement: GRW-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/stageUp.test.ts#stage-up haptic"
        status: pass
    human_judgment: false
  - id: E6
    description: "Reduced motion drops the lip scale pop and the banner zoom (banner only fades)"
    requirement: GRW-03
    verification:
      - kind: other
        ref: "Hole.tsx REDUCED_MOTION guard and styles.css prefers-reduced-motion block (stage-banner-fade); judged by reading, not testable in node"
        status: pass
    human_judgment: false
  - id: E7
    description: "On a phone in portrait the stage-up is clearly noticeable (banner, chip pop, rim pulse, camera easing out) without hiding the hole or interrupting steering"
    requirement: GRW-03
    verification: []
    human_judgment: true
    rationale: "How clear and unobtrusive the cue feels needs a real phone (ROADMAP success criterion 5)"

duration: 15min
completed: 2026-12-15
status: complete
---

# Phase 02 Plan 05: Stage-up feedback Summary

**Each stage-up now shows a non-blocking "Stage up!" banner naming the new stage, announces it once to screen readers, flashes the hole rim once and gives one 40 ms phone tap, all honouring reduced motion.**

## Performance

- **Duration:** about 15 min
- **Tasks:** 2 of 2
- **Files changed:** 13 (3 new, plus this summary)

## Accomplishments

- `noteStageUp(tier)` in `session.ts`: one cue per increase however many thresholds one frame crosses; reset in `resetGame`; `noteExtension` sets `lastCue` to `'goal'`. Called from `stepGame` after the benchmarks and before `tickRound`, so a buzzer-frame stage-up still shows.
- HUD store gained `Cue`, `stageSeq` and `lastCue`; `StageBanner` renders under the benchmark bar only when `stageSeq > 0`, keyed on `stageSeq`, `aria-hidden`; `liveMessage` speaks `stageUpText(tier)` when the last cue is a stage-up.
- Banner CSS per the approved UI-SPEC: secondary fill at 85%, 3px ink border, pill radius, Label 14/900 over Heading 28/900 with the 3px ink stroke, `nowrap`, `pointer-events: none`, `stage-banner` 1600 ms keyframes, one-row layout under `max-height: 480px`, and `stage-banner-fade` (opacity only) under reduced motion. No accent or alert colour.
- `stageFx` pulse: shader rim band widens by `1 + 1.5 * uPulse` and mixes toward white by `0.5 * uPulse`; the lip scales by up to 12% except under reduced motion; decay happens only in `Hole.tsx`'s `useFrame`.
- `buzz(40)` through `navigator.vibrate`, feature-detected.

## Task Commits

1. Task 1 (tracer): `023487d` feat(02-05): stage-up banner and live-region announcement, once per stage increase
2. Task 2: `d882f7b` feat(02-05): one rim pulse and one optional haptic tap per stage-up

Tracer gate: `<verify>` is automated-only; it passed end to end (build, 17 targeted tests, typecheck, lint) before Task 2 started. Auto-approved (autopilot): tracer verified, expanded.

## Verification

- `pnpm lint` (0 problems), `pnpm typecheck`, `pnpm test` (shared 111, client 85, total 196; baseline 186), `pnpm test:coverage` (shared 100%), `pnpm build` all pass.
- `session.ts` is 188 lines (limit 200).
- Acceptance greps all met (stageSeq/lastCue in store, noteStageUp in session and loop, banner classes in Hud and CSS, uPulse in shader and Ground, stageFx and prefers-reduced-motion in Hole).

## Deviations from Plan

None. The plan executed as written, with the UI-SPEC's short-landscape banner rule added to the same styles.css edit as the spec instructs.

## Auto-approved decisions (autopilot)

- Tracer feedback gate after Task 1: verify is automated-only and passed, so expansion proceeded with no human checkpoint.
- No other checkpoints in the plan.

## Manual-only (real phone)

- In portrait, a stage-up is clearly noticeable (banner, chip pop, rim pulse, camera easing out) without hiding the hole or interrupting steering (ROADMAP success criterion 5).
- Banner fits on one line at 360px width ("Sinkhole") and in short landscape (360px tall) stays under about 50px, overlapping the hole only briefly at Abyss.
- With reduced motion on: the banner only fades and the lip does not scale.
- On an Android phone: exactly one short buzz per stage-up; nothing on iOS.

## Known Stubs

None.

## Threat Flags

None. T-02-11 (one decaying pulse per increase, tested) and T-02-12 (one 40 ms feature-detected buzz, tested) are mitigated as planned.

## Self-Check: PASSED

- Created files exist: stageFx.ts, haptics.ts, stageUp.test.ts.
- Commits `023487d` and `d882f7b` are in the branch history.
