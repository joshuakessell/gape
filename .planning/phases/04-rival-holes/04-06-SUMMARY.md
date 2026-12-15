---
phase: 04-rival-holes
plan: 06
subsystem: ui
tags: [rivals, name-chips, dom-overlay, projection, three, vitest]

requires:
  - phase: 04-rival-holes
    provides: hole registry with rivals, rosterVersion and subscribeRoster (04-04); rival lifecycle (04-05)
provides:
  - Pure chip placement from a camera, a hole and the viewport: rim top by projection, anchor, clamp, visibility (scene/chipProjection.ts)
  - Once-per-frame chip driver with change-only DOM writes (scene/chipDriver.ts, scene/RivalLabelDriver.tsx)
  - Chip node, size, safe-inset and on-screen-flag registry (ui/chipRegistry.ts)
  - Rival name chip layer rendered only on roster changes (ui/RivalLabels.tsx) and its CSS
affects: [04-07, 04-08, 04-09]

estimate:
  tokens: 75000
  raw_tokens: 75000
  tasks: 2
  confidence: low
plan_head_before: f666d24e358abbe76b788c4cfdcb27ee59385eea
plan_head_after: 58f31dc46481e293167428c494a6d9532e7023cd
actuals:
  tokens: 5700
  tasks: 2
  commits: 2
commits: 2

tech-stack:
  added: []
  patterns:
    - "World-anchored DOM overlay: transforms written from useFrame after the camera, never React state"
    - "Driver keeps per-id last rounded position and shown flag keyed on node identity, so a fresh node is never assumed shown"
    - "Rim top found by projecting the centre and 8 rim points at 45 degree steps (exact for the +x,+z iso camera)"

key-files:
  created:
    - apps/client/src/scene/chipProjection.ts
    - apps/client/src/scene/chipDriver.ts
    - apps/client/src/scene/RivalLabelDriver.tsx
    - apps/client/src/ui/chipRegistry.ts
    - apps/client/src/ui/RivalLabels.tsx
    - apps/client/src/__tests__/chipProjection.test.ts
    - apps/client/src/__tests__/chipDriver.test.ts
  modified:
    - apps/client/src/scene/Scene.tsx
    - apps/client/src/ui/ScreenRoot.tsx
    - apps/client/src/styles.css
    - apps/client/src/__tests__/screenRoot.test.tsx

key-decisions:
  - "The layer's CSS padding is the plain safe-area inset; projectChip adds HUD_CLEARANCE (96px) to the top inset itself, so the 96px is not counted twice"
  - "The driver computes the chip placement for alive rivals only; a dead rival is hidden and keeps its node (100ms fade-out), no React render"
  - "Chip size is measured from the inner wrapper at registration and on window resize, never per frame"

patterns-established:
  - "Fake-node driver tests: a style object with a counting transform setter and a class list recorder cast to HTMLElement"

requirements-completed: [AI-01]

status: complete
duration: 15min
completed: 2026-12-15
---

# Phase 4 Plan 06: Rival Name Chips Summary

**Each rival carries a name chip (rim-colour swatch plus name) that rides 8px above its projected rim, driven by one frame callback after the camera that writes a transform only when the rounded position or visibility changed.**

## Performance

- **Duration:** about 15 min
- **Tasks:** 2 of 2
- **Files:** 7 created, 4 modified

## Accomplishments

- `projectChip(camera, hole, viewport)` finds the rim top by projection (no reliance on the sign of `viewReach`'s forward vector, RESEARCH Pitfall 11), anchors the chip at the centre x and rim top minus 8, clamps it inside the safe rectangle below the HUD, and hides it once the rim's box misses the screen.
- `driveChips` runs from `RivalLabelDriver`, mounted right after `CameraRig` in `Scene.tsx`, so the camera matrices are current. It records per-rival on-screen flags (`wasOnScreen`) for the 04-08 toast rule.
- `RivalLabels` renders one chip per rival in the registry, re-rendering only when `rosterVersion` changes; it is the third child of the playing and paused fragment in `ScreenView`, with the Hud first and the pause slot second unchanged.
- Chips start invisible (no shown class), fade over 100ms, never take input, and the layer is `aria-hidden`. Names are React text nodes; a grep gate confirms no raw HTML injection.

## Task Commits

1. **Task 1 (tracer): end-to-end chips** - `6ba7bbe` (feat)
2. **Task 2: driver bookkeeping tests** - `58f31dc` (test); no source change was needed, the task 1 driver already satisfied every behavior case

## Deviations from Plan

### Judgement calls

**1. [Interpretation] Layer top padding is the safe top only, not safe top plus 96px**
- **Found during:** Task 1 (styles and registry)
- **Issue:** The assumptions said the layer's top padding is the safe top plus 96px, while the projection test and `projectChip` behavior say the chip top must be at least `safeTop + HUD_CLEARANCE`. Both would count the 96px twice.
- **Fix:** CSS padding is `var(--safe-top) ...`; `projectChip` adds `HUD_CLEARANCE`. The observable rule (chip top no higher than safe top plus 96px) is unchanged.
- **Files modified:** apps/client/src/styles.css, apps/client/src/scene/chipProjection.ts
- **Commit:** 6ba7bbe

**2. [Rule 3 - Lint] Helper signatures reshaped for the 3-parameter gate**
- `toPixels` became `ground` plus `pixelX`/`pixelY`; `setPosition` takes the placement object. No behavior change.

Otherwise the plan was executed as written.

## Known Stubs

None.

## Threat Flags

None. T-04-15 (names rendered as text nodes from the fixed constant, colour as a custom property) and T-04-16 (at most 7 chips, scratch vectors, change-only writes, insets read on mount and resize) are mitigated and covered by `chipDriver.test.ts` and the grep gate.

## Backstop checks still open (end-of-phase phone pass)

- With 3 and 6 rivals on a 360px portrait phone, chips do not hide the player's hole and stay readable over every zone.
- Chips of rivals that are close together may stack (no declutter pass); confirm names stay readable.
- Not run in a browser here: the chip look, the safe-area padding read through `getComputedStyle`, and the 100ms fade were verified by type, lint and node tests only.

## Verification

`pnpm lint && pnpm typecheck && pnpm test && pnpm build`: all exit 0 (42 client test files, 362 tests).

## Self-Check: PASSED

- All created files exist; commits 6ba7bbe and 58f31dc are ancestors of HEAD.
