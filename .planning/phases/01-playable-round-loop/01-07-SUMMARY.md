---
phase: 01-playable-round-loop
plan: 07
subsystem: ui
tags: [title, results, pause, webgl]
requires:
  - phase: 01-06
    provides: design tokens, HUD, safe-area layout
provides:
  - "Styled Title (ui/Title.tsx) with breathing hole logo, focused Play, CSS-switched steering hint"
  - "Results card (ui/Results.tsx) with heading, score, sub-line, stage reached, time survived, staggered entrance"
  - "Results copy helpers: resultsHeading, resultsSubline, pointsShortLine, stageLabel"
  - "Styled Pause card and armed Quit state"
  - "WebGL probe and Can't draw the city fallback screen"
affects: []
actuals:
  tasks: 3
  commits: 1
key-files:
  created:
    - apps/client/src/ui/Title.tsx
    - apps/client/src/ui/Results.tsx
    - apps/client/src/ui/webgl.ts
    - apps/client/src/ui/WebGlError.tsx
    - apps/client/src/__tests__/webgl.test.ts
  modified:
    - apps/client/src/ui/format.ts
    - apps/client/src/__tests__/format.test.ts
    - apps/client/src/ui/ScreenRoot.tsx
    - apps/client/src/App.tsx
    - apps/client/src/styles.css
requirements-completed: [UI-01, UI-03]
coverage:
  - id: D1
    description: "Results copy rules"
    requirement: UI-03
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/format.test.ts#results copy"
        status: pass
  - id: D2
    description: "WebGL probe"
    verification:
      - kind: unit
        ref: "apps/client/src/__tests__/webgl.test.ts"
        status: pass
  - id: D3
    description: "Title, Pause and Results fit at 360x640 and 740x360"
    requirement: UI-01
    verification:
      - kind: automated_ui
        ref: "Playwright screenshots: Title portrait and landscape, Pause with armed Quit, Results portrait and two-column landscape"
        status: pass
      - kind: manual_procedural
        ref: "Full phase run-through on a real phone"
        status: unknown
---

# Plan 01-07 Summary: Title, Results, Pause styling and WebGL fallback

The Title, Pause and Results screens now share the bold, playful look: chunky rounded type, yellow primary buttons, cards that bounce in, and buttons that squash when pressed. Results shows the score, a friendly sub-line ("You were 9 points short of 51."), the stage reached and the time survived, and switches to two columns in short landscape. Browsers without WebGL get a "Can't draw the city" screen instead of a blank page.

## Verification

- Client 36 tests pass (results-copy and WebGL tests seen failing first)
- `pnpm lint` (no warnings), `typecheck`, `test`, `test:coverage`, `build`: exit 0
- No shaming copy, no raw-HTML rendering
- Screenshots at 360x640 and 740x360 checked by eye; everything fits without scrolling

## Deviations

- Title's hint and Results' buttons are small subcomponents to stay within lint gates.
