# Phase 05 — UI Review

**Audited:** 2026-12-15
**Baseline:** 05-UI-SPEC.md (delta; inherits 01-04)
**Screenshots:** captured (390x844 and 740x360 touch, Title, round start, mid-round x1-3, late/stage 2, Results; models 64/64, SwiftShader, so frame times are not representative) in `.planning/phases/05-real-assets-phone-hardening/ui-review/` (not committed). Best portrait round shot copied to `/tmp/p5-audit-portrait.png`.
**Interaction captures:** off (workflow.ui_interaction_capture false); interaction findings come from touch-drag playthrough and code.

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | No new copy; Title, HUD, Results strings unchanged, no model-loading UI |
| 2. Visuals | 3/4 | Models read well at game zoom; rim stays clear; some odd/oversized props and a Title hole logo overlapping the scene hole |
| 3. Color | 2/4 | Several props are strongly saturated and out of palette (red containers/dumpsters, royal-blue shed and AC unit, hot-pink dump truck); cars near-monochrome beige/grey |
| 4. Typography | 4/4 | No type change |
| 5. Spacing | 3/4 | No change; dev-only overlay (FPS panel top-left) collides with the HUD chip |
| 6. Experience Design | 3/4 | Swap, DPR governor, warm-up work; React duplicate-key warning and unverified governor behaviour on a real phone |

**Overall: 19/24**

## Top 3 Priority Fixes

1. **Saturated props break the palette (WARNING)** — the red shipping containers and dumpsters, blue shed (plaza) and blue AC unit are the loudest objects on screen, louder than the player's cream rim and the yellow progress bar; at game zoom the eye goes to them rather than the hole. The pipeline spec says saturation 1.15 is boosted with no ceiling, and the 1.2 albedo gain on top pushes them further. Fix: cap per-texture saturation, or lower `TEXTURE_SATURATION` to 1.0 and test `MODEL_ALBEDO_GAIN` at ~1.0-1.1; or desaturate the specific container, dumpster, shed and AC rows.
2. **Duplicate React key warning in the console during play (WARNING)** — "Encountered two children with the same key" appeared in both runs. Likely `PropSlot key={slot.key}` in `scene/Props.tsx:9` (slot keys not unique when two models share an archetype) or `ModelWarmup.tsx:39` (`key={mesh.uuid}`). Duplicate keys can drop or double-mount a slot, which would show as a missing or duplicated prop set. Fix: make `slot.key` unique per (archetype, model, tint) and add a test.
3. **Vehicle variety and colour (WARNING)** — all parked and road cars read as one beige/grey family and the dump truck is hot pink; the "six car models" intent is not visible. Fix: check the luma/saturation normalisation is not collapsing car colours, and re-roll the dump truck texture.

Further issues (6+ exist): the DEV fps panel overlaps the Pothole chip (dev only; keep out of production capture); `dpr 2` start fell to 1.25 within seconds under SwiftShader, so Open items 3 and 4 remain phone-only; the Title hole-logo disc sits directly on top of the scene hole and reads as a second hole.

## Detailed Findings

### Pillar 1: Copywriting (4/4)
Title ("GAPE", "Swallow the city!", `Play`, "Drag anywhere to steer"), HUD and Results ("Time's up!", "Play Again", "Back to Title") match earlier specs. `Loading...` never shown for models; no error UI. Nothing to fix.

### Pillar 2: Visuals (3/4)
- Models read clearly at the game zoom: buildings, trees, cars, benches, lamps, hydrants and traffic lights have legible silhouettes and sit on the ground without a visible orientation fault; the building facade textures (portrait-round-start.png) are detailed and bright enough on the dark road.
- Player rim stays fully visible against light plaza/sidewalk and the beige cars (portrait-mid3.png); no model hid it. Buildings overlap the top HUD band in portrait (round start: tower and brick building sit under the timer and bar) but the HUD pills remain legible; no building occludes the hole in any capture.
- No primitive leftovers observed at 64/64 models. The remaining "dull" items are small boulder/rock-like brown spheres on roads and sidewalks that look untextured and sit oddly on asphalt (portrait-round-start.png).
- Props at screen edges appeared without noticeable pop during the drag; swaps finished before play (64/64 by the Title).
- New archetypes: mailbox (blue), bicycle (small dark, hard to read at this zoom), planter (red-flowered pots, fine), shrub and picnic (not visibly sampled), fountain (not seen in captures; plaza scatter of 0.06). Bicycle is below readability at this zoom.
- Title: breathing hole logo is placed directly over the scene's hole, so two dark discs compete (portrait-title.png).

### Pillar 3: Color (2/4)
- Saturated props: the red containers, dumpsters, signs and street furniture, royal-blue shed (plaza) and AC unit, pink dump truck. In portrait-mid3.png the blue shed is the darkest and largest object on the plaza and the red container the brightest; both outweigh the cream rim.
- Car family reads near-monochrome beige/grey with one near-black bus; reduces the "alive city" read.
- Ground palette unchanged and the rim contrast preserved; model brightness vs ground is good (dark road is clearly darker than all models). `MODEL_ALBEDO_GAIN = 1.2` is not obviously too bright on buildings but amplifies saturated reds.
- No hardcoded colours added in scene code beyond palette.ts.

### Pillar 4: Typography (4/4)
No type change; Results (28/56 scale) and HUD intact.

### Pillar 5: Spacing (3/4)
No spacing change; HUD pills, safe areas and Results layout hold at 390 and 740 widths. The DEV physics readout wraps to three lines at the bottom and runs under the "Drag anywhere to steer" hint on the Title (dev only). The stage-up moment briefly showed two timer pills side by side (0:54, 1:12) crowding the pause button in portrait-late.png (Phase 4 extension animation, not Phase 5, but visible against model backgrounds).

### Pillar 6: Experience Design (3/4)
- Models loaded 64/64 before first interaction; swap is silent, Play never waits. Title to Playing and Results screens rendered without blank frames.
- DPR governor stepped 2 to 1.25 inside one round on SwiftShader (expected under software GL); HUD and canvas CSS size did not move, no blank frame in captures.
- Console: `THREE.Clock` deprecation, `KHR_parallel_shader_compile` not supported (SwiftShader, expected, fallback used), and the duplicate React key warning (real).
- Open items 1-4 in the UI-SPEC (brightness on phone, swap noticeability, DPR step flash, start tier on 3x phones) cannot be closed from headless and remain for the phone pass.

## Files Audited
05-UI-SPEC.md, 05-0{1..9}-SUMMARY.md, apps/client/src/models/material.ts, scene/PropSlot.tsx, scene/palette.ts, ui/PhysicsReadout.tsx, ui/Title.tsx, content/city.ts, content/manifest.ts, content/modelIndex.json; screenshots in `ui-review/`.
