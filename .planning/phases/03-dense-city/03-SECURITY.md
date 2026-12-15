---
phase: "03"
slug: "dense-city"
status: secured
threats_total: 20
threats_closed: 20
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-15"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Register built from the `<threat_model>` blocks of plans 03-01 to 03-08 and the `## Threat Flags` sections of the eight SUMMARY files. ASVS level 1, block on `high`. Every `mitigate` threat was re-checked against the implementation at grep depth (file:line evidence below). `pnpm test` passed (client 35 files / 290 tests) and a fresh production build was grepped for the DEV readout text. No threat is open at any severity.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Content constants to the shared generator | `CITY_PARAMS` and the prop rule table are authored data; a bad value would build a broken map for every player | Authored numbers and ids, no user data |
| Play bounds to the physics world | The ground slab and walls must cover everywhere the hole and props can be | Floats |
| Generated city to physics and renderer | About 900 placed props become Rapier bodies and instanced meshes; uid, pose and tint index must stay aligned | Floats and indices |
| Per-frame loops to the frame budget | Active-set skipping, reset and culling decide what work runs each frame | CPU time only |
| Camera and culling to the player's view | Chunk culling, depth range and rim lip decide what the player can see | Visual state only |
| Browser and build output | DEV-only readout and test-only physics hooks must not reach the production bundle | No personal data; single player, no network, no persistence |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|------------------------|--------|
| T-03-01 | Tampering | `assertCityParams` (`city/zones.ts`) | medium | mitigate | `zones.ts:23-33` rejects bad blocks, sizes, sidewalk, lots, quadrant list and seed outside 0..4294967294; called at `city/generate.ts:14`; `content/city.ts:61` generates at module load; tests `cityZones.test.ts:141-192` | closed |
| T-03-02 | Denial of service | `addGround` (`physics/worldStatic.ts`) | medium | mitigate | `worldStatic.ts:17` sizes slab with `groundHalfExtent(PLAY_BOUNDS)` (`physicsConfig.ts:58-60`); `PLAY_BOUNDS = CITY.bounds` (`holeState.ts:38`); tests `physicsConfig.test.ts:52-66`, `physicsRest.test.ts:19-24` | closed |
| T-03-03 | Denial of service | Hole shader (`scene/holeShader.ts`) | low | mitigate | Dark outline outside the rim band `holeShader.ts:44-49`; `palette.test.ts:25-35` requires >= 3:1 rim or outline contrast on every ground colour; phone check in manual list | closed |
| T-03-04 | Tampering | `lowestPointY` (`swallowRules.ts`) | medium | mitigate | `swallowRules.ts:77-84` minimum over rotated collider parts; used at `propBodies.ts:106`, `pitControl.ts:50,62`; tests `swallowRules.test.ts:128-144`, `propShape.test.ts:82-83` | closed |
| T-03-05 | Denial of service | `createPropColliders` / `hullEncloses` | low | mitigate | `manifest.ts:127-134` rejects non-finite sizes, > `MAX_PARTS`, no collider, parts outside hull; `manifest.test.ts:12-14` runs over every row; `propShape.test.ts:63-71`. Test-time gate over authored constants | closed |
| T-03-06 | Denial of service | `placeRules` (`city/place.ts`) | medium | mitigate | `place.ts:33-42` `validateRules` (called at `:104`); candidate counts bounded in `city/slots.ts:7-12,27`; tests `cityPlacement.test.ts:155-168,212-213` | closed |
| T-03-07 | Denial of service | Placed props at boot | medium | mitigate | `CITY_GAP = 0.2` (`city/boxes.ts:6`) enforced at `place.ts:75-79`; tests `cityPlacement.test.ts:243-257`, `cityContent.test.ts:96-111` | closed |
| T-03-08 | Tampering | `isolate` (`physics/debug.ts`) | medium | mitigate | Defined only at `debug.ts:32`; no non-test importer of `physics/debug` (grep returns 0). Guard is a plan-time grep (see Recommendations) | closed |
| T-03-09 | Tampering | `placedProps` (`game/propsRuntime.ts`) | medium | mitigate | `city/chunks.ts:50-60` renumbers uid to sorted index; `uid === index` asserted at `physicsRest.test.ts:27-30` | closed |
| T-03-10 | Denial of service | Tower class (`stages.ts`) | medium | mitigate | `stages.ts:25` tower last (Abyss only); `stageTuning.test.ts:45-50`; `cityBuildings.test.ts:26-43` | closed |
| T-03-11 | Tampering | Instance colours (`scene/Props.tsx`) | low | mitigate | `city/variants.ts:11-12` tint index < count; `scene/propTint.ts:4-8`; tests `cityPlacement.test.ts:300-308`, `propTint.test.ts` | closed |
| T-03-12 | Denial of service | Rule table (`content/city.ts`) | medium | mitigate | `stageTuning.test.ts:64,85-88` holds city to 700-1100 props; `MAX_PARTS = 3` (`manifest.ts:90,130`) | closed |
| T-03-13 | Denial of service | Progression supply | medium | mitigate | `stageTuning.test.ts:85-113` per-quadrant supply and start-area smalls; `cityArchetypes.test.ts:19-32` | closed |
| T-03-14 | Tampering | `isIdleFar` (`physics/activeSet.ts`) | medium | mitigate | `activeSet.ts:42-47` never skips moving, awake or wobbling props; 0.5 margin; consumers `propBodies.ts:132`, `pitControl.ts:91`; tests `physicsActiveSet.test.ts:50-92` | closed |
| T-03-15 | Denial of service | Per-frame loops | medium | mitigate | `physicsBudget.test.ts:11-14,63-79` bounds awake, visited, mean and p95 step at tiers 0, 2, 4 | closed |
| T-03-16 | Tampering | `resetPropBodies` (`physics/propReset.ts`) | medium | mitigate | Every mutation sets `touched` (`propBodies.ts:96,146,168`, `pitControl.ts:77`, `wobble.ts:17`); `propReset.ts:33`; tests `reset.test.ts:43-50,110-130` | closed |
| T-03-17 | Denial of service | `updateVisibleChunks` (`scene/propCulling.ts`) | medium | mitigate | `CHUNK_PAD` derived from largest circumscribed radius (`propCulling.ts:13`), cap then `CAMERA_SLACK` (`:41-46`); displaced and pit props always drawn (WR-01 fix); tests `propCulling.test.ts:79-118` | closed |
| T-03-18 | Information disclosure | `PhysicsReadout` (`App.tsx`) | low | mitigate | `App.tsx:23` renders only under `import.meta.env.DEV`; production bundle has 0 occurrences of `physics step` | closed |
| T-03-19 | Denial of service | Camera (`scene/CameraRig.tsx`) | medium | mitigate | `CAMERA_NEAR = 1`, `CAMERA_FAR = 300` (`cameraConfig.ts:60-61`); `viewDepthSpan` (`:71-81`); tests `cameraConfig.test.ts:91-132`; lip `renderOrder` 10, `depthTest={false}` (`Hole.tsx:15-36`) | closed |
| T-03-SC | Tampering | npm installs | low | accept | No `package.json` or lockfile change in the phase diff (AR-03-01) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-03-01 | T-03-SC | No plan adds a dependency; `mergeGeometries` ships inside the pinned `three` package | plan-time threat model (autopilot run) | 2026-12-15 |

---

## Unregistered Flags

None. All SUMMARY threat flags are "None" or map to a registered T-03 ID. A scan of the Phase 3 diff for `fetch`, `XMLHttpRequest`, `WebSocket`, storage, cookies, `eval`, `new Function`, `innerHTML`, `postMessage`, dynamic `import()`, `process.env` and globals found nothing new in non-test code.

### Recommendations (informational, non-blocking)

- T-03-08: add a source-walk test (like `physicsLoader.test.ts`) asserting no production import of `physics/debug`.
- T-03-05: add a startup check if manifest rows ever come from outside the repo.
- `scene/Props.tsx:35,50`: an archetype with `tints: []` would yield null from `tintFor`; no current row does.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 20 | 20 | 0 | gsd-security-auditor (grep-depth, ASVS 1; `pnpm test` pass, production bundle grep) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: secured` set in frontmatter

**Approval:** secured 2026-12-15
