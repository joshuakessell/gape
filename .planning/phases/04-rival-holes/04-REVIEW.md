---
phase: 04-rival-holes
reviewed: 2026-12-15T00:00:00Z
depth: standard
files_reviewed: 77
files_reviewed_list:
  - apps/client/src/__tests__/balanceBot.ts
  - apps/client/src/__tests__/chipDriver.test.ts
  - apps/client/src/__tests__/chipProjection.test.ts
  - apps/client/src/__tests__/format.test.ts
  - apps/client/src/__tests__/holeList.test.ts
  - apps/client/src/__tests__/holeShader.test.ts
  - apps/client/src/__tests__/holeSwallow.test.ts
  - apps/client/src/__tests__/hudEvent.test.tsx
  - apps/client/src/__tests__/palette.test.ts
  - apps/client/src/__tests__/physicsActiveSet.test.ts
  - apps/client/src/__tests__/physicsBudget.test.ts
  - apps/client/src/__tests__/physicsHole.test.ts
  - apps/client/src/__tests__/physicsKit.ts
  - apps/client/src/__tests__/readoutText.test.ts
  - apps/client/src/__tests__/reset.test.ts
  - apps/client/src/__tests__/rivalBalance.test.ts
  - apps/client/src/__tests__/rivalBudget.test.ts
  - apps/client/src/__tests__/rivalCompete.test.ts
  - apps/client/src/__tests__/rivalRoam.test.ts
  - apps/client/src/__tests__/rivalSense.test.ts
  - apps/client/src/__tests__/rivalTuning.test.ts
  - apps/client/src/__tests__/screenRoot.test.tsx
  - apps/client/src/__tests__/vitestSetup.ts
  - apps/client/src/content/rivals.ts
  - apps/client/src/game/aiTiming.ts
  - apps/client/src/game/gameLoop.ts
  - apps/client/src/game/haptics.ts
  - apps/client/src/game/holeEvents.ts
  - apps/client/src/game/holeSwallow.ts
  - apps/client/src/game/holes.ts
  - apps/client/src/game/propsRuntime.ts
  - apps/client/src/game/rivalSense.ts
  - apps/client/src/game/rivalSystem.ts
  - apps/client/src/game/rivalTuning.ts
  - apps/client/src/game/session.ts
  - apps/client/src/game/store.ts
  - apps/client/src/holeState.ts
  - apps/client/src/main.tsx
  - apps/client/src/physics/activeSet.ts
  - apps/client/src/physics/capture.ts
  - apps/client/src/physics/pitControl.ts
  - apps/client/src/physics/propBodies.ts
  - apps/client/src/physics/rings.ts
  - apps/client/src/physics/world.ts
  - apps/client/src/scene/Ground.tsx
  - apps/client/src/scene/Hole.tsx
  - apps/client/src/scene/RivalLabelDriver.tsx
  - apps/client/src/scene/Scene.tsx
  - apps/client/src/scene/chipDriver.ts
  - apps/client/src/scene/chipProjection.ts
  - apps/client/src/scene/holeList.ts
  - apps/client/src/scene/holeShader.ts
  - apps/client/src/scene/palette.ts
  - apps/client/src/styles.css
  - apps/client/src/ui/Hud.tsx
  - apps/client/src/ui/PhysicsReadout.tsx
  - apps/client/src/ui/Results.tsx
  - apps/client/src/ui/RivalLabels.tsx
  - apps/client/src/ui/ScreenRoot.tsx
  - apps/client/src/ui/chipRegistry.ts
  - apps/client/src/ui/format.ts
  - apps/client/src/ui/readoutText.ts
  - apps/client/vite.config.ts
  - packages/shared/src/__tests__/cityChunks.test.ts
  - packages/shared/src/__tests__/holes.test.ts
  - packages/shared/src/__tests__/rivalAi.test.ts
  - packages/shared/src/__tests__/rivalSpawn.test.ts
  - packages/shared/src/__tests__/rivals.test.ts
  - packages/shared/src/__tests__/round.test.ts
  - packages/shared/src/city/chunks.ts
  - packages/shared/src/holes.ts
  - packages/shared/src/index.ts
  - packages/shared/src/rivalAi.ts
  - packages/shared/src/rivalGoals.ts
  - packages/shared/src/rivalSpawn.ts
  - packages/shared/src/rivals.ts
  - packages/shared/src/round.ts
