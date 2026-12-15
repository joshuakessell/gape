# Phase 2 — UI Review

**Audited:** 2026-12-15
**Baseline:** 02-UI-SPEC.md (delta, inherits 01-UI-SPEC.md)
**Screenshots:** partial. Dev server started by the auditor; Title and round HUD captured at 390x844 and 740x360 (in `ui-review/`, not committed-relevant). The stage-up banner, rim pulse and Abyss zoom were NOT captured live (no way to drive score to 24 points headlessly); those are code-derived.
**Interaction captures:** off (workflow.ui_interaction_capture is false)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | All Phase 2 strings match the contract verbatim |
| 2. Visuals | 3/4 | Banner and Title fit; rim lip mesh uses a hardcoded colour that differs from the world hole colour; banner is not verified live |
| 3. Color | 3/4 | Banner and failed-load line obey the accent/alert rules; two hardcoded hex literals bypass tokens |
| 4. Typography | 4/4 | Only 14/18/28 sizes and 700/900 weights used by new elements |
| 5. Spacing | 4/4 | Banner uses `--sp-*` tokens; short-landscape variant present |
| 6. Experience Design | 3/4 | States are well covered; no live proof of banner overlap; one reduced-motion gap and no DEV-readout/hint overlap check |

**Overall: 21/24**

---

## Top 3 Priority Fixes

1. **Hole rim lip colour is a stray literal** — `Hole.tsx` renders the lip with `meshBasicMaterial color="#0a0d12"`, while the world hole colour is `#11161F` and the lip is meant to read as a rim (`#E7D9A8` family) pulsing toward white. In the round screenshot the lip is near-black on a black hole, so the 12% lip scale pop is barely visible. Fix: source the colour from one shared constant and make the lip the rim colour so the pulse is visible; confirm on a phone.
2. **Banner and rim pulse never verified live** — the stage-up moment (UI-SPEC backstop rows) has no captured evidence here. Fix: add a DEV-only hook or a Playwright test that drives `holeState.growth` past the Manhole threshold and screenshots portrait and 740x360, checking the banner clears the hole and stays under about 50px tall in landscape.
3. **Reduced-motion rim pulse still brightens and widens** — `Hole.tsx` skips only the lip scale; the shader rim widening (up to 2.5x) still runs. It is one non-repeating decay so it is acceptable, but it differs from the Phase 1 rule "no scale". Fix: either document the exception in UI-SPEC or clamp the widening under `prefers-reduced-motion`.

Minor: hardcoded `#11161F`/`#E7D9A8` in `.title-logo` (`styles.css:173-180`) should use world tokens; the 740x360 Title fits with 2px to spare (stack bottom 326 of 328), so the conditional `.title-logo` hide is not yet needed but any added line (the failed-load line adds about 43px) will overflow, and that case was not captured.

---

## Detailed Findings

### Pillar 1: Copywriting (4/4)
- `Title.tsx:29` `Loading...` (three ASCII dots) with `aria-busy`; `Title.tsx:42-44` `Couldn't load the city. Tap Play to try again.` as `<p class="tagline" role="status">`, white, no alert colour. Matches contract.
- `Hud.tsx:45-46` `Stage up!` label plus `stageName(tier)`; `format.ts:38` `stageUpText` feeds the live region. No em dashes, no generic labels, no "Too big" hint (as decided).
- Finding to note: the Title status line also shows only when `!playPending`, as specified.

### Pillar 2: Visuals (3/4)
- Round and Title screenshots: clear focal point (hole centred, timer pill strongest), Title stack fits 740x360 (top 33.6, bottom 326.4 of 360).
- Banner is a pill under the benchmark bar, `aria-hidden`, `pointer-events: none` (`styles.css:424-437`). Sits in the top third clear of the hole in portrait by construction.
- Hole lip colour `#0a0d12` (`Hole.tsx:35`) is a near-invisible rim (see fix 1). WARNING.
- DEV readout (`PhysicsReadout.tsx`) renders bottom-left, wraps, does not overlap the centred hint at both viewports.

### Pillar 3: Color (3/4)
- Banner fill `rgba(43, 51, 80, 0.85)`, ink border, white text; accent not used on banner. Alert not used on failed-load line. Reserved lists unchanged.
- Hardcoded literals outside the token set: `#0a0d12` (`Hole.tsx:35`, differs from `--` hole `#11161F`), `#11161F` and `#E7D9A8` in `.title-logo`, `rgba(43, 51, 80, 0.85)` repeated instead of a token. WARNING.

### Pillar 4: Typography (4/4)
- Banner label 14/900/1.5, name 28/900/1.2 with 3px ink stroke and `paint-order: stroke fill`; Play label unchanged; DEV readout 11px monospace is the declared exception. No new sizes or weights.

### Pillar 5: Spacing (4/4)
- Banner padding `var(--sp-2) var(--sp-4)`, landscape `var(--sp-1) var(--sp-3)` with row layout at `max-height: 480px` (`styles.css:453-460`), 3px border exception honoured. `.stack` gap reused for the failed-load line. No arbitrary values.

### Pillar 6: Experience Design (3/4)
- Covered: play-pending guard (button stays focusable, never `disabled`), error and retry, status survives reset, banner keyed on `stageSeq` and rendered only when `stageSeq > 0`, live region message, haptic guarded by `typeof navigator.vibrate === 'function'`, pulse decays once per frame in `Hole.tsx`, DEV readout 500 ms interval.
- Reduced motion: banner uses `stage-banner-fade` (`styles.css:525`), chip/timer fade 100ms; the lip scale is skipped. Shader rim widening is retained (fix 3).
- Gaps: failed-load Title in 740x360 not captured (expected about 18px overflow per spec backstop); banner/landscape overlap with the hole at Abyss unverified; the pulse only decays inside `Hole`'s `useFrame`, so it depends on that component staying mounted (it does today).
- Registry audit: skipped (no `components.json`).

---

## Files Audited
apps/client/src/ui/{Title,Hud,PhysicsReadout}.tsx, apps/client/src/ui/ScreenRoot.tsx (via summary), apps/client/src/styles.css, apps/client/src/game/{stageFx,haptics}.ts, apps/client/src/scene/{Hole,Ground}.tsx, 02-03-SUMMARY.md, 02-UI-SPEC.md. Screenshots: `.planning/phases/02-physical-swallowing-size-stages/ui-review/{portrait,land}-{title,round}.png`.
