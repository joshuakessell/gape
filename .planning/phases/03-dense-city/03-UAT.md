---
status: pending
phase: 03-dense-city
source: [03-VERIFICATION.md human_verification]
started: 2026-12-15T09:00:00Z
updated: 2026-12-15T09:00:00Z
---

## Current Test

[deferred to the end-of-autopilot phone pass, at Joshua's request]

## Automated (source: automated, 2026-12-15)
- lint, typecheck, test (514: shared 224, client 290), test:coverage, build: pass
- Verification 4/4 roadmap criteria; security 20/20 threats closed; code review fixed (WR-01, WR-02); UI audit 17/24 with top 3 fixes applied

## Tests

### 1. Frame rate with the full city
expected: A full 60 s round on a mid-range phone stays smooth, no stutter when props wake, at every stage
result: [pending]

### 2. City reads as believable
expected: Roads, sidewalks, lots, parks and plaza are recognisable; the hole rim is visible on every zone; the blue outside-the-map colour reads as the edge
result: [pending]

### 3. Buildings and towers near the hole
expected: Driving next to buildings and towers, the hole stays visible and the HUD is not covered
result: [pending]

### 4. Screen edges
expected: No props popping in or vanishing at the screen edge, including props being carried or tumbling; no near/far clipping at Abyss
result: [pending]

### 5. Progression and Play Again
expected: From Pothole to Abyss there is always something to eat nearby and something bigger to aim for; Play Again several times with no hitch
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0

## Gaps

[none yet]