findings:
  critical: 0
  warning: 3
  info: 5
  total: 8
  necessity: 1
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-15
**Depth:** standard
**Files Reviewed:** 77
**Status:** issues_found

## Summary

The multi-hole work holds up. I read every non-test source file in full and the key tests, then traced these flows:

- ring pool create, enable, disable and reuse
- pit prop ownership: capture ties, transfer on swallow, credit via `creditOwner`
- active set over all views
- hole-vs-hole resolution and application order
- player-swallowed round end and the grace window
- `resetGame` / Play Again / `toTitle` leaving no rival state
- shader uniform bounds
- chip projection and DOM writes
- HUD snapshot stability
- DEV URL gating

Checks run: `pnpm typecheck` clean, `pnpm lint` clean, client suite 417/417, shared suite 280/280 at 99.8% statements and 100% lines.

No security issue and no data-loss bug turned up.

- **URL overrides:** production ignores them. `import.meta.env.DEV` is a build-time constant passed into `readUrlOverrides`, and every value is clamped by `sanitizeRivalConfig`.
- **Rendered text:** rival names and colours come from static tables and reach the DOM as React text nodes or CSS custom properties.
- **Shader arrays:** `writeHoleUniforms` clamps the count to `MAX_HOLES`, and the GLSL loop has a constant bound with a `break`.
- **Rival count:** it is capped at `MAX_RIVALS`, so ids 1..7 fit `Int8Array` owners, the chip registry, the ring slots and the lip meshes.

Three real defects remain, all narrow. One is a React ref-churn side effect that randomly drops rival-vs-rival toasts. One is a grace-window bookkeeping leak in the chain gain. One is a vacuous test assertion. The five Info items are cleanups.

## Warnings

### WR-01: Inline ref callback on `RivalChip` re-registers every chip on every HUD change, clearing the on-screen flag and forcing a layout read

**Fix status:** fixed (2d5a5d5): chips are memoised with a stable ref, and `registerChip` is a no-op for the node already held. Test in `rivalLabels.test.tsx` fails without the fix. IN-02's reset call now clears flags per round.

**File:** `apps/client/src/ui/RivalLabels.tsx:10-12`, `apps/client/src/ui/chipRegistry.ts:31-37`, `apps/client/src/game/holeEvents.ts:49-55`
**Issue:**
- `ScreenView` re-renders on every HUD snapshot change: each second via `secondsLeft`, plus score, benchmark and cue changes. `RivalLabels` and `RivalChip` are not memoised, so they re-render with it.
- The ref is an inline arrow, so its identity changes each render. React 19 therefore calls the old ref with `null` and then the new ref with the node.
- `registerChip` does `seen[index] = false` on both calls and also calls `measure()`, which reads `offsetWidth` and `offsetHeight`.
- The chip driver only restores the flag in the next frame's `driveChips`. `stepGame` (priority -1) runs before it. So on the frame right after any React commit, `wasOnScreen(victim)` is false, and `rivalEvent` silently drops the rival-vs-rival toast.
- This happens on any frame that follows a HUD change, which is a few times a second while eating props. The swallow still applies, but the announcement and the `'hole'` cue are lost at random. The tests miss it because they call `noteOnScreen` by hand and never re-render.
- Side effect: one forced synchronous layout read per chip per commit.

**Fix:** Make the ref stable so it only fires on mount and unmount, either with a per-id cached callback or by memoising the chip.
```tsx
const RivalChip = memo(function RivalChip({ rival }: { rival: Rival }) {
  const ref = useCallback((el: HTMLDivElement | null) => registerChip(rival.id, el), [rival.id]);
  return <div className="rival-chip" ref={ref}>...</div>;
});
```
Also stop `registerChip` from clearing `seen` on a re-register of the same node. Clear it only when `el` is null or the node changed.

