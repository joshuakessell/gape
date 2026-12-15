# gape

## What This Is

gape is a browser-based 3D "hole eats the city" game with a fixed isometric (Diablo-style) camera, built for phones. You steer a hole through a dense, realistic city, swallowing props that fit, growing so that bigger things fit, and racing rival AI holes for the same food. The current milestone is a polished single-player demo; multiplayer comes after.

## Core Value

On a phone, a round of gape feels great: you swallow your way through a believable city, the hole grows through clear size stages, and the countdown pressure of hitting the next points benchmark keeps you playing.

## Requirements

### Validated

<!-- Inferred from existing code (Phase 0 and Phase 1, merged to main). -->

- ✓ Fixed orthographic iso camera that follows the hole — Phase 0
- ✓ Shader-cutout hole on a ground plane, driven by WASD/arrows and tap-to-move, clamped to play bounds — Phase 0
- ✓ Pure, unit-tested movement and containment math in `@gape/shared` — Phase 0
- ✓ Manifest-driven props (6 primitive archetypes) rendered with instancing and placed deterministically from a seed — Phase 1
- ✓ Swallow loop: props that fit the hole footprint fall in and score points; the hole grows with score — Phase 1
- ✓ Round structure on chained countdown timers: benchmarks extend the timer; zero ends the round — Roadmap Phase 1 (2026-12-14)
- ✓ Menus and flow: title, round, pause (button + auto-pause), results, Play Again without reload — Roadmap Phase 1 (2026-12-14)
- ✓ Floating virtual stick steering on touch, verified on a real phone — Roadmap Phase 1 (2026-12-14)

### Active

- [ ] Clear size stages: the hole can only swallow objects that fit its current stage, and stages advance as it grows
- [ ] Real physics for props: they tip, tumble and fall into the hole believably instead of scripted motion
- [ ] A dense, realistic city: roads, blocks, buildings and street furniture with lots of prop variety, placed where they belong (lamps on sidewalks, cars on roads, benches in parks)
- [ ] Real 3D assets replace the primitive shapes, sourced from Joshua's generated asset packs
- [ ] Rival AI holes that roam the city, compete for props and grow on their own
- [ ] Runs smoothly on mid-range phones in portrait or landscape with touch controls as the primary input

### Out of Scope

- Online multiplayer, lobbies and matchmaking — deferred until after the single-player demo
- Desktop as a target platform — phones only for this demo; desktop may still work but is not tested or tuned
- Edible city life (pedestrians, moving traffic as food) — AI in this demo means rival holes
- Accounts, leaderboards, monetization — not needed for a demo

## Context

- pnpm + Turborepo monorepo: `apps/client` (Vite 8, React 19, React Three Fiber 9, drei 10, three 0.184), `apps/server` (Colyseus 0.17 stub), `packages/shared` (pure TS game rules, Vitest, 80% coverage gate). See `.planning/codebase/`.
- Per-frame state lives in mutable singletons mutated in `useFrame`; React state is only for HUD. Keep it that way for phone performance.
- Phase 0 and Phase 1 shipped via PRs #1 and #2. An unmerged `phase-2` branch holds an authoritative Colyseus server and client netcode, built before the single-player decision.
- Props are primitive shapes today (`apps/client/src/content/manifest.ts`). Joshua has generated asset packs and can make more with the same generation API; none are in the repo yet.
- Known debt (`.planning/codebase/CONCERNS.md`): only `packages/shared` has tests; no CI; `PropDef.class` is unused; hole radius has two sources of truth; no reset path for module singletons, so restart isn't possible yet; README and `docs/plans/phase-0.md` have drifted from the code.

## Constraints

- **Platform**: Mobile browsers on phones — touch-first input, limited GPU and memory, thermal throttling.
- **Performance**: Smooth frame rate on a mid-range phone with a dense city, physics and several rival holes running at once.
- **Tech stack**: Stay on the existing R3F + three + `@gape/shared` architecture; game rules stay pure and testable in `packages/shared` so multiplayer can reuse them later.
- **Assets**: Art comes from Joshua's generated packs; new art is made with the same API, so asset formats and sizes must suit that pipeline.
- **Quality gates**: ESLint structural limits (max-lines 200, max-params 3, complexity 12) and 80% coverage in `packages/shared`.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Ship a polished single-player demo before multiplayer | Prove the game is fun on its own first | — Pending |
| Phones only for the demo | That's where the game will be played | — Pending |
| AI = rival holes, not edible city life | Rivals create competition and pressure in single-player | — Pending |
| Round = chained countdown timers extended by points benchmarks | Gives a clear goal and escalating pressure | — Pending |
| Stay on the web stack (R3F), not a Godot rebuild | Phases 0–1 and tested shared rules already exist here; the Godot `assets/` get converted for the web | — Pending |
| Park `phase-2`; build the demo client-side on main | A phone-only single-player demo needs no server; rules stay in `@gape/shared` so `phase-2` can be revived for multiplayer | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-14 after Phase 1*
