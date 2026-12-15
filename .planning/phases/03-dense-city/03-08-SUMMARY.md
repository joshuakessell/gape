---
phase: 03-dense-city
plan: 08
subsystem: rendering
tags: [culling, frustum, instancing, camera, depth-range, dev-readout]

requires:
  - phase: 03-dense-city
    provides: chunked city (CITY.chunks, 03-03), tinted archetypes (03-05), full archetype set (03-06), active-set physics and physicsStats (03-07)
provides:
  - propCulling.ts: per-chunk frustum mask refreshed from the camera each frame, visibleSlice, draw counts
  - Props.tsx compacts each archetype's instance buffer to live props in visible chunks and uploads only that range
  - Camera pull-back (3x along the iso direction) with near 1 / far 300 and the analytic viewDepthSpan check
  - Rim lip drawn last with the depth test off, so towers never hide the hole
  - Pure formatReadout and an extended DEV readout (live, awake, drawn, culled)
affects: [Phase 4, Phase 5]

estimate:
  tokens: 85000
  raw_tokens: 85000
  tasks: 3
  confidence: low
plan_head_before: 6d2c87e2800c2cc6732458a0e732496565850932
plan_head_after: 327b2581e2db038593820d5770e16b491745c1e1
actuals:
  tokens: 7000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A per-archetype write loop packs live visible props from index 0 and uploads only n * stride floats via addUpdateRange; per-mesh frustumCulled stays off"
    - "Chunk culling boxes are the union of member hull boxes plus slack, capped at the chunk rect padded by CHUNK_PAD; empty chunks have no box"
    - "Orthographic camera depth is kept in range by distance, not by narrowing near/far: the picture is identical at any distance"

key-files:
  created:
    - apps/client/src/scene/propCulling.ts
    - apps/client/src/ui/readoutText.ts
    - apps/client/src/__tests__/propCulling.test.ts
    - apps/client/src/__tests__/readoutText.test.ts
  modified:
    - apps/client/src/scene/Props.tsx
    - apps/client/src/scene/CameraRig.tsx
    - apps/client/src/scene/cameraConfig.ts
    - apps/client/src/scene/Hole.tsx
    - apps/client/src/ui/PhysicsReadout.tsx
    - apps/client/src/__tests__/cameraConfig.test.ts

key-decisions:
  - "Chunk culling boxes are tight (member hull union + 0.5 slack, capped by the rect padded by CHUNK_PAD 4) instead of the padded rectangle, because the padded rectangle measured 23 visible chunks at Pothole against the plan's bound of 16"
  - "Pull-back 3 with near 1 / far 300 (the plan's values); the narrow near/far idea from RESEARCH was not used"
  - "visibleSlice takes an optional output array so each archetype reuses one array and the frame loop allocates nothing"

requirements-completed: [PHY-03, CITY-01]

coverage:
  - id: D1
    description: "Only props in on-screen chunks are drawn; one draw call per archetype; upload limited to the written range"
    requirement: PHY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/propCulling.test.ts#updateVisibleChunks"
        status: pass
    human_judgment: false
  - id: D2
    description: "Culling never hides a prop with a hull corner on screen (250 camera placements across the five stages, portrait phone canvas; every chunk box contains its props' hull boxes)"
    requirement: PHY-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/propCulling.test.ts#culling soundness"
        status: pass
      - kind: unit
        ref: "apps/client/src/__tests__/propCulling.test.ts#chunk boxes"
        status: pass
    human_judgment: false
  - id: D3
    description: "The camera never clips the tallest prop or the pit at any stage or phone aspect (margin 1); the old distance clipped Abyss"
    requirement: CITY-01
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/cameraConfig.test.ts#camera depth range"
        status: pass
    human_judgment: false
  - id: D4
    description: "The rim lip draws on top of buildings and towers"
    requirement: CITY-01
    verification: []
    human_judgment: true
    rationale: "Depth-test-off and render order are set in code, but whether the hole reads next to towers on a phone is a visual judgment"
  - id: D5
    description: "DEV readout shows step mean/max, init, live and awake, drawn and culled on one line; production bundle contains none of it"
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/readoutText.test.ts"
        status: pass
      - kind: command
        ref: "pnpm build && cat apps/client/dist/assets/*.js | grep -c 'physics step' (0)"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a phone no prop pops in or out at the screen edges while driving at any stage, and the frame rate stays smooth with the full city"
    verification: []
    human_judgment: true
    rationale: "Pop-in and frame rate need a real phone; headless tests prove soundness of the mask, not the feel"

duration: 4 min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 08: Chunk culling, camera depth range, DEV readout Summary

**Props are drawn only from on-screen half-block chunks (one compacted instance buffer and one draw call per archetype, 175 of 902 drawn on the Title view), the camera sits three times further back so nothing clips, the rim lip draws over towers, and the DEV readout shows live, awake, drawn and culled counts.**

## Performance

- **Duration:** about 4 min of agent time
- **Started:** 2026-12-15T04:18Z
- **Completed:** 2026-12-15T04:23Z
- **Tasks:** 3
- **Files modified:** 10 (4 new)

## Accomplishments

