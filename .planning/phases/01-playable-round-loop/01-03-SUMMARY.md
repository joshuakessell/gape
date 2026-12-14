---
phase: 01-playable-round-loop
plan: 03
subsystem: round-rules
tags: [benchmarks, timer, map-size]
requires:
  - phase: 01-02
    provides: gated stepGame, holeState.growth
provides:
  - "Benchmark curve, carry-over extension, endRound and benchmarkProgress in @gape/shared"
  - "HUD fields benchmark, prevBenchmark, extensionSeq, extensionSeconds"
  - "Cleared-map ending (City cleared!)"
  - "72x72 map with 260 props worth 1050 points, no respawns"
affects: [01-05, 01-06, 01-07]
actuals:
  tasks: 2
  commits: 1
key-files:
  created:
    - apps/client/src/__tests__/benchmark.test.ts
    - apps/client/src/__tests__/manifest.test.ts
  modified:
    - packages/shared/src/round.ts
    - packages/shared/src/__tests__/round.test.ts
    - apps/client/src/game/gameLoop.ts
    - apps/client/src/game/session.ts
    - apps/client/src/game/store.ts
    - apps/client/src/game/propsRuntime.ts
    - apps/client/src/ui/ScreenRoot.tsx
    - apps/client/src/content/manifest.ts
    - apps/client/src/holeState.ts
key-decisions:
  - "Benchmarks are total-score targets (assumption A1, not yet confirmed by Joshua)."
  - "A prop still sinking when the clock hits zero does not score."
requirements-completed: [RND-02, RND-03, RND-04, RND-05]
coverage:
  - id: D1
    description: "Benchmark curve, extension, chain guard, progress, endRound"
    requirement: RND-05
    verification:
      - kind: unit
        ref: "packages/shared/src/__tests__/round.test.ts"
        status: pass
  - id: D2
    description: "Extension in the loop, double crossing, buzzer frame"
    requirement: RND-03
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/benchmark.test.ts"
        status: pass
  - id: D3
    description: "Cleared ending and supply invariants"
    requirement: RND-04
    verification:
      - kind: integration
        ref: "apps/client/src/__tests__/benchmark.test.ts, manifest.test.ts"
        status: pass
  - id: D4
    description: "Frame rate and pace on a mid-range phone"
    verification:
      - kind: manual_procedural
        ref: "Play three rounds on a phone with Stats visible"
        status: unknown
---

# Plan 01-03 Summary: benchmarks and the bigger map

Reaching each points goal (30, 39, 51, ...) adds 20 s on top of the time left, the HUD shows `{score} / {benchmark}` and a `+20s` (or summed `+40s`) marker, and a goal reached on the last frame keeps the round alive. Eating every prop ends the round as "City cleared!". The map is now 72x72 with 260 props.

## Verification

- Shared: 80 tests pass, coverage gate holds; new cases were seen failing first
- Client: 12 tests pass (benchmark and manifest tests seen failing first)
- `pnpm lint`, `typecheck`, `test:coverage`, `build`: exit 0

## Deviations

- The benchmark and cleared checks sit in a small `applyBenchmarks` helper in gameLoop.ts to stay within the function length gate. Same order as the plan: applyScore, then the cleared check, then tick.
