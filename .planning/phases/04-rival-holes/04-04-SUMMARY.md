---
phase: 04-rival-holes
plan: 04
subsystem: rendering
tags: [rivals, hole-registry, glsl, shader, palette, r3f]

requires:
  - phase: 04-rival-holes
    provides: HoleCore and MAX_HOLES (04-01)
provides:
  - Hole registry with the player as hole '0' and rivals as plain records (game/holes.ts)
  - Radius-sorted per-frame draw list (scene/holeList.ts)
  - 8-slot ground cut-out shader loop and uniform writer
  - One lip per hole in its rim colour (Holes component)
  - Rival names and rim colours with palette tests
affects: [04-05, 04-06, 04-07]

estimate:
  tokens: 80000
  raw_tokens: 80000
  tasks: 2
  confidence: low
plan_head_before: c127342ca2c5f4f8cc5c52288696ceb94d44d475
plan_head_after: 65927e47c36d8876d4d118f5eaebc05e080a94ba
actuals:
  tokens: 8240
  tasks: 2
  commits: 2
commits: 2

tech-stack:
  added: []
  patterns:
    - "Registry mutated in place; allHoles() reused until the roster version changes"
    - "Draw list of reused HoleDraw objects insertion-sorted by radius, Colors cached by hex, nothing allocated per frame"
    - "Shader loop with a constant MAX_HOLES bound and a break at the uniform count"

key-files:
  created:
    - apps/client/src/game/holes.ts
    - apps/client/src/content/rivals.ts
    - apps/client/src/scene/holeList.ts
    - apps/client/src/__tests__/holeList.test.ts
  modified:
    - apps/client/src/holeState.ts
    - apps/client/src/scene/holeShader.ts
    - apps/client/src/scene/Ground.tsx
    - apps/client/src/scene/Hole.tsx
    - apps/client/src/scene/Scene.tsx
    - apps/client/src/scene/palette.ts
    - apps/client/src/__tests__/holeShader.test.ts
    - apps/client/src/__tests__/palette.test.ts
    - apps/client/src/__tests__/format.test.ts

key-decisions:
  - "PLAYER_ID is the string '0' and rival ids are String(index + 1), because HoleCore.id is a string (04-01, 04-03)"
  - "allHoles() returns RegistryHole (HoleCore with an optional colour) so the draw list reads the rim colour straight off the entry, with no per-frame lookup"
  - "Cut-out wins comes from paint order: the shader paints holes smallest first, so a larger hole's interior overwrites a smaller hole's rim"

requirements-completed: [AI-01, AI-03]
status: complete
duration: 20min
completed: 2026-12-15
---

# Phase 4 Plan 04: Rivals On Screen Summary

**The player is hole '0' of a registry that also holds rivals, and every alive hole is cut out of the ground in one draw call by an 8-slot shader loop over a radius-sorted list, with a lip per hole in its own rim colour (bigger over smaller) and the seven UI-SPEC names and rim colours locked by palette tests.**

## Accomplishments
- `holeState` gains `id` ('0', `PLAYER_ID`) and `alive`; `resetHole` restores `alive`. It satisfies `HoleCore`.
- `game/holes.ts`: `Rival`, `rivals`, `makeRival(index, pos)` (id index + 1, name and colour by index), `setRivals`, `clearRivals`, `allHoles` (player first, reused array), `rivalById`, `rosterVersion`, `subscribeRoster`, `bumpRoster`.
- `scene/holeList.ts`: `fillHoleList` writes alive holes into reused `HoleDraw` objects, ascending by radius then id, capped at `MAX_HOLES`; the player carries `stageFx.pulse` and the cream rim, rivals pulse 0 and their own rim.
- `holeShader.ts`: `uHoles` (vec4 x, z, radius, pulse) and `uHoleRims` arrays sized by `MAX_HOLES`, int `uHoleCount`, per-hole `paintHole`, constant-bound loop with a break at the count; single-hole uniforms removed. `writeHoleUniforms` clamps the count to `MAX_HOLES` (T-04-10).
- `Ground` fills the list and writes uniforms each frame; `Hole.tsx` is now `Holes`: `MAX_HOLES` torus slots sharing one geometry, hidden above the count, `renderOrder = LIP_ORDER + slot` so bigger lips draw last, colour written only on change.
- `RIVAL_NAMES` and `RIVAL_RIM_COLORS` constants; palette tests for the six UI-SPEC rules (CIE76 helper in the test) and name-format tests.

## Task Commits
1. Task 1 (tracer): registry, draw list and 8-slot shader loop - `e652ddd`
2. Task 2: lip per hole, palette and names tests - `65927e4`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Type fit] PLAYER_ID is '0', not 0**
- **Found during:** Task 1
- **Issue:** the plan says "id 0", but `HoleCore.id` is a string (04-01), as 04-03 noted.
- **Fix:** `PLAYER_ID = '0'`, rival ids `'1'` to `'7'`. Later plans must use string ids.
- **Commit:** e652ddd

**2. [Rule 3 - Lint] Holes component length**
- **Found during:** Task 2
- **Issue:** the first `Holes` was 34 lines against the 20-line function limit.
- **Fix:** extracted `lipSlot` and `updateLips` helpers.
- **Commit:** 65927e4

None otherwise.

## Verification
`pnpm lint && pnpm typecheck && pnpm test && pnpm build` all exit 0 (shared 279 tests, client 332 tests). The two backstop truths (phone rim legibility and the shader compiling on a real GPU) are manual-only and not run here.

## Known Stubs
None. The registry is empty of rivals until 04-05 spawns them at round start.

## Threat Flags
None: T-04-10 mitigated (list and written count clamped to `MAX_HOLES`, constant shader loop bound, test with nine holes giving 8); T-04-11 accepted (constant names).

## Self-Check: PASSED
- Files found: holes.ts, rivals.ts, holeList.ts, holeList.test.ts
- Commits found: e652ddd, 65927e4
