---
phase: 03-dense-city
reviewed: 2026-12-15T00:00:00Z
depth: standard
files_reviewed: 71
files_reviewed_list:
  - apps/client/src/__tests__/cameraConfig.test.ts
  - apps/client/src/__tests__/cityArchetypes.test.ts
  - apps/client/src/__tests__/cityBuildings.test.ts
  - apps/client/src/__tests__/cityContent.test.ts
  - apps/client/src/__tests__/groundGeometry.test.ts
  - apps/client/src/__tests__/holeShader.test.ts
  - apps/client/src/__tests__/manifest.test.ts
  - apps/client/src/__tests__/palette.test.ts
  - apps/client/src/__tests__/physicsActiveSet.test.ts
  - apps/client/src/__tests__/physicsBudget.test.ts
  - apps/client/src/__tests__/physicsCarry.test.ts
  - apps/client/src/__tests__/physicsGating.test.ts
  - apps/client/src/__tests__/physicsHole.test.ts
  - apps/client/src/__tests__/physicsKit.ts
  - apps/client/src/__tests__/physicsRest.test.ts
  - apps/client/src/__tests__/physicsShapes.test.ts
  - apps/client/src/__tests__/propCulling.test.ts
  - apps/client/src/__tests__/propGeometry.test.ts
  - apps/client/src/__tests__/propTint.test.ts
  - apps/client/src/__tests__/readoutText.test.ts
  - apps/client/src/__tests__/reset.test.ts
  - apps/client/src/__tests__/stageTuning.test.ts
  - apps/client/src/content/city.ts
  - apps/client/src/content/manifest.ts
  - apps/client/src/game/propsRuntime.ts
  - apps/client/src/holeState.ts
  - apps/client/src/physics/activeSet.ts
  - apps/client/src/physics/debug.ts
  - apps/client/src/physics/physicsStats.ts
  - apps/client/src/physics/pitControl.ts
  - apps/client/src/physics/propBodies.ts
  - apps/client/src/physics/propColliders.ts
  - apps/client/src/physics/propReset.ts
  - apps/client/src/physics/wobble.ts
  - apps/client/src/physics/world.ts
  - apps/client/src/physics/worldStatic.ts
  - apps/client/src/scene/CameraRig.tsx
  - apps/client/src/scene/Ground.tsx
  - apps/client/src/scene/Hole.tsx
  - apps/client/src/scene/Props.tsx
  - apps/client/src/scene/cameraConfig.ts
  - apps/client/src/scene/groundGeometry.ts
  - apps/client/src/scene/holeShader.ts
  - apps/client/src/scene/palette.ts
  - apps/client/src/scene/propCulling.ts
  - apps/client/src/scene/propGeometry.ts
  - apps/client/src/scene/propTint.ts
  - apps/client/src/ui/PhysicsReadout.tsx
  - apps/client/src/ui/readoutText.ts
  - packages/shared/src/__tests__/cityChunks.test.ts
  - packages/shared/src/__tests__/cityPlacement.test.ts
  - packages/shared/src/__tests__/cityZones.test.ts
  - packages/shared/src/__tests__/layout.test.ts
  - packages/shared/src/__tests__/physicsConfig.test.ts
  - packages/shared/src/__tests__/propShape.test.ts
  - packages/shared/src/__tests__/stages.test.ts
  - packages/shared/src/__tests__/swallowRules.test.ts
  - packages/shared/src/city/boxes.ts
  - packages/shared/src/city/chunks.ts
  - packages/shared/src/city/generate.ts
  - packages/shared/src/city/place.ts
  - packages/shared/src/city/slots.ts
  - packages/shared/src/city/types.ts
  - packages/shared/src/city/variants.ts
  - packages/shared/src/city/zones.ts
  - packages/shared/src/index.ts
  - packages/shared/src/layout.ts
  - packages/shared/src/manifest.ts
  - packages/shared/src/physicsConfig.ts
  - packages/shared/src/stages.ts
  - packages/shared/src/swallowRules.ts
findings:
  critical: 0
  warning: 2
  info: 4
  total: 6
  necessity: 1
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-15
**Depth:** standard
**Files Reviewed:** 71
**Status:** issues_found

## Summary

All 71 files were in scope. I read every non-test source in `packages/shared/src/city`, `apps/client/src/physics`, `scene` and `content` in full. I also read the tests that make soundness claims: culling, active set, budget, reset, placement, chunks, camera config, shapes and tuning. `pnpm lint` and `pnpm typecheck` run clean (the typecheck result was served from the Turbo cache).

I traced each focus area against the code and found no BLOCKER. The areas that hold up:

- **Generator determinism.** One `mulberry32` stream feeds zones, then rules in table order, then zones in id order. Every scatter candidate consumes a fixed two draws whether or not it is kept (`drawCandidate`, place.ts:65). The variant stream (seed+1) runs after the chunk sort and cannot move a prop. Square boxes avoid `Math.hypot` on purpose (boxes.ts, manifest.ts:71), so the footprint and overlap decisions for axis-yaw props are plain IEEE arithmetic.
- **Overlap and containment.** A zone margin of 0.1 on each side plus the in-zone `CITY_GAP` of 0.2 gives a 0.2 gap across zone borders. `footprintBox` swaps half sizes on odd quarter turns, and car and bus long sides follow the road axis. I checked the arithmetic against the content (road half-width 3, bus lane offset 1.75 with half depth 0.95, car lane offset 2.0 with half depth 0.75).
- **Active-set skip.** It is sound. The ring is in `GROUP_RIM` and does not meet rest props (`REST_GROUPS` filter is ground and prop only). The phase decision is re-evaluated against the current hole position every frame, so a prop skipped at distance greater than radius plus 0.5 is evaluated the next frame it is inside. Every way a body leaves "asleep at its seed" sets `touched` or `awake`: `setPhase`, `scoreFallen`, `retireLost`, `kick`, `needsWrite` and `isolate`.
- **Dirty-only reset.** It is sound, and `resetProps` runs before `resetPhysics` so `restoreBody` reads reseeded poses. A neighbour woken during `settleSleep`'s step is caught by the next `syncPoses`.
- **Lowest point over parts.** The rotation-row formulas for box, cylinder and cone are correct (apex at local +Y, base ring included).
- **Camera depth range.** `viewDepthSpan` is correct: a point of height h at fixed screen position moves toward the camera by h/sinE, and the test projects a real orthographic camera to confirm it. At Abyss with the 2.2 aspect, nearest is about 47 and farthest about 167, inside the 1 to 300 range.
- **Frame-rate dependence.** Physics uses a fixed 1/60 step with an accumulator and a 3-substep cap. The wobble clock, pit clock and camera follow are all time-based, and the hole speed per frame cannot exceed `RING_TELEPORT`.
- **Security.** No injection, eval or secret surface. The debug hooks in `physics/debug.ts` are not imported by production code.

The findings below are robustness gaps in culling and a few latent or maintainability issues.

## Warnings

### WR-01: Culling uses each prop's home chunk, so props that have moved can be hidden while on screen

**Status: fixed** (commit `fix(03): WR-01`). `visibleSlice` now also draws props in the pit and props displaced from their seeded pose (`isDisplaced` in `propsRuntime.ts`: centre moved over 0.02 or rotation changed), whatever their home chunk's mask says. Tests in `propCulling.test.ts` (pit, moved, tipped, jitter under tolerance, reset) fail without the fix.

**File:** `apps/client/src/scene/propCulling.ts:82-88` (box construction at 26-42)
**Issue:** `visibleSlice` keeps a prop when `cullState.mask[p.chunk] === 1`. `p.chunk` is the chunk of the seeded position, and `chunkBox` is built from seeded poses only. The pose the prop is drawn at (`poses[...]`) comes from the physics engine and can leave that box. That happens in three cases:
- A pit prop that stays committed is carried at full speed by a moving hole (`controlPit` with `carryWeight`). The 4 s `PIT_TIMEOUT` backstop exists for exactly this case.
- Pit props use `PIT_GROUPS` and rest props use `REST_GROUPS`. Each filter includes the other's membership bit (`PROP`), so a tumbling tower or bus shoves neighbours.
- A tipped prop that rolls away from its seed.

The hole is the camera focus, but a prop riding it is drawn only while its home chunk box intersects the frustum. At Pothole the screen is about 18 units across and the hole moves 12 u/s, so the home chunk can be fully off screen after about a second or two, at which point the prop vanishes. At Abyss speed (28 u/s) it happens sooner. The culling soundness test (`propCulling.test.ts:98-108`) only checks seeded poses, so it cannot see this.
**Fix:** Exempt moving props from the chunk mask. For example, in `visibleSlice` also keep a prop when `propPhases.get(p.uid) === 'pit'` or when its body is awake. Expose an `isMoving(uid)` from `pb.awake` and `touched`, or keep a small per-frame set of awake uids that `syncPoses` fills.
```ts
if (propPhases.get(p.uid) === 'gone') continue;
if (cullState.mask[p.chunk] === 1 || isMoving(p.uid)) out.push(p);
```
Add a test that parks a pit or awake prop in a hidden chunk and expects it to be drawn.

### WR-02: Chunk box containment depends on a hand-kept constant, and the camera slack is clipped away for the biggest props

**Status: fixed** (commit `fix(03): WR-02`). `CHUNK_PAD` is the largest circumscribed radius in the manifest, the hulls are capped first and `CAMERA_SLACK` (now exported) is added after. The pad test is strict equality. A slack-containment test was added; this city has no tower at a chunk edge, so it passed before the fix too and guards the structure rather than reproducing the clip.