- `updateVisibleChunks(camera)` builds a frustum from the camera each frame (no allocation) and sets a per-chunk mask; the mask version only moves when it changes, so buffers are rewritten on a pose change or a mask change, not every frame.
- `Props.tsx` writes only live props in visible chunks, packed from index 0 (gone props are left out, not shrunk), with each tinted prop's colour in the same order (03-05 colours follow compaction), sets `mesh.count` and uploads one update range per buffer. `frustumCulled={false}` stays.
- Camera: `CAMERA_PULLBACK` 3, `CAMERA_NEAR` 1, `CAMERA_FAR` 300; `viewDepthSpan` is the analytic nearest and farthest depth. At Abyss on a 2.2:1 phone with an 11-tall top: nearest about 47.5, farthest about 167, both inside with margin; at the old distance and near 0.1 the nearest is below 0.1 (clipped). A real `OrthographicCamera` on 390 x 858 matches the formula within 0.5.
- Hole lip: `renderOrder` 10 and `depthTest={false}`.
- `formatReadout(timing, bodies, draw)` produces `physics step 1.2 / 4.6 ms · init 789.0 ms · live 900 awake 12 · drawn 140 culled 760`; non-finite values print as 0. The production bundle has no "physics step" text.
- Headless Chromium sanity check on a 390 x 844 DEV page: renders with no errors, the readout reads `live 902 awake 0 · drawn 175 culled 727`, and the city fills the screen to the edges.

## Task Commits

1. **Task 1: Chunk frustum mask, compacted instance buffers, headless frustum tests** - `3ed2a5d` (feat)
2. **Task 2: Camera pull-back with depth range, lip drawn on top** - `6d1386c` (feat)
3. **Task 3: DEV readout with live, awake, drawn and culled counts** - `327b258` (feat)

**Plan metadata:** the docs(03-08) commit that follows this file.

## Files Created/Modified

- `apps/client/src/scene/propCulling.ts` - `CHUNK_PAD`, `cullState`, `updateVisibleChunks`, `visibleSlice`, `noteDrawn`, `drawStats`, `chunkBoxOf` (tests)
- `apps/client/src/scene/Props.tsx` - compaction write loop and ranged upload
- `apps/client/src/scene/CameraRig.tsx` - pulled-back offset, near/far constants, mask refresh after `followHole`
- `apps/client/src/scene/cameraConfig.ts` - `CAMERA_PULLBACK`, `CAMERA_NEAR`, `CAMERA_FAR`, `viewDepthSpan`
- `apps/client/src/scene/Hole.tsx` - lip render order and depth test off
- `apps/client/src/ui/readoutText.ts`, `PhysicsReadout.tsx` - pure formatter and readout wiring
- `apps/client/src/__tests__/propCulling.test.ts`, `cameraConfig.test.ts`, `readoutText.test.ts`

## Decisions Made

Autopilot run, no decision checkpoints were reached. See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Padded-rectangle chunk boxes failed the plan's own "at most 16 chunks at Pothole" bound**
- **Found during:** Task 1
- **Issue:** The plan specifies chunk boxes as the rectangle padded by 4 and as tall as the tallest prop plus 1, and also requires at most 16 of 64 chunks visible at Pothole. Measured with a real portrait camera, that box gives 23 (pad 2 gives 21, pad 0 gives 12): the two requirements cannot both hold. The padding is what costs chunks, and it is only needed to cover hulls that poke out of a chunk, not whole empty rectangle borders.
- **Fix:** each chunk's box is the union of its props' upright hull boxes (centre plus or minus the circumscribed radius, ground to top) plus 0.5 slack for one frame of camera movement, capped at the rectangle padded by `CHUNK_PAD` 4 and the tallest prop plus 1. The box still contains every member hull, so the soundness property is unchanged, and Pothole now shows at most 16 (the test asserts it). Empty chunks have no box. `CHUNK_PAD` is still exported and is the cap.
- **Files modified:** `apps/client/src/scene/propCulling.ts`, `apps/client/src/__tests__/propCulling.test.ts` (adds `chunkBoxOf` and a deterministic containment test, which fails with the pad lowered to 1 where the sampled soundness test alone did not)
- **Commit:** `3ed2a5d`

**2. [Process] TDD red/green not split into separate commits**
- Tasks 1 to 3 carry `tdd="true"`, but their tests import symbols that do not exist before the implementation, so a standalone RED commit cannot compile or pass the commit hooks. Each task is one `feat` commit with code and tests; the soundness and containment tests were mutation-checked (pad lowered to 1 fails them).

**Total deviations:** 2 (1 Rule 1, 1 process note). **Impact:** culling is tighter than planned with the same soundness guarantee; no scope change.

## Issues Encountered

None. Note for later: the orthographic depth buffer now spans 299 units instead of 199.9, so a 16-bit depth buffer resolves about 0.0046 per step at the ground (RESEARCH A3). Ground layers are separated by draw order within the ground mesh (03-01), so this was not a problem in the headless-GL check; worth a by-eye look on a phone.

## Manual-only (real phone)

- Drive at full speed at every stage, portrait and landscape, and watch the screen edges for props popping in or out (the mask is sound against the exact camera; a one-frame lag is covered by the 0.5 slack).
- Check the screen bottom at Abyss next to towers for clipping, and that the ground layers (lane marks, kerbs) do not flicker with the wider depth range.
- Confirm the rim lip is visible behind and next to towers.
- On the DEV build, note step mean and max, live, awake, drawn and culled during a full round with the full city, and that the frame rate stays smooth; confirm no hitch on Play Again.

## Known Stubs

None.

## Threat Flags

None. T-03-17 is mitigated by the soundness and containment tests, T-03-18 by the bundle gate (0 matches) and T-03-19 by the depth-range tests and the lip draw-on-top.

## Verification

`pnpm lint`, `pnpm typecheck`, `pnpm test` (shared 224, client 252 = 476), `pnpm test:coverage` and `pnpm build` all exit 0. Acceptance greps pass for all three tasks.

## Next Phase Readiness

This is the last plan of Phase 3; the orchestrator closes the phase. Open items for verification are the phone-only checks above.

## Self-Check: PASSED

Created files exist (propCulling.ts, readoutText.ts, propCulling.test.ts, readoutText.test.ts); commits 3ed2a5d, 6d1386c and 327b258 are ancestors of HEAD; all five CI commands pass.
