---
phase: "02"
slug: "physical-swallowing-size-stages"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-15"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Register built from the `<threat_model>` blocks of plans 02-01 to 02-07 (authored at plan time) and the SUMMARY threat flags (none new). ASVS level 1, block on `high`: every threat was checked at grep depth against the implementation, so no auditor pass was needed (short-circuit rule: threats_open 0, register authored at plan time, ASVS 1).

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| npm registry to repo | A new runtime package (`@dimforge/rapier3d-compat`, inlined WASM) enters the client bundle | Third-party code, no user data |
| Engine output to renderer | Body poses computed in WASM are copied into the pose buffer every frame | Floats (positions, rotations); a NaN could corrupt rendering |
| Player input to simulation | The stick moves the hole and its kinematic rim through the physics world | Game state only; single player, no network, no persistence |
| Browser features | `navigator.vibrate`, `prefers-reduced-motion`, DEV-only readout | No personal data |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-02-01 | Tampering | `@dimforge/rapier3d-compat` install | high | mitigate | Evidence gate ran before install (repository.url = github.com/dimforge/rapier, no install scripts); `"^0.21.0"` in `apps/client/package.json`; `rapier3d-compat@0.21.0` locked in `pnpm-lock.yaml`; CI installs frozen | closed |
| T-02-02 | Denial of service | `physics/rapierLoader.ts` dynamic import | medium | mitigate | Only `rapierLoader.ts` value-imports the engine (guard in `physicsLoader.test.ts`); entry chunk ~1.10 MB (< 1.6 MB), engine in a separate ~4.33 MB `rapier-*.js` chunk | closed |
| T-02-03 | Tampering | `syncPoses` in `physics/propBodies.ts` | medium | mitigate | Pose copied only when every value passes `Number.isFinite`; otherwise the last good pose is kept | closed |
| T-02-04 | Denial of service | `resetPhysics` / `resetPropBodies` | low | mitigate | Reset reuses bodies; `reset.test.ts` compares `physicsStats().handles` across three Play Again cycles | closed |
| T-02-05 | Denial of service | `STAGES` in `packages/shared/src/stages.ts` | medium | mitigate | `stageTuning.test.ts` asserts increasing thresholds/radii, 2x capacity, Abyss threshold ≤ `benchmarkAt(10)` (414), reachability and 1.4x fit | closed |
| T-02-06 | Denial of service | `kick` in `physics/wobble.ts` | low | mitigate | Bounded impulse (`WOBBLE_SPEED` 2.0 × mass, every `WOBBLE_PERIOD` 0.16 s, only while resisting); gating test asserts the prop stays in rest (bound relaxed to -0.1 in 02-04 after the layout change, documented there); map walls keep any launched prop on the map | closed |
| T-02-07 | Denial of service | `playWhenReady` / `ensurePhysics` in `game/physicsBoot.ts` | medium | mitigate | A failed load clears the pending Play and the loader cache and shows the retry line; `physicsBootError.test.ts` proves fail-then-retry reaches a running round | closed |
| T-02-08 | Denial of service | Engine imports across `apps/client/src` | medium | mitigate | `physicsLoader.test.ts` walks the source and fails on any value import outside `rapierLoader.ts`; entry-chunk size gate backs it up | closed |
| T-02-09 | Denial of service | `controlPit` in `physics/pitControl.ts` | medium | mitigate | `PIT_MAX_VY = 3`, `PIT_MAX_HSPEED = 14` relative to the hole; no-pop case in `physicsHole.test.ts`; `physicsCarry.test.ts` fails with `controlPit` disabled | closed |
| T-02-10 | Denial of service | `retireLost` in `physics/pitControl.ts` | medium | mitigate | Shared rule retires bodies that are non-finite, below `KILL_Y`, or committed for more than `PIT_TIMEOUT` (4 s); backstop cases in `physicsHole.test.ts` | closed |
| T-02-11 | Denial of service | Rim pulse (`scene/holeShader.ts`, `game/stageFx.ts`) | medium | mitigate | One pulse per stage increase (≤ 4 per round), linear 0.6 s decay, never re-rises on the same stage (`stageUp.test.ts`); reduced motion drops the scale pop | closed |
| T-02-12 | Denial of service | `buzz` in `game/haptics.ts` | low | mitigate | Feature-detected (`typeof navigator.vibrate !== 'function'` returns early); one 40 ms call per stage increase, counted in `stageUp.test.ts` | closed |
| T-02-13 | Information disclosure | `PhysicsReadout` in `App.tsx` | low | mitigate | Rendered only under `import.meta.env.DEV`; production `dist/assets/*.js` contains 0 occurrences of `physics step` | closed |
| T-02-14 | Denial of service | Ring motion in `physics/world.ts` / `holeBody.ts` | medium | mitigate | `setNextKinematicTranslation` interpolated per substep; jumps over `RING_TELEPORT` are placed, not swept; `RING_THICKNESS = 0.8` | closed |
| T-02-15 | Denial of service | `speedForRadius` in `holeState.ts` / `gameLoop.ts` | low | mitigate | `MAX_DT = 0.05` caps per-frame travel (~1.43 units at Abyss speed); ring interpolation and pit clamps above | closed |
| T-02-SC | Tampering | npm installs | high (02-01) / low (others) | mitigate (02-01) / accept (others) | Same evidence gate and frozen lockfile as T-02-01; plans 02-02 to 02-07 install no packages | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-02-01 | T-02-SC (plans 02-02 to 02-07) | Those plans add no dependencies, so there is no install surface to mitigate | plan-time threat model (autopilot run) | 2026-12-15 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 16 | 16 | 0 | secure-phase orchestrator (grep-depth, ASVS 1) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-15