### WR-02: A player-swallow dropped during the opening grace still feeds the chain gain computed by `resolveHoleSwallows`

**Fix status:** fixed (add03c5): `resolveHoleSwallows(holes, protectedIds)` never treats a protected hole as a victim; `applyHoleSwallows` passes the player during grace. Shared unit tests added.

**File:** `apps/client/src/game/holeSwallow.ts:43`, `packages/shared/src/holes.ts:56-70`
**Issue:**
- `applyHoleSwallows` resolves over every alive hole and only afterwards filters out events whose victim is the player while `elapsed < OPENING_GRACE`.
- Inside `resolveHoleSwallows` the dropped swallow has already happened. The player is marked `gone`, and the would-be killer's tracked score includes `swallowGain(player.score)`.
- If that killer is itself inside a larger rival, the surviving `killer -> bigger` event carries a gain that includes points from a swallow that never occurred. Example: rival R1 contains the player and rival R2 contains R1 during grace. R2 is paid for the player's score, and R1 never was.
- The same filter-after-resolve pattern means a swallowed killer can be reported as the player's eater when it was itself eaten that frame. `endBySwallow` then names a hole that is already dead.
- Reaching this needs a rival-over-rival overlap on top of the player, which is unlikely before the grace ends.
- It is still wrong, and it is the sort of mismatch a multiplayer reuse of the shared rules would inherit.

**Fix:** Let the shared resolver know which holes are protected, so the exclusion happens before chain scoring.
```ts
export function resolveHoleSwallows(holes: readonly HoleCore[], protectedIds: ReadonlySet<string> = EMPTY): HoleSwallow[] {
  // treat a protected hole as never a victim: skip it in sorted.forEach before computing killer/gain
}
// holeSwallow.ts
const protectedIds = elapsed < OPENING_GRACE ? GRACE_PROTECTED : EMPTY; // new Set([PLAYER_ID])
const events = resolveHoleSwallows(allHoles(), protectedIds);
```
Add a test: two rivals plus the player stacked during grace, asserting the larger rival's gain excludes the player's score.

### WR-03: `expect(ringSlot(...)).toBeDefined()` can never fail

**Fix status:** fixed (45c4450): asserts the killer's ring `body.isEnabled()` is true and the player's is false.

**File:** `apps/client/src/__tests__/holeSwallow.test.ts:53`
**Issue:**
- `ringSlot` returns `HoleBody | null` and uses `?? null`, never `undefined`. `toBeDefined()` therefore passes for `null`.
- The test claims the swallower's ring survives (right after `expect(enabledRingCount()).toBe(1)`). It asserts nothing about the ring's existence or enabled state.
- A regression that disabled the killer's ring or dropped its slot would still pass the `enabledRingCount() === 1` line only if the player's ring was off, so the check hides which ring remained.

**Fix:**
```ts
expect(ringSlot(Number(rival.id))!.body.isEnabled()).toBe(true);
expect(ringSlot(0)!.body.isEnabled()).toBe(false);
```

## Info

### IN-01: Game-layer modules import view-layer modules, so a game rule depends on render state

**Fix status:** not fixed: architectural move (visibility interface, palette relocation), deferred.

**File:** `apps/client/src/game/holeEvents.ts:6`, `apps/client/src/game/holes.ts:7`
**Issue:**
- `holeEvents.rivalEvent` decides whether a swallow is announced from `wasOnScreen`, a flag written by the chip driver from the camera projection. Whether a game event exists therefore depends on what the camera drew the previous frame.
- `holes.ts` imports `RIVAL_RIM_COLORS` from `scene/palette`.
- This makes the event stream non-reproducible in headless or replay runs. It is also the coupling behind WR-01.
- It is acceptable for a client-only toast filter, but the dependency points the wrong way for the stated goal of keeping rules in `packages/shared`.

