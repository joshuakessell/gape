# Phase 3 - UI Review

**Audited:** 2026-12-15
**Baseline:** 03-UI-SPEC.md (delta), inheriting Phase 1 and 2 contracts
**Screenshots:** captured (Chromium/SwiftShader), 390x844 @2x and 740x360, in `.planning/phases/03-dense-city/ui-review/` (title, city-start, drive0-2 for each viewport). Driven with touch drag.
**Interaction captures:** off (workflow.ui_interaction_capture is false). Drag screenshots were taken with Playwright CDP touch, not the chrome-devtools CLI.

Note: the audit was mostly visual (screenshots plus the spec). Source files were not exhaustively grepped for the Tailwind/hex counts.

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | No new copy; inherited strings intact. DEV readout extended as allowed |
| 2. Visuals | 3/4 | City reads as roads/sidewalks/lots/parks/buildings; props recognisable; tall buildings occlude and hole is small |
| 3. Color | 2/4 | Out-of-map colour is a saturated green that reads as extra park and is visible at stage 1 |
| 4. Typography | 3/4 | Unchanged; DEV readout wraps/overlaps in portrait |
| 5. Spacing | 3/4 | HUD unchanged; FPS stats panel collides with the Pothole label |
| 6. Experience Design | 3/4 | Hole stays readable on road, grass and lot; map edge exposed; dark props low contrast |

**Overall: 17/24**

## Top 3 Priority Fixes

1. **Map edge is visible at normal zoom (WARNING)** - `portrait-drive1.png`: driving the hole a few seconds south-west shows a big flat bright-green field (the "outside the map" colour) filling half the screen at stage 1 (4/30). It is the same hue family as park grass (`#5fa35a`), so it looks like a huge park with no props, and the player can wander into dead space. Spec says outside is "never visible at Abyss zoom"; it is visible at the start zoom. Fix: clamp the hole centre so the viewport never leaves the ground (margin scaled to current camera extent, not just Abyss), or colour the outside a clearly different dark/neutral tone (e.g. the page background) and extend the ground margin.
2. **Dark props nearly vanish on asphalt (WARNING)** - black/very dark-green bins (cylinders) and dark boxes sit on `#3a3f4b` road (`portrait-city-start.png`, left and centre); contrast is well under the 3:1 the spec asks for props. Fix: lighten these archetype colours or add a light rim/top face in `manifest.ts`, and extend the palette test to props vs. asphalt.
3. **Hole is small relative to buildings; buildings hide it and HUD (WARNING)** - at start the tall building tops reach under the HUD and crop at the top edge, and dark-roofed dark-lot blocks (`landscape-drive2.png`) sit next to the hole where the rim is only faintly visible over the dark lot. Fix: reduce building heights or fade/transparent-occlude buildings near the hole; lighten parking-lot/lot tone around the rim, or strengthen the outline band on dark zones.

Additional issues:
4. The DEV FPS stats panel overlaps the "Pothole" label (top-left, both viewports) - dev-only, hide it or move it clear of the HUD.
5. DEV readout wraps to two lines in portrait and overlaps props at the bottom; keep to a single compact line or add a text shadow/background.
6. Title screen: dimmed city behind is fine, but the title hole ring is a flat disc unrelated to the 3D hole; acceptable.

## Detailed Findings

### Pillar 1: Copywriting (3/4)
Title shows "GAPE / Swallow the city! / Play / Drag anywhere to steer"; HUD shows timer and "n / 30" progress; consistent with inherited contract. No text drawn in the 3D scene (rule met). DEV readout adds "live / awake / drawn / culled" as allowed. Deduction: dev readout wording is terse and unlabelled for counts ("drawn 175 culled 727"), minor.

### Pillar 2: Visuals (3/4)
Roads with dashed lane marks, kerbed sidewalks, parking lots with lines, a park with trees, and varied-colour buildings with darker roof bands are all clearly identifiable. Props: cars (red, yellow, blue), a bus, benches, hydrants, lamp posts, signs, cones, trees, bins and crates are recognisable as primitive forms. The hole has a cream rim and dark interior, clear on asphalt, grass and sidewalk. Issues: building tops intrude on the HUD region and occlude the play area; the lot/parking blocks are very dark; hole is visually small at start.

