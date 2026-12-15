---
phase: "04"
slug: "rival-holes"
status: secured
threats_total: 26
threats_closed: 26
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-15"
---

# Phase 04 — Security

> Register built from the `<threat_model>` blocks of plans 04-01 to 04-09, the SUMMARY threat flags and 04-REVIEW.md fix statuses. Two post-plan items from the review-fix pass (happy-dom, `?grace=`) are registered as T-04-24 and T-04-25. ASVS level 1, block on `high`. Every `mitigate` threat was re-checked at grep depth. `pnpm test` passed (shared 282, client 437). A fresh production build was grepped (temp dir deleted). No threat is open at any severity.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Page URL to game config | `?rivals`, `?aggr`, `?speed`, `?grace` are attacker-controllable; only DEV builds read them | Numbers, clamped by `sanitizeRivalConfig` |
| Tuning config to fixed-size arrays | `count` sizes 8-slot shader, lip, ring, chip and owner arrays; `speed` sets per-frame displacement | Small ints and floats |
| Engine state to scoring | Which hole a prop is credited to comes from engine poses and the owner array | Floats, `Int8Array` ids |
| Game data to DOM and assistive tech | Rival names and colours reach chips, toast and live region | Fixed-constant strings, hex colours |
| Physics outcome to round state and device | A swallow can end the round, change scores, fire a haptic | Events, ms durations |
| Build output | DEV readout, URL overrides and test tooling must not act in production | No personal data, no network, no persistence |
| Supply chain | `happy-dom` joined client devDependencies during review fixes | Test-only DOM environment |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|------------------------|--------|
| T-04-01 | Denial of service | `sanitizeRivalConfig` | medium | mitigate | `shared/rivals.ts:43-58` clamps count 0..7, speed 0.1..1.25, non-finite falls back; `rivals.test.ts:44-72` | closed |
| T-04-02 | Tampering | `assertRivalConfig` | medium | mitigate | `rivals.ts:32-40`; called at load `rivalTuning.ts:4` and in `setRivalConfig`; `rivals.test.ts:22-40` | closed |
| T-04-03 | Tampering | `resolveHoleSwallows` | low | mitigate | `holes.ts:60-74` pure, sorted, no mutation; protected ids (WR-02 fix); `holes.test.ts:48-95` | closed |
| T-04-04 | Tampering | `propOwners` / scoring | medium | mitigate | Owner set `propBodies.ts:118`, cleared `:107`, `propsRuntime.ts:122`; bounded credit `propBodies.ts:141-144`; `rivalCompete.test.ts` | closed |
| T-04-05 | Denial of service | phase/retire passes with many holes | medium | mitigate | `isIdleFarAll` (`activeSet.ts:57-63`) single pass; `physicsActiveSet.test.ts`, `physicsBudget.test.ts:128-133` | closed |
| T-04-06 | Denial of service | ring pool | low | mitigate | Slots created once (`rings.ts:55`), toggled only; `reset.test.ts:115-120` | closed |
| T-04-07 | Repudiation | `decide` determinism | low | mitigate | Seeded `mulberry32(RIVAL_SEED + id)` (`rivalAi.ts:75-76`); no `Math.random` in sources; replay test `rivalAi.test.ts:59-66` | closed |
| T-04-08 | Denial of service | sense scan | low | mitigate | radius 10 + 3r; `chunkSpan` clamped to grid; 5 Hz gate (`rivalSystem.ts:109`) | closed |
| T-04-09 | Tampering | `pickSpawnPoints` | low | mitigate | candidates only, distance floor, each once (`rivalSpawn.ts:25-50`); `rivalSpawn.test.ts` | closed |
| T-04-10 | Denial of service | hole uniforms | medium | mitigate | list capped at `MAX_HOLES` (`holeList.ts:32,51-55`), count clamped (`holeShader.ts:97`), constant GLSL bound; `holeList.test.ts` | closed |
| T-04-11 | Tampering | `RIVAL_NAMES` | low | accept | fixed constant list, read by index (AR-04-02) | closed |
| T-04-12 | Tampering | `applyRivalOverrides` | medium | mitigate | returns `{}` unless DEV (`rivalTuning.ts:31-33`), sanitized; production bundle passes literal `false`; `rivalTuning.test.ts` | closed |
| T-04-13 | Denial of service | rival step allocation | medium | mitigate | reused objects (`rivalSystem.ts:40,42`, `holes.ts:111-119`); `rivalBudget.test.ts:110-123` | closed |
| T-04-14 | Tampering | rival movement | low | mitigate | shared `stepHole` + `PLAY_BOUNDS`; worst step 1.79 < `RING_TELEPORT` 2; `rivalRoam.test.ts:56-76` | closed |
| T-04-15 | Tampering | `RivalLabels` | low | mitigate | names as text nodes, colour via `--rim`; no `innerHTML` in client src; stable ref (WR-01 fix) | closed |
| T-04-16 | Denial of service | `driveChips` | low | mitigate | `MAX_HOLES` pools, write-on-change (`chipDriver.ts:41`), insets on mount/resize; `chipDriver.test.ts` | closed |
| T-04-17 | Tampering | `applyHoleSwallows` / `endBySwallow` | medium | mitigate | resolver then apply; `endBySwallow` acts only when running; `endRound` idempotent; `holeSwallow.test.ts` | closed |
| T-04-18 | Tampering | `transferPitProps` | low | mitigate | moves only `owner === from` (`propsRuntime.ts:31-39`); `holeSwallow.test.ts:147-175` | closed |
| T-04-19 | Denial of service | haptics | low | mitigate | 40/80 ms, one per kind per frame, none rival-vs-rival (`holeSwallow.ts`); tests | closed |
| T-04-20 | Tampering | `EventToast` / live region | low | mitigate | text nodes, colour via `--rim` (`Hud.tsx`); `hudEvent.test.tsx` | closed |
| T-04-21 | Denial of service | live-region spam | low | mitigate | on-screen victim + 2 s hold, one event per frame (`holeEvents.ts`); `cueKey` (`format.ts:82-84`); tests | closed |
| T-04-22 | Denial of service | frame cost with rivals | medium | mitigate | budget tests at 3 and 6 rivals (physics, AI, frame, awake, visited) | closed |
| T-04-23 | Information disclosure | `PhysicsReadout` | low | mitigate | DEV-only render (`App.tsx:19,23`); 0 readout strings in production bundle | closed |
| T-04-24 | Tampering (supply chain) | `happy-dom` ^21.0.4 devDependency | low | accept | test-only docblock env in `rivalLabels.test.tsx`; not in production bundle; lockfile pinned with integrity; no advisory (AR-04-03) | closed |
| T-04-25 | Tampering | `?grace=` override | low | mitigate | DEV-only, clamped 0..`OPENING_GRACE`, only shortens; production passes `false`; `rivalTuning.test.ts:50-81` | closed |
| T-04-SC | Tampering | npm installs by plans | low | accept | no plan installed a package (AR-04-01); later `happy-dom` is T-04-24 | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-04-01 | T-04-SC | No plan adds a dependency | plan-time threat model (autopilot run) | 2026-12-15 |
| AR-04-02 | T-04-11 | Rival names are fixed source constants, rendered as text nodes | plan-time threat model (autopilot run) | 2026-12-15 |
| AR-04-03 | T-04-24 | `happy-dom` is dev-only, not bundled, pinned in the lockfile, no known advisory | security audit (autopilot run) | 2026-12-15 |

---

## Unregistered Flags

None. All SUMMARY flags map to T-04-01..23; the two review-fix surfaces are registered as T-04-24/25. A diff scan for network, storage, eval, `innerHTML`, `postMessage`, dynamic import and env access found nothing new beyond `navigator.vibrate` (T-04-19), a resize listener (T-04-16) and `import.meta.env.DEV` (T-04-12, T-04-23).

### Recommendations (informational, non-blocking)

- Guard the override call as `if (import.meta.env.DEV) applyRivalOverrides(...)` in `main.tsx` so the bundler drops the module.
- Add a source-walk test asserting no `Math.random` in `packages/shared/src`.
- Pre-existing dev toolchain: `pnpm audit` reports advisories in eslint, vite 8.1.0, vitest and others (none in the production bundle, none added by Phase 4). Update Vite to >= 8.1.6 since the dev server is LAN-exposed.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 26 | 26 | 0 | gsd-security-auditor (grep-depth, ASVS 1; tests pass; production build grep; `pnpm audit`) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: secured` set in frontmatter

**Approval:** secured 2026-12-15