**File:** `apps/client/src/scene/propCulling.ts:11,14,37-41`
**Issue:** `CHUNK_PAD = 4` is hardcoded against the largest circumscribed radius (3.54, the tower). `chunkBox` expands the hull union by `CAMERA_SLACK` (0.5) and then intersects with the `cap` (chunk rectangle padded by `CHUNK_PAD`). Two consequences:
1. Adding an archetype with a circumscribed radius above 4 makes `intersect(cap)` silently cut the prop's hull out of its chunk box. The prop is then culled while on screen. Only `propCulling.test.ts:58-61` guards this, not the code.
2. For a tower near its chunk edge the hull reaches 3.54, and with the slack that is 4.04. The cap then removes the slack, so the stated "one frame of camera movement" margin is not guaranteed for exactly the props that need it most.

**Fix:** Derive the pad from the manifest and apply the cap before the slack, so the slack is always on top of the hull:
```ts
const WIDEST = Math.max(...MANIFEST.props.map(circumscribedRadius));
export const CHUNK_PAD = WIDEST; // hull can never poke past it
...
return hulls.intersect(cap).expandByScalar(CAMERA_SLACK);
```
The cap's xz clamp then only trims nothing and acts as an assertion, and the existing "contain every hull" test stays meaningful.

## Info

### IN-01: The active-set comment overstates what the skip covers; `syncPoses`, `scoreFallen` and `controlPits` still walk every body

**Status: fixed** (comment reworded in `activeSet.ts`). No code change.

**File:** `apps/client/src/physics/activeSet.ts:1-4`, `apps/client/src/physics/propBodies.ts:245-263`
**Issue:** The header says skipped props are never read ("the loops skip it and never read its body", "work follows the hole, not the city"). That holds for `updatePhases` and `retireAll`. `syncPoses` still calls `body.isEnabled()` and `body.isSleeping()` (two WASM calls) for every body every frame through `needsWrite`. `scoreFallen` and `controlPits` also do a Map lookup per body per frame. The budget test passes with this, and performance is out of v1 scope, so this is a documentation and expectations gap rather than a defect.
**Fix:** Reword the comment to name the loops the skip actually covers. If a later phase needs the city-independent cost, keep a compact awake list in `needsWrite` and iterate only that.

### IN-02: `Zone.axis` for square zones is decided by an exact float comparison

**Status: not fixed.** Latent only with non-dyadic params; the game's params are exact. Left for a later phase.

**File:** `packages/shared/src/city/zones.ts:65`
**Issue:** `const alongZ = rect.z1 - rect.z0 > rect.x1 - rect.x0` has no tolerance, but the type doc promises "'x' for squares". With the game params every coordinate is an exact binary value, so squares are exact. With non-dyadic params (for example a road of 0.1) a square lot can differ by one ulp between its x and z extents and get axis `'z'`. That silently rotates the `yaw: 'axis'` fill props (lot buildings) by a quarter turn, and still deterministically. It is latent only.
**Fix:** Compare with an epsilon, `rect.z1 - rect.z0 > rect.x1 - rect.x0 + 1e-9`, or document that params must be exactly representable.

### IN-03: `assertCityParams` accepts seeds that alias to the same city

**Status: fixed** (commit `fix(03): IN-03`). The seed must be an integer from 0 to 4294967294; test cases added in `cityZones.test.ts`.

**File:** `packages/shared/src/city/zones.ts:32`, `packages/shared/src/layout.ts:16`
**Issue:** The seed check is only `Number.isFinite`. `mulberry32` truncates with `seed >>> 0`, so 1.2 and 1.7 give the same city, -1 equals 4294967295, and a seed of 2^32-1 makes the variant stream (`seed + 1`) wrap to the stream of seed 0. For client and future server agreement on "the same seed gives the same city", a mismatch in how a seed is represented would not be caught.
**Fix:** Require `Number.isInteger(seed) && seed >= 0 && seed + 1 <= 0xffffffff` in `assertCityParams`.

### IN-04: Necessity - `CAMERA_SLACK` guards a one-frame camera lag that the frame order does not produce

**Status: not fixed (necessity finding, out of scope for the fix run).** The slack is kept; its comment now names the `CameraRig`-before-`Props` ordering it insures against.

**File:** `apps/client/src/scene/propCulling.ts:13-14`
**Category:** necessity
**Issue:** The slack is documented as covering "one frame of camera movement (about 0.5 units at Abyss speed)". In practice the mask is computed from the very camera matrix that renders the frame. `CameraRig` applies zoom, follow and `lookAt`, then calls `updateVisibleChunks(camera)` in one `useFrame` (CameraRig.tsx:272-277). `Props` reads the mask in its own `useFrame` later in the same frame, because `CameraRig` is mounted and subscribed before `Props` at the same priority (Scene.tsx:364-366). So the lag the slack covers cannot occur. The evidence rests on R3F's same-priority subscription order, which is not asserted anywhere, so this is a judgment call and not provable from the repo. The slack is harmless, but if its only job is the lag it is dead margin; if the real job is the implicit ordering, that dependency should be written down.
**Fix:** Either note in `Scene.tsx` or `propCulling.ts` that `CameraRig` must run before `Props`, and keep the slack as insurance against reordering, or give the culling update an explicit priority (for example `useFrame(..., -0.5)`) so the order is enforced.

---

_Reviewed: 2026-12-15_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
