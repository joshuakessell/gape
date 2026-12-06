# Phase 1: Playable Round Loop - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-06
**Phase:** 01-playable-round-loop
**Areas discussed:** Timer on benchmark, Round pace, Prop supply, Touch steering, Orientation, Pause and results, Visual style

---

## Timer on benchmark

| Option | Description | Selected |
|--------|-------------|----------|
| Add time to what's left | e.g. +20s on top of remaining; fast players bank time | ✓ |
| Reset to a fixed clock | Every benchmark restarts the same timer; leftover lost | |
| Reset to a shrinking clock | Each new timer shorter than the last | |

**User's choice:** Add time to what's left

## Round pace

| Option | Description | Selected |
|--------|-------------|----------|
| Relaxed: 60s, x1.3 benchmarks | 60s opening, first benchmark ~30, then 1.3× | ✓ |
| Balanced: 45s, x1.5 benchmarks | 45s opening, first ~30, then 1.5× (Claude's recommendation) | |
| Intense: 30s, x1.8 benchmarks | 30s opening, first ~30, then 1.8× | |

**User's choice:** Relaxed

## Prop supply

| Option | Description | Selected |
|--------|-------------|----------|
| Respawn out of view | Eaten props return off-screen after a delay (Claude's recommendation) | |
| Bigger fixed map | Many more props, no respawns; round ends once city is cleared | ✓ |
| Respawn in waves | New batch drops in at each benchmark | |

**User's choice:** Bigger fixed map

## Touch steering

| Option | Description | Selected |
|--------|-------------|----------|
| Floating stick | Stick appears under thumb anywhere | ✓ |
| Fixed stick in a corner | Always-visible joystick | |
| Tap or drag to a point | Hole travels to touch point (today's behaviour) | |

**User's choice:** Floating stick

## Orientation

| Option | Description | Selected |
|--------|-------------|----------|
| Portrait first | One-thumb upright; landscape works | ✓ |
| Landscape first | Sideways two-handed | |
| Both equally | Both tuned and tested | |

**User's choice:** Portrait first

## Pause and results

| Option | Description | Selected |
|--------|-------------|----------|
| Pause button + auto-pause | Corner button + auto-pause on app switch; Play Again and Back to Title | ✓ |
| Pause button only | Manual pause only; Play Again only | |
| Pause menu with options | Resume/Restart/Quit menu | |

**User's choice:** Pause button + auto-pause

## Visual style

| Option | Description | Selected |
|--------|-------------|----------|
| Bold and playful | Chunky rounded type, bright colours, bouncy transitions | ✓ |
| Clean and minimal | Thin type, muted colours, subtle fades | |
| Retro arcade | Pixel type, neon, arcade score pops | |

**User's choice:** Bold and playful

## Claude's Discretion

Exact extension seconds, HUD layout details, stick dead-zone/radius, transition timings, CI provider details.

## Deferred Ideas

None.
