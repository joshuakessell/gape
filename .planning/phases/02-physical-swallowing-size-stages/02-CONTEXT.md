# Phase 2: Physical Swallowing & Size Stages - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

Props become real rigid bodies that rest, tip and tumble, and fall into the hole under physics; the hole grows through distinct size stages that decide which prop size classes it can swallow. Too-big props visibly resist until the hole reaches the right stage, and reaching a stage gives clear feedback. Out of scope: the city layout and new prop variety (Phase 3), rival holes (Phase 4), real models and full phone performance gate (Phase 5), sound (v2).

Decision source: Joshua asked on 2026-12-14 for the remaining phases to run on autopilot, taking the recommended option at every decision. Hard-to-reverse questions below took the recommended answer; preference questions were delegated to Claude and are recorded as chosen answers.

</domain>

<decisions>
## Implementation Decisions

### Physics engine and integration
- Use Rapier through `@dimforge/rapier3d-compat` (0.21.x) directly, not the `@react-three/rapier` components; one physics-world module in the client game layer is stepped from the existing `stepGame`, so pause, reset, the cleared ending and the single game step keep working unchanged. — **Reversibility:** one-way — new runtime WASM dependency; every prop body, the hole's rim and the swallow pipeline are built on its API.
- The hole works as an opening plus a rim: the ground is one fixed collider; a prop whose centre is over the hole's opening and whose size class the current stage allows stops colliding with the ground (collision groups) and is held only by a kinematic ring of rim colliders that follows the hole. Props that fit drop through the opening, props wider than the opening rest on the rim, and props partly over the edge tip in. — **Reversibility:** costly — scoring, stage gating and Phase 4 rival holes (each needs its own opening and rim) all build on this model.
- A prop scores when its body falls below a depth threshold under the ground; it is then removed from the simulation and hidden. This replaces the scripted sinking/toppling state machine. — **Reversibility:** costly — the scoring path, the cleared-ending check and the HUD all read it.
- The physics WASM is loaded lazily after the title screen renders, so first load is not blocked; Play waits for it only if it is not ready yet.

### Size stages and gating
- Keep the five stages already shown in the HUD: Pothole, Manhole, Sinkhole, Crater, Abyss.
- Stages advance on score thresholds (points), not on item counts.
- Each stage allows the size classes up to its rank: Pothole small; Manhole adds medium; Sinkhole adds large; Crater adds huge; Abyss swallows everything, including any bigger class Phase 3 adds (for example buildings). The class list stays extensible.
- The hole radius is one discrete value per stage from a stage table in `@gape/shared`, eased up over about half a second at stage-up; `growth.radius` stays the single source of truth (FND-02) and the rim colliders follow it.
- Thresholds and radii are tuned so every class is reachable in a Relaxed round on the current 260-prop map; all of it lives in one config with unit tests.

### Too-big props
- A prop above the stage's allowed class never loses ground support: while the hole is under it, it wobbles (small alternating impulses) so it visibly resists, and the same prop becomes swallowable once the stage allows its class and it fits.

### Stage-up feedback
- Stage-up shows a rim pulse at the hole, the radius easing up, the HUD stage chip popping to the new name, and a short non-blocking banner (for example "Stage up! Manhole") in the bold, playful Phase 1 style.
- The camera eases out at each stage so the bigger hole and its next targets stay framed, tuned for portrait first.

### Decided autonomously
- [Physics] Q: "Timestep?" → Selected: "Fixed 1/60 s with an accumulator, at most 3 substeps per frame" — internal to the physics module.
- [Physics] Q: "Collider shapes?" → Selected: "box → cuboid, cylinder → cylinder, cone → cone, uniform density tuned per class" — data in one place.
- [Physics] Q: "Rim collider build?" → Selected: "ring of about 24–32 short kinematic segments positioned each frame, rebuilt when the radius changes" — internal to the hole body.
- [Physics] Q: "Sleeping?" → Selected: "Rapier sleeping on, props start asleep and wake when the hole reaches them" — a flag.
- [Rendering] Q: "How do instanced meshes get body poses?" → Selected: "keep one InstancedMesh per archetype and write instance matrices from body translation and rotation each frame" — same component, new source.
- [Rules] Q: "Where do the rules live?" → Selected: "stage table, class gating, over-opening test and scored-depth test as pure functions in `@gape/shared` with unit tests; Rapier integration tests in client vitest (node) via rapier3d-compat" — follows RND-05 pattern.
- [Reset] Q: "How does Play Again reset physics?" → Selected: "every prop body goes back to its seeded pose with zero velocity, asleep, collision groups restored; hole rim rebuilt at start radius" — extends the existing resetGame list.
- [Cleanup] Q: "What happens to the scripted topple path?" → Selected: "retire the `topple` flag, `stepProp` sinking/toppling machine and their transforms once physics replaces them" — dead code removal.

### Claude's Discretion
- Exact stage thresholds, radii, ease and banner timings, wobble strength, density, friction, restitution, collision group layout, depth threshold.
- Whether to add a haptic tap (`navigator.vibrate`) on stage-up and a one-time "Too big, grow first!" hint per round.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `packages/shared/src/tiers.ts` — the five stage names (HUD already reads `TIERS[tier].name`).
- `packages/shared/src/growth.ts` — `GrowthState { radius, score, tier }`; `applyEaten` grows by item count today and becomes the score-threshold stage table.
- `packages/shared/src/manifest.ts` — `PropDef.class` (`small | medium | large | huge`) exists but is unused: it becomes the gating field.
- `packages/shared/src/footprint.ts` — `Disc`, `fitsInHole`, `containment` for the over-opening test.
- `apps/client/src/game/propsRuntime.ts` — seeded `placedProps`, per-prop runtime map, `resetProps`, `allPropsGone`.
- `apps/client/src/scene/Props.tsx` — one InstancedMesh per archetype; `propTransforms.ts` writes matrices.
- `apps/client/src/scene/CameraRig.tsx` + `cameraConfig.ts` — ortho follow camera and `zoomForViewport` (short side 18 units).
- `apps/client/src/ui/Hud.tsx` — stage chip keyed on tier (re-animates on change).

### Established Patterns
- Simulation lives in mutable module singletons outside React (`holeState`, `round`, `propRuntime`) and is advanced only by `stepGame` (`apps/client/src/game/gameLoop.ts`) while the round is running.
- `session.ts` owns status changes and the single `resetGame` list (FND-01).
- Pure, unit-tested rules in `@gape/shared`; client tests run in vitest node environment.

### Integration Points
- `stepGame`: replace `stepSwallow` with physics step + scoring; keep benchmark and tick order.
- `resetGame`: add physics reset.
- `Hole.tsx` rim mesh and ground cutout shader read `growth.radius`.
- `App.tsx` / `Title.tsx`: lazy physics init before the first round.

</code_context>

<specifics>
## Specific Ideas

- Hole.io-style feel: things teeter on the edge, tip over it and drop; big things sit on the rim until you are big enough.
- Joshua's Phase 1 picks still apply: Relaxed pace, bigger fixed map with no respawns, portrait first, bold and playful style.

</specifics>

<deferred>
## Deferred Ideas

- Stage-up sound (v2, POL-01).
- Rival holes using the same opening-plus-rim model (Phase 4): build the hole body so more than one can exist.

</deferred>
