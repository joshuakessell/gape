# Phase 4 — UI Review

**Audited:** 2026-12-15
**Baseline:** 04-UI-SPEC.md (delta; inherits 01/02/03)
**Screenshots:** captured (Chromium/SwiftShader, 390x844 portrait and 740x360 landscape, dsf 2) in `/root/gape/.planning/phases/04-rival-holes/ui-review/`. Title, round start, mid-round, chips, Results (swallowed and time's up). The swallow toast (`.hud__event`) never appeared in any of 4 driven runs (rivals did not reach on-screen swallows within the 25 s protection window); toast visuals are code-audited only.
**Interaction captures:** off (workflow.ui_interaction_capture is false)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | All contract strings match; "Swallowed by Rusty! / Nibbles!", "7th of 7", "8th of 8" observed live |
| 2. Visuals | 3/4 | Chips and rims read well; lip ring floats over buildings when a rival hole is occluded; toast unverified |
| 3. Color | 3/4 | Seven rims distinct on every ground seen; two `#fff` literals instead of `--white` |
| 4. Typography | 4/4 | Only 14/18/28/56 and 700/900 used |
| 5. Spacing | 3/4 | Token usage correct; chip clamp and Results fit only verified at 390 wide, not 360x640 |
| 6. Experience Design | 3/4 | Chip fade/clamp/pointer-events correct; no chip declutter, toast states not seen live |

**Overall: 20/24**

No pillar scores 1, so no BLOCKER. All items below are WARNING.

---

## Top 3 Priority Fixes

1. **Occluded rival hole shows a floating lip ring** (WARNING) — in `landscape-chips.png` Slurp's cream-free violet lip is drawn over a tower (lip `depthTest:false`) while the cut-out itself is hidden behind the building, so the ring reads as a stray circle on the roof, not a hole. Players cannot tell a rival is "under" the building. Fix: fade or skip the lip for a rival whose centre is occluded, or accept and document as inherited player behaviour (the player lip has the same trait) and confirm on device.
2. **Swallow toast and live-region verified by code only** (WARNING) — the `--you`/`--rival` toast, its 8px stacking under the stage banner, and the short-landscape touch of the hole could not be provoked in 90 s runs with `?rivals=7&speed=1.25&aggr=1`. Fix: add a DEV override that forces an early hole-vs-hole swallow (or lets the protection window be shortened) so the toast, the "stage-up > swallow" stacking and 360px wrapping can be screenshotted in the phone pass.
3. **Chip overlap and top-edge pin unaddressed** (WARNING) — in `portrait-chips.png` "Muncher" is pinned at the HUD clearance line (y about 112 CSS px) directly under the benchmark bar while its rim is only at the screen edge, so it labels nothing visible and sits close to the bar; with 7 rivals nothing prevents chip-on-chip stacking. Fix: when a rim is under about 30 percent on screen, hide the chip, or apply the "hide the chip of the farther rival" rule the spec flagged as Open item 1. Also swap the two `color: #fff` in `.rival-chip__inner` and `.hud__event` for `var(--white)`.

---

## Detailed Findings

### Pillar 1: Copywriting (4/4)
- Observed live: Results heading `Swallowed by Rusty!` (portrait, wraps to two lines, not truncated, as spec'd) and `Swallowed by Nibbles!` (landscape, one line); `Place` row `7th of 7` and `8th of 8` (total counts player plus rivals, correct); time's-up run showed `Time's up!` with `4th of 4`.
- Code: `format.ts` implements `ordinal` with the teen rule, `placeLine`, `swallowToastText` (`You swallowed {n} rivals!`, `{Eater} swallowed {Victim}`), `swallowedByHeading`, and live message `Swallowed by {Name}! Round over`; priority stage-up > swallow > goal matches `playingMessage`. `RIVAL_NAMES` matches the spec list exactly; no stage-name collision. `Place` is unshifted in `statRows` only when `rivalCount > 0 && place`.
- Sub-line "You were 23 points short of 30." retained for swallowed end, per spec.
- Finding: none that deviates. Nothing to deduct.

### Pillar 2: Visuals (3/4)
- Chips (`portrait-chips.png`, `landscape-chips.png`): pill with swatch plus name, 3px ink border, sits about 8px above the rim top, clear of the player hole and not outranking timer or bar. Good hierarchy. Chip z-order is under the HUD (Muncher at top never overlaps the bar).
- Rims: lime Chomp and pink/violet read instantly against road, sidewalk and park; none resembles the player's cream rim. Rim bands read at phone scale.
- Defect 1: `landscape-chips.png` Slurp ring drawn over a building while the hole interior is occluded (see Fix 1).
- Defect 2: Muncher (portrait) pinned to the top clamp when the rival is mostly off screen; chip floats unrelated to any visible rim.
- Toast visual weight vs stage banner not verifiable (never seen).
- Dev-only FPS and physics overlays collide with the HUD stage chip at top left; DEV-only, ignored for scoring, but make sure they are stripped in production.

### Pillar 3: Color (3/4)
- Chip fill `var(--secondary)`, border `var(--ink)`, swatch `var(--rim)` fed from `RIVAL_RIM_COLORS` (single source, palette.ts matches the table: ff9a33, 2fe0ff, ff5cae, 8dff3d, d68cff, ff5252, 6f93ff). No accent or alert used by chips, toasts or Results (swatch on Results score value is the inherited accent).
- Deduction: `color: #fff` literal in `.rival-chip__inner` and `.hud__event` (styles.css) while the contract says reuse `--white` by name; token exists (line 9).
- Not seen: Gobbler red vs Rusty orange side by side (spec Open item 2), only 3 distinct rivals appeared per capture.

### Pillar 4: Typography (4/4)
- Chip 14/900, toast 18/700 with `strong` 900, rival toast 14/900, short-landscape drop to 14/900, Results `Place` reuses `.stats__row` (28/900 value observed, tabular nums per spec). No new sizes or weights.

### Pillar 5: Spacing (3/4)
- Chip padding `--sp-1 --sp-2`, gap `--sp-1`, max-width 128, swatch 12, `CHIP_GAP` 8, `HUD_CLEARANCE` 96 match the spec. Toast padding `--sp-2 --sp-3` and short-landscape `--sp-1 --sp-3` match.
- Observed: the Results card fits at 390x844 portrait (about 1400 of 1688 device px) and at 740x360 landscape with two columns intact. The 360x640 backstop (Open item 5) was not run; in portrait, "Stage 1: Pothole" already wraps to two lines at 390 wide, so 360x640 is the likely overflow point with the extra Place row.
- Deduction: the spacing backstops (360 width, 320 toast wrap) are unverified.

### Pillar 6: Experience Design (3/4)
- Verified in DOM: chips toggle via `.rival-chip--shown` (only shown ones counted; shown chip list was 1 at a time), transform-only writes (`translate3d(259px, 261px)`), layer `pointer-events:none`, `aria-hidden`. Hidden by default (`visibility:hidden; opacity:0`), so no corner flash. No console errors in any run.
- Results opened immediately on being swallowed (25 s and 35 s into rounds), consistent with protection timing.
- Gaps: no declutter for overlapping chips (spec-accepted backstop); reduced-motion has exactly the one rule requested (`.hud__event--you`) but toast behaviour never exercised; the early-swallow path could not be provoked by the DEV overrides within 90 s, which also limits testability.
- No registry audit (no shadcn).

---

## Files Audited
`apps/client/src/ui/{Hud,Results,RivalLabels}.tsx`, `ui/format.ts`, `ui/chipRegistry.ts`, `scene/{Hole.tsx,holeShader.ts,holeList.ts,chipProjection.ts,chipDriver.ts,palette.ts}`, `content/rivals.ts`, `styles.css` (toast, chip, reduced-motion blocks), `game/rivalTuning.ts` (DEV overrides). Screenshots under `.planning/phases/04-rival-holes/ui-review/` (ignored by `.planning/ui-reviews/.gitignore` only for that directory; this folder is outside it, so do not commit the PNGs).

---

## Fixes applied

- **Fix 1, occluded rival lip (71e8017):** rival lips are now depth tested (`lipDepthTest(slot)`), so a building hides a rival's lip together with its cut-out. The player's lip (slot 0) keeps `depthTest:false` (Phase 3 rim readability). Still worth a look on device.
- **Fix 2, provoking the toast (d0275eb):** DEV-only `?grace=N` shortens the opening grace (clamped 0..25, ignored in production). It drives both the player's swallow protection and the rivals' hunt clock, so the toast, stacking and 360px wrap can be screenshotted early (for example `?rivals=7&aggr=1&speed=1.25&grace=0`). Toast visuals are still unseen live.
- **Fix 3, chip pin and clutter (f739559, 0bc7ea2, 65989e7):** a chip is hidden when under 30 percent of its rim box is on screen, and where two chips overlap the one for the rival farther from the player is hidden (nearest first, no hidden chip hides another). The swallow-toast on-screen flag follows the rim, not the declutter.
- **Minor, `--white` (945afbd):** `.hud__event` and `.rival-chip__inner` use `var(--white)`. The older `.hud__stage-banner` `#fff` (Phase 2 rule) was left alone.
- **Not done:** the 360x640 Results and Gobbler-vs-Rusty checks (Open items 2 and 5) need a live pass.
