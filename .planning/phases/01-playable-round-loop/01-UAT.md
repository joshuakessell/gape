---
status: testing
phase: 01-playable-round-loop
source: [01-01..01-09-SUMMARY.md]
started: 2026-12-14T23:40:00Z
updated: 2026-12-14T23:40:00Z
---

## Current Test

number: 1
name: First drag steers on a real phone
expected: |
  On your phone, tap Play, then put a thumb anywhere on the city and drag.
  A stick ring appears under your thumb, the knob follows it, and the hole moves
  on the very first drag of the round. Lifting your thumb fades the ring.
awaiting: user response

## Automated (source: automated, 2026-12-14)
- pnpm lint, typecheck, build: pass
- Unit tests: 128/128 pass (shared 92, client 36) — covers clock, reset, growth curve, stick math, pause, formatting, results copy, WebGL probe
- GSD Browser QA (Pixel 7 / 360x640 / landscape): 37/40 then fixed; layout, pause, quit, results, Play Again, no-WebGL all pass (/mnt/project-files/gape-qa/REPORT.md)

## Tests

### 1. First drag steers on a real phone
expected: Stick appears under thumb, hole moves on the first drag after Play; ring fades on release; steering hint hides on first touch
result: [pending]

### 2. Swallowing and growth feel right
expected: Rolling over small props swallows them, counter goes up, hole grows and stage name changes; bigger props only fit once you've grown
result: [pending]

### 3. Smooth frame rate on your phone
expected: No noticeable stutter during a full 60 s round, including when lots of props fall in
result: [pending]

### 4. Full loop on the phone
expected: Round ends at 0:00 on Results, Play Again starts a fresh round (1:00, 0 / 30, small hole) with no reload; Pause and two-tap Quit work by touch
result: [pending]

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0

## Gaps
