---
status: pending
phase: 02-physical-swallowing-size-stages
source: [02-VERIFICATION.md human_verification]
started: 2026-12-15T03:00:00Z
updated: 2026-12-15T03:00:00Z
---

## Current Test

[deferred to the end-of-autopilot phone pass, at Joshua's request]

## Automated (source: automated, 2026-12-15)
- lint, typecheck, test (219: shared 111, client 108), test:coverage, build: pass
- Verification 5/5 roadmap criteria in code and tests; security 16/16 threats closed; UI audit 21/24 with fixes applied

## Tests

### 1. Tip and tumble feel
expected: Bumping crates, lamps and cones makes them rock and tumble believably, no scripted animation, nothing pops out of the ground
result: [pending]

### 2. Too-big props visibly resist
expected: A crate under a Pothole wobbles and rides the rim without dropping in, then drops in and scores after the next stage-up
result: [pending]

### 3. Stage-up is noticeable in portrait
expected: At 24, 90, 200 and 380 points the Stage up! banner, chip pop, rim pulse, camera ease-out and (Android) a short buzz are clear, without hiding the hole or interrupting steering
result: [pending]

### 4. Frame rate with physics
expected: A full 60 s round on a mid-range phone has no visible stutter, including at Abyss; no ground edge visible at Abyss zoom
result: [pending]

### 5. Cold load on mobile data
expected: Tapping Play right away shows Loading... briefly, then the round starts with no second tap
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps

[none yet]