### Pillar 3: Color (2/4)
Zones match the palette (road dark blue-grey, sidewalk beige, grass green). Failures: outside-the-map is saturated green, indistinguishable from park, and visible at stage 1 camera. Dark props (bins, black boxes, dark building roofs) have poor contrast on asphalt. Cream rim saturates well. Spec requires props "readable against every zone", not met for dark archetypes. Hardcoded colours are centralised in palette/manifest (good).

### Pillar 4: Typography (3/4)
No new sizes or weights. HUD and title typography intact. DEV readout is monospace small text that wraps in portrait and sits over props, reducing legibility.

### Pillar 5: Spacing (3/4)
HUD pill layout and progress bar match Phase 1/2. The FPS overlay overlaps "Pothole" in the HUD at top-left (dev-only). Joystick ring appears at the touch point and is well sized.

### Pillar 6: Experience Design (3/4)
Frame rate was 21-39 FPS under software GL (not representative of device). Drag steering works, props get swallowed and progress advanced (4/30 then 13/30), culling shows drawn 111-197 of ~900. Weaknesses: player can drive off the map into an empty field; no feedback about the edge; dark props hard to track near the rim.

## Files Audited
- .planning/phases/03-dense-city/03-UI-SPEC.md, 03-01..03-08 plans/summaries (listing)
- Rendered app at http://127.0.0.1:5173 (screenshots in ui-review/)
- apps/client/src/scene/* and content/* (sizes and layout reviewed via the render; not line-by-line)

## Fixes applied

Applied 2026-12-15 after the audit (top 3 priority fixes), each in its own commit (`fix(03): UI-1`, `UI-2`, `UI-3`).

1. **Map edge** - The ground already reached `GROUND_MARGIN` past `PLAY_BOUNDS` (so `PLAY_BOUNDS` is unchanged and no clear colour shows); the problem was its colour. `OUTSIDE_COLOR` is now a muted water blue `#2f6a82` that shares no hue with the park grass. Tests: blue-dominant and at least 40 channel distance from every zone colour; `GROUND_MARGIN` covers the view reach at every stage radius. UI-SPEC row updated.
2. **Dark props on asphalt** - Litter (`#a9bcc4`), car tints (`#ee6275`, `#5b9ae6`) and the road-placed props now reach 3:1 on the road; lamps (`#4b5563`), crates (`#6e3d0f`), kiosks (`#4a4552`), signs (plate `#1f55b0`) and tree crowns (`#1a4d24`, `#1b4a25`) now reach 3:1 on the pale ground or grass they stand on. New `propContrast.test.ts` checks every archetype: 3:1 against at least one zone it is placed on, and against the road when placed there; tinted archetypes must pass for every tint. Exception, documented in the test: building and tower on the mid-tone lot. Limits: light props cannot reach 3:1 against both the dark road and the pale sidewalk, so sidewalk-only and plaza-only props were darkened (crates and kiosks, not lightened) and bins were left as they were, because the dark-green bin already reaches 3.27:1 on the sidewalk and bins are not placed on roads. Contrast is on flat base colours, before lighting.
3. **Rim on dark lot and tall buildings** - The lot tone is `#77746e` (was `#8d8a84`) so both the cream rim (3.3:1) and the dark outline (3.9:1) reach 3:1 against it; the outline band is thicker (edges 0.08 to 0.17) and stronger (0.95). Buildings were lowered, not faded: building 5 to 4 and tower 11 to 8.5, with a test that no prop is taller than half the 18-unit start view. Occlusion fade was the dearer option (a per-instance alpha path plus screen-space tests for hundreds of instances).

Not addressed (items 4 to 6 of the audit, dev-only): the FPS stats panel overlapping the Pothole label, the DEV readout wrapping in portrait, and the title hole ring. The fixes are untested in a browser: the changes were checked by unit tests, not by re-capturing screenshots.

