---
phase: "3"
slug: "dense-city"
status: approved
reviewed_at: "2026-12-15"
shadcn_initialized: false
preset: none
created: "2026-12-15"
inherits: "../02-physical-swallowing-size-stages/02-UI-SPEC.md"
---

# Phase 3 — UI Design Contract (delta)

> Phase 3 adds no new DOM screens, copy or controls. Every Phase 1 and Phase 2 token (spacing, type scale, colours, motion, safe areas, touch targets, reduced motion, HUD layout, DEV readout rules) is inherited unchanged. This delta only fixes the 3D city palette so the planner and executors share one set of values. Written by the orchestrator under autopilot (Joshua, 2026-12-14: take the recommended option at every decision).

## What is new in Phase 3

| Surface | Contract |
|---------|----------|
| Ground zones (3D) | Flat colours on the single ground plane; the Phase 2 hole cut-out and rim stay on top of every zone |
| Props (3D) | Primitive shapes, flat colours per archetype, defined once in the client manifest |
| DEV readout | May add body counts (live/awake/culled) on the existing line; same font, size and position |

## City palette (decided)

| Zone | Colour | Notes |
|------|--------|-------|
| Road asphalt | `#3a3f4b` | Lane marks `#e7d9a8`, dashed, 0.15 wide |
| Sidewalk | `#c9c4b8` | Kerb edge `#a8a296`, visual only |
| Building lot | `#8d8a84` | Under buildings |
| Park grass | `#5fa35a` | Paths `#d8c9a0` optional |
| Plaza / parking | `#b7b2a6` | Parking lines `#f2efe6` |
| Outside the map | `#2f6a82` (muted water blue, never grass-like) | Ground reaches GROUND_MARGIN past the city, so no clear colour shows at any stage; the blue reads as the city edge |
| Hole rim outline | `#11161f` | Thin dark band just outside the rim, drawn by the ground shader (the hole interior colour) |

Buildings use muted, varied body colours (for example `#d98c5f`, `#7fa7c9`, `#c9b46a`, `#9a8fb3`) with a darker roof band; prop colours stay saturated and readable against every zone (contrast against asphalt and grass checked by eye in the UI audit).

## Rules

- No text is drawn in the 3D scene.
- The hole rim (Phase 2 `RIM_COLOR`) stays visible on every zone through the dark outline (`#11161f`) just outside it; every zone, mark and outside colour keeps a contrast ratio of at least 3 against the rim colour or the outline colour, checked by `apps/client/src/__tests__/palette.test.ts`.
- The faint Phase 1 world grid is not drawn on the city ground, and park paths are not drawn.
- No new motion; reduced-motion rules from Phase 2 apply unchanged.

## Checker Sign-Off

- [x] No new copy, type sizes, spacing or DOM controls (inherits Phase 1/2)
- [x] 3D palette declared once

**Approval:** approved 2026-12-15 (orchestrator, autopilot; no new DOM surface to check)
