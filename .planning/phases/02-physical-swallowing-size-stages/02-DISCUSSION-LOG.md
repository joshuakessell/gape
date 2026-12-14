# Phase 2: Physical Swallowing & Size Stages - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-14
**Phase:** 02-physical-swallowing-size-stages
**Areas discussed:** Physics engine and integration, Size stages and gating, Too-big props, Stage-up feedback

Mode: autopilot. Joshua asked (2026-12-14) to run all remaining phases choosing the recommended options, so no questions were put to him; recommended answers were taken and preference questions were delegated to Claude.

---

## Physics engine and integration

| Option | Description | Selected |
|--------|-------------|----------|
| Rapier (`@dimforge/rapier3d-compat`) stepped from `stepGame` | Fast WASM engine, sleeping, collision groups; fits the existing single game step and node tests | ✓ |
| `@react-three/rapier` components | Less glue, but steps itself in React and fights pause/reset ownership | |
| cannon-es | Pure JS, slower with hundreds of bodies on phones | |
| Scripted fake physics | Cheapest, but fails PHY-01 (no believable tumbling) | |

| Option | Description | Selected |
|--------|-------------|----------|
| Opening plus kinematic rim; allowed props over the opening stop colliding with the ground | Fit falls in, too wide rests on the rim, partial tips in; reusable per hole | ✓ |
| Rebuild a ground trimesh with a hole cut each frame | Exact but costly on phones, and hard with several holes | |

**User's choice:** Recommended (autopilot)

## Size stages and gating

| Option | Description | Selected |
|--------|-------------|----------|
| Score thresholds | Ties stages to the points race the benchmarks already use | ✓ |
| Item counts (today) | Simple, but eating 8 pebbles beats 1 kiosk | |

| Option | Description | Selected |
|--------|-------------|----------|
| Discrete radius per stage, eased | Clear "new stage" moment | ✓ |
| Continuous growth plus stage gates | Smoother, but stages read less clearly | |

**User's choice:** Delegated to Claude (autopilot)

## Too-big props

| Option | Description | Selected |
|--------|-------------|----------|
| Keep ground support and wobble while the hole is under it | Clear "not yet", no exploits | ✓ |
| Block the hole from moving under it | Frustrating steering | |

**User's choice:** Delegated to Claude (autopilot)

## Stage-up feedback

| Option | Description | Selected |
|--------|-------------|----------|
| Rim pulse, eased growth, chip pop, short banner, camera eases out | Noticeable and keeps the bigger hole framed | ✓ |
| HUD chip change only | Too easy to miss (fails GRW-03 intent) | |

**User's choice:** Delegated to Claude (autopilot)

---

## Claude's Discretion

- Thresholds, radii, timings, wobble strength, physics material values, collision groups, depth threshold, haptics, one-time "too big" hint.

## Decided autonomously

[auto] [Physics] — Q: "Timestep?" → Selected: "Fixed 1/60 s with an accumulator, at most 3 substeps" (reversible technical — decided autonomously: internal to the physics module)
[auto] [Physics] — Q: "Collider shapes?" → Selected: "cuboid / cylinder / cone by shape, uniform density per class" (reversible technical — decided autonomously: data in one place)
[auto] [Physics] — Q: "Rim collider build?" → Selected: "ring of 24–32 kinematic segments" (reversible technical — decided autonomously: internal to the hole body)
[auto] [Physics] — Q: "Sleeping?" → Selected: "on; props start asleep" (reversible technical — decided autonomously: a flag)
[auto] [Rendering] — Q: "Instance poses?" → Selected: "write matrices from body poses each frame" (reversible technical — decided autonomously: same component)
[auto] [Rules] — Q: "Where do the rules live?" → Selected: "pure functions in @gape/shared + Rapier integration tests in client" (reversible technical — decided autonomously: follows RND-05)
[auto] [Reset] — Q: "Physics reset?" → Selected: "bodies back to seeded pose, zero velocity, asleep" (reversible technical — decided autonomously: extends resetGame)
[auto] [Cleanup] — Q: "Scripted topple path?" → Selected: "retire it" (reversible technical — decided autonomously: dead code removal)

## Deferred Ideas

- Stage-up sound (v2). Rival holes reuse the hole body (Phase 4).
