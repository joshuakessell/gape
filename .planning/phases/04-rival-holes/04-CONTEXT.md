# Phase 4: Rival Holes - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

Add rival AI holes that roam the Phase 3 city, compete with the player for the same props, grow through the same Phase 2 size stages, and can swallow (or be swallowed by) any smaller hole, including the player. Rival count, aggression and speed come from one tuning config, and a round with rivals must stay cheap enough for a mid-range phone. Out of scope: real 3D models and the asset pipeline (Phase 5), the final phone performance gate (Phase 5, MOB-*), multiplayer and networking (v2), sound (v2).

Decision source: Joshua asked on 2026-12-14 for the remaining phases to run on autopilot, taking the recommended option at every decision. Hard-to-reverse questions took the recommended answer; preference questions were delegated to Claude and are recorded as chosen answers.

</domain>

<decisions>
## Implementation Decisions

### Holes as a shared model
- Player and rivals are the same kind of thing: a "hole" with id, position, score, stage and radius, driven by the same shared rules (`stages.ts`, `swallowRules.ts`, `growth.ts`, movement and containment). Rivals differ only in their input source (AI steering instead of the touch stick). — **Reversibility:** costly — scoring, physics, rendering and the round loop all move from "the hole" to "holes".
- Pure rules live in `@gape/shared` (hole-vs-hole swallow test, rival decision logic, tuning validation) with unit tests; the client wires them into physics and rendering.

### Physics and competition (AI-02)
- Every hole gets its own kinematic rim ring, pit control and ground cut-out, so props fall into whichever hole they drop into. A prop swallowed by a rival is retired exactly like a player-swallowed prop and is gone for everyone; points go to the hole that swallowed it.
- The ground shader cuts out every hole (fixed small maximum, e.g. up to 8 holes via a uniform array).
- The active set (PHY-03 idle-far gating) treats a prop near any hole as active; distant props stay asleep and culled.

### Hole swallows hole (AI-03)
- A hole is swallowed when it fully fits inside a larger hole: `distance(centres) + r_small <= r_large` (strictly larger radius required, so equal-stage holes never eat each other).
- The swallower gains half the victim's score (rounded) plus a fixed bonus, so eating a rival is worth it but not a shortcut past props.
- A swallowed rival is gone for the rest of the round (no respawn, matching the Phase 1 "no respawn" decision).
- If the player is swallowed, the round ends immediately and the results screen says who swallowed them (e.g. "Swallowed by Rusty!"), keeping the existing results stats.

### Rival behaviour (AI-01, AI-04)
- Rivals spawn spread across the city (one per quadrant, away from the player's start), all at the Pothole stage, at round start.
- Steering is a simple, cheap state machine evaluated at a low rate (about 5 Hz, staggered across rivals) with smooth per-frame movement in between: seek the best swallowable prop within a sense radius (score per distance), wander when none, flee from a bigger hole that comes near, and chase a smaller hole (including the player) when aggression allows. No pathfinding; holes pass over the ground like the player does.
- Rivals use a seeded RNG so a given round setup is reproducible in tests.
- Rivals obey the same play-bounds containment as the player.

### Tuning (AI-04)
- One tuning config in shared (`rivals` config: `count`, `aggression` 0..1, `speed` as a factor of the player's speed), validated at startup. Defaults: 3 rivals, aggression 0.5, speed 0.85.
- The config is read at round start, so changing it (code constant, or a DEV-only URL override such as `?rivals=5&aggr=0.8&speed=1`) takes effect on the next round.

### Look and UI
- Each rival has a distinct rim colour and a short playful name shown on a small label chip that follows it on screen (e.g. Rusty, Gulp, Muncher, Sinkhole, Chomp...). The player's hole keeps its cream rim.
- The HUD is unchanged except a compact rival indicator is allowed if the UI-SPEC wants one; a short toast/banner announces "You swallowed Rusty!" and "Gulp swallowed Chomp" events (reusing the Phase 2 banner/live-region pattern).
- Results screen adds the player's final place among all holes by score (e.g. "2nd of 4"), and the swallowed-by line when relevant.

### Performance
- Budget test extended: with the default 3 rivals (and a stress case of 6), mean physics step and per-frame AI time stay within the Phase 3 budgets; rivals do not wake the whole city.

### Decided autonomously
- Player swallowed = round over (not respawn): matches the "no respawn" Phase 1 decision and gives rivals real stakes.
- Half-score transfer on hole swallow: recommended balance between reward and pacing.
- Rivals don't affect the timer or benchmarks; only the player's score counts toward benchmarks.

### Claude's Discretion
- Exact names, rim colours, sense radius, decision rate, flee/chase thresholds, bonus value.
- Whether the "chase smaller hole" behaviour scales with aggression linearly or by threshold.
- How the label chips are projected (HTML overlay vs drei Html vs sprite), as long as it is cheap on phones.

</decisions>

<code_context>
## Existing Code Insights

- Single player hole today: `apps/client/src/holeState.ts`, `physics/holeBody.ts` (kinematic 32-seg ring), `physics/pitControl.ts`, `scene/Hole.tsx`, `scene/holeShader.ts` (single cut-out), `game/gameLoop.ts`, `game/session.ts`, `game/store.ts`.
- Shared rules to reuse: `stages.ts`, `swallowRules.ts`, `growth.ts`, `movement.ts`, `round.ts`, `physicsConfig.ts` (PLAY_BOUNDS), `city/*` (zones and chunks for spawn points and prop lookup).
- Active set and culling: `physics/activeSet.ts` (`isIdleFar` against the current hole), `scene/propCulling.ts`.
- Phase 2 banner/live-region and haptics: `game/stageFx.ts`, `game/haptics.ts`.

</code_context>

<deferred>
## Deferred Ideas

- Off-screen arrows pointing at nearby bigger rivals.
- Rival difficulty presets surfaced in a settings menu.
- Rival personalities beyond the shared aggression value.

</deferred>
