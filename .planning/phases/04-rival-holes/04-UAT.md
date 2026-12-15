---
status: pending
phase: 04-rival-holes
source: [04-VERIFICATION.md human_verification]
started: 2026-12-15T14:00:00Z
updated: 2026-12-15T14:00:00Z
---

## Current Test

[deferred to the end-of-autopilot phone pass, at Joshua's request]

## Automated (source: automated, 2026-12-15)
- lint, typecheck, test (719: shared 282, client 437), test:coverage, build: pass
- Verification 4/5 roadmap criteria (5th is phone fps); security 26/26 closed; code review fixed (WR-01..03); UI audit 20/24 with top 3 fixes applied; balance pass (04-BALANCE.md)

## Tests

### 1. Frame rate with rivals
expected: A full round at 3 rivals, then with ?rivals=6, stays smooth on a mid-range phone
result: [pending]

### 2. Rival rims are distinct
expected: Each rival's rim colour is easy to tell apart from the others and from your cream rim, on every kind of ground
result: [pending]

### 3. Overlapping and hidden holes
expected: A rival inside a bigger hole reads as one clean circle; a rival hidden behind a building has no ring floating on the roof
result: [pending]

### 4. Name chips
expected: At 3 and 6 rivals the chips are readable, don't cover your hole, and overlapping chips don't pile up
result: [pending]

### 5. Results screen
expected: The Place row fits on a small phone; "Swallowed by Gobbler!" wraps neatly
result: [pending]

### 6. Swallow toasts
expected: With ?rivals=7&aggr=1&speed=1.25&grace=0, toasts like "You swallowed Rusty!" appear below the stage banner, clear of the hole
result: [pending]

### 7. Fairness and the 25 s opening grace
expected: Rivals feel like fair competitors; you can't be swallowed in the first 25 s (no visible shield). Decide whether you want a shield cue
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0

## Gaps

[none yet]