**Fix:** Have the chip driver publish visibility through a small interface in `game/`, for example `game/visibility.ts` with `noteOnScreen` and `wasOnScreen`. `ui/chipRegistry` and `holeEvents` would both depend on it. Move the rim colours to `content/rivals.ts` next to `RIVAL_NAMES`, since `scene/palette.ts` is only a hex table.

### IN-02: `resetChipState` and `resetAiTiming` are exported only for tests

**Fix status:** fixed (5106d3e): `resetHoleEvents` calls `resetChipState`; `resetAiTiming` documented as a test hook.

**File:** `apps/client/src/ui/chipRegistry.ts:80-83`, `apps/client/src/game/aiTiming.ts:28-34`
**Issue:**
- Neither has a production caller; grep finds only tests. `resetChipState`'s doc says "a new round", but no round start calls it.
- This is harmless today. The flags are re-cleared by chip unmount, because `RivalLabels` is not rendered on Results or Title.
- The doc is misleading and the exports are dead in production.

**Fix:** Either call `resetChipState()` from `resetGame` (the intended use) or reword the doc to "test helper". Likewise mark `resetAiTiming` as a test hook, or call it from `startRivals`.

### IN-03: `rivalSense` header claims a shoved prop is found "where it lies", but the scan is by home chunk

**Fix status:** fixed (5106d3e): header comment reworded to the home-chunk behaviour.

**File:** `apps/client/src/game/rivalSense.ts:1-3, 50-52`
**Issue:**
- The scan walks the chunks under the sense circle by uid range, which is each prop's seeded home chunk, and then reads the live pose.
- A prop that was shoved from outside the circle's chunks into the circle is not seen, because its home chunk is not scanned. Only props whose home chunk overlaps the circle are filtered by live distance.
- The comment overstates the behaviour. The impact is small, since a sense circle is at least 14.5 units and a chunk is 14.75.

**Fix:** Reword to "a prop is found by its home chunk and judged at its live position", or accept the rare miss and document it.

### IN-04: `?rivals=` or `?speed=` with an empty value is treated as 0, not ignored

**Fix status:** fixed (d0275eb): an empty `?rivals=` or `?speed=` is ignored.

**File:** `apps/client/src/game/rivalTuning.ts:27`
**Issue:**
- `Number('')` is `0`. `?rivals=` therefore silently sets zero rivals, and `?speed=` clamps to the 0.1 floor.
- The doc for `applyRivalOverrides` says bad values are "clamped or ignored", and the `aggr=abc` case is ignored correctly.
- It is DEV-only, so the severity is minimal.

**Fix:**
```ts
if (raw !== null && raw.trim() !== '') out[field] = Number(raw);
```

### IN-05: The tie branch in `capturingView` cannot fire for views built by `holeViews`

**Fix status:** not fixed: necessity finding, out of the default fix scope (removing code is a human call).

**Category:** necessity
**File:** `apps/client/src/physics/capture.ts:43`
**Issue:**
- `input.dist === bestDist && view.id < best!.id` is meant to give a dead heat to the lower id.
- `holeViews` emits views in id order (the player first, then rivals in id order), and the loop keeps the first view on a tie because the first test is strict `<`. A later view never has a lower id, so the second clause never fires in the game.
- Evidence: `game/holes.ts` `holeViews` iterates `allHoles()` in registry order. `capturingView` is not called with unsorted views anywhere in `src`.
- The `best!` assertion is also the only non-null assertion in the loop.
- The clause only matters for unsorted input, which exists only if a test passes it.

**Fix:** Drop the clause and document "views must be in id order, the first nearest wins". Alternatively keep it and add a test with views passed in reverse order, so the guard is exercised.

---

_Reviewed: 2026-12-15_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

_Fix pass: WR-01, WR-02, WR-03, IN-02, IN-03, IN-04 fixed; IN-01 and IN-05 open. Gates green (shared 282, client 435)._
