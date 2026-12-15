---
phase: 05-real-assets-phone-hardening
plan: 06
subsystem: client-loading
tags: [load-order, bounded-queue, gpu-upload-pump, dpr-governor, dev-readout]
status: complete

requires:
  - phase: 05-03
    provides: DPR governor and disturbQuality
  - phase: 05-05
    provides: model store, boot with injectable loader
provides:
  - "loadOrder: nearest prop to the player spawn first, smaller class on ties, then index order"
  - "runQueue: 6 concurrent fetches, one retry, failure of one never stops the rest"
  - "pumpOnce + ModelPump: at most one decoded model uploaded (initTexture) and marked ready per frame"
  - "DEV readout ends with models R/T dpr D"
affects: [05-07, 05-08, 05-09]

actuals:
  tokens: 9500
  tasks: 2
  commits: 2
plan_head_before: 3e2677a
plan_head_after: 5ae9bb2

key-files:
  created:
    - apps/client/src/models/order.ts
    - apps/client/src/models/queue.ts
    - apps/client/src/models/pump.ts
    - apps/client/src/scene/ModelPump.tsx
    - apps/client/src/__tests__/modelOrder.test.ts
    - apps/client/src/__tests__/modelQueue.test.ts
    - apps/client/src/__tests__/modelPump.test.ts
  modified:
    - apps/client/src/game/modelBoot.ts
    - apps/client/src/scene/Scene.tsx
    - apps/client/src/ui/readoutText.ts
    - apps/client/src/ui/PhysicsReadout.tsx
    - apps/client/src/__tests__/modelBoot.test.ts
    - apps/client/src/__tests__/readoutText.test.ts

decisions:
  - "PLAYER_SPAWN is the origin; order.ts stays pure with the spawn passed in"
  - "Retry is a recursive attempt (no timers or backoff), keeping ESLint depth under the limit"
  - "Models missing from the index are appended after the ordered ones so they fail visibly through the normal path"
---

# Phase 5 Plan 06: Ordered model loading and per-frame upload pump Summary

Models now load nearest-to-spawn first (small class on ties) through a 6-wide queue with one retry, and a Canvas-mounted pump uploads and swaps in at most one model per frame, telling the DPR governor to ignore each upload; the DEV readout shows `models R/T dpr D`.

## Deviations from Plan

- [Rule 1 - Bug] The plan's order.ts reads `p.x`/`p.z`; CityProp stores position as `p.pos.x`/`p.pos.z`. Used `pos`.
- Retry implemented recursively rather than as a loop, to satisfy the max-depth lint limit. Behaviour unchanged.
- ModelPump's disturbQuality call is not unit-tested (needs an R3F canvas); it is covered by typecheck, the grep acceptance check and the end-of-phase phone pass.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED
Commits e112d72 and 5ae9bb2 exist; all created files present; `pnpm lint && pnpm typecheck && pnpm test` pass (client 590 tests).
