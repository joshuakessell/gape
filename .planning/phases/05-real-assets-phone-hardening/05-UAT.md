---
status: pending
phase: 05-real-assets-phone-hardening
source: [05-VERIFICATION.md human_verification]
started: 2026-12-15T20:00:00Z
updated: 2026-12-15T20:00:00Z
---

## Current Test

[deferred to the end-of-autopilot phone pass, at Joshua's request]

## Automated (source: automated, 2026-12-15)
- lint, typecheck, test (shared 304, asset-pipeline 105, client 716), test:coverage, build, asset check (ok 64 models): pass
- Verification 3/5 roadmap criteria (SC4 fps and SC5 transitions need a phone); security 22/22 closed; review WR-01..09 fixed; UI audit 19/24 with fixes applied; validation complete
- e2e (opt-in, SwiftShader, Fast 4G): Play visible 1.1-2.0 s; all models fetched 18.6-19.9 s (15 s target not met on software GPU)

## Tests

### 1. Frame rate with real models
expected: A full round at 3 rivals, then with ?rivals=6, stays near 60 fps on a mid-range phone with no sustained dips below about 30, after all models load
result: [pending]

### 2. Load time on mobile data
expected: Title is tappable within about 3 s on 4G; buildings and props switch from blocks to real models within about 15 s
result: [pending]

### 3. Smooth transitions
expected: Title, Play, Pause, Resume, Results, Play Again and Back to Title show no hitch or freeze
result: [pending]

### 4. Model look
expected: Props read clearly in daylight (colour, brightness, size), including cars, dump truck, bicycle, picnic table, fountain, and your hole's rim stands out
result: [pending]

### 5. Swap and quality steps
expected: The block-to-model swap isn't distracting, and if the game lowers resolution to keep frame rate there is no obvious flash
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0

## Gaps

[none yet]
