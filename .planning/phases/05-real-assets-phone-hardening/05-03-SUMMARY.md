---
phase: 05-real-assets-phone-hardening
plan: 03
subsystem: client-rendering
tags: [dpr, adaptive-quality, r3f, localStorage, vitest]
status: complete

requires:
  - phase: 05-real-assets-phone-hardening
    provides: none (wave 1, independent)
provides:
  - "quality.ts: pure one-way DPR governor (DPR_TIERS, startTier, parseStoredTier, makeGovernor, stepGovernor, disturbGovernor)"
  - "qualityState.ts: live governor, readStartDpr, persistTier, disturbQuality, isSuppressed, currentDpr"
  - "Quality.tsx: frame-callback driver that calls setDpr"
affects: [05-06, 05-09]

actuals:
  tokens: 11000
  tasks: 2
  commits: 2
plan_head_before: bbd28b0868af89ea68c7370963033a4aed8e3967
plan_head_after: e6a20e7bbd2b786c026166d8c6d3993c94ceb6e8

tech-stack:
  added: []
  patterns:
    - "Pure state machine mutated in place; driver is a thin useFrame component"
    - "Canvas dpr is a constant number so a React re-render never undoes a setDpr step"
    - "Storage injected as a two-method interface so tests use plain fakes"

key-files:
  created:
    - apps/client/src/scene/quality.ts
    - apps/client/src/scene/qualityState.ts
    - apps/client/src/scene/Quality.tsx
    - apps/client/src/__tests__/quality.test.ts
    - apps/client/src/__tests__/qualityState.test.ts
  modified:
    - apps/client/src/App.tsx

key-decisions:
  - "Extra exports beyond the plan list: deviceEnv, resetQuality, TierStorage, DeviceEnv, Sample (needed for injection and test reset)"
  - "A stored tier is applied only at or below the device base tier, so it can lower but never raise the start"

patterns-established:
  - "Transitions call disturbQuality(now); 05-06 can reuse it for a model swap"

requirements-completed: [MOB-03]
---

# Phase 5 Plan 03: Adaptive DPR Governor Summary

One-way adaptive canvas resolution: tiers [2, 1.5, 1.25] capped by the device, a 90-frame window at over 20 ms steps down at most once per 3 s, and the settled tier is remembered under `gape.dpr`.

## What was built

- `scene/quality.ts`: pure governor (no React, three or DOM). Frames over 250 ms, suppressed frames, fixed (sub-1.25 screens) and the 1.5 s settle window are never counted. A step sets the settle window and the cooldown; the tier never rises.
- `scene/qualityState.ts`: lazily created live governor, `readStartDpr` (device ratio plus validated `gape.dpr`), `persistTier` (errors swallowed), `disturbQuality`, `isSuppressed`.
- `scene/Quality.tsx`: `useFrame` feeds the governor with delta in ms, `performance.now()` and suppression (screen not `playing` or page hidden), calls `setDpr` inside the frame callback and persists the tier. It disturbs the governor when the screen becomes `playing` and when the canvas size changes.
- `App.tsx`: `dpr={dpr}` constant from a `useState` initialiser replaces `dpr={[1, 1.5]}`; `<Quality />` is mounted inside the Canvas.

## Tests

`quality.test.ts` (14) and `qualityState.test.ts` (17) cover the tier table, window edges (89, 90, fast), cooldown and floor, outliers, suppression, settle, disturb, one-way over 1,000 windows, allow-list parsing, throwing storage and the suppression rule. Full run: shared 304, asset-pipeline 63, client 468 tests pass.

## Deviations from Plan

None - plan executed as written. The plan's Task 1 test for the cooldown was written with explicit timings (settle ends 2924 ms, window completes 4348 ms, inside the 3 s cooldown from the 1424 ms step) so it actually exercises the cooldown rather than the settle.

## Known Stubs

None.

## Manual-only (end-of-phase phone pass)

No flash or blank frame on a tier step; start tier 2 on a 3x phone may be heavy (UI-SPEC Open items 3 and 4). Not verifiable in jsdom/node.

## Self-Check: PASSED

Files created exist; commits 0f3ae26 and e6a20e7 are in HEAD; `pnpm lint`, `typecheck`, `test` and `build` exit 0.
