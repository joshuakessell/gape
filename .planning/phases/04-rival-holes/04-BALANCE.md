# Phase 4: Rival Holes - Balance Pass

**Date:** 2026-12-15
**Trigger:** At the default tuning (3 rivals, aggression 0.5, speed 0.85) rivals reached 300-400 points in 30 s and swallowed the player within the first half-minute. A phone player could not keep up.

## Method

`apps/client/src/__tests__/balanceBot.ts` plays real rounds: real Rapier, real `stepGame`, the default rivals, and a greedy
"player bot" at full player speed. Every 0.25 s the bot picks one of the k nearest props it can swallow (k = 1 is the pure
greedy bot; k = 2, 3, 5 are sloppier players, picked with a seeded RNG) and walks to it. It never flees, so it is a strict
test of how long rivals leave a player alone. Scores of the bot and every rival are sampled at 15, 30, 45 and 60 s. A run
that ends early (bot swallowed) keeps its last scores for the later samples.

Pace ratio = median rival score / median bot score at a sample time, over all runs.
The runs share one process, so a run depends on the ones before it (a few physics details survive a round reset); the
sequence is fixed, so the numbers repeat exactly.

## Before / after

Eight bots (k = 1,1,2,2,3,3,5,5) against 3 rivals for the "before" and "after (8 bots)" rows; the regression test uses the
first six.

| | Before (speed 0.85, no grace) | After (speed 0.65, grace 25 s) |
|---|---|---|
| Bot swallowed before 25 s | 5 of 8 runs, earliest 15 s | 0 of 8 (hard rule) |
| Bot swallowed at all in 60 s | 5 of 8 | 1 of 8, at 30 s |
| Median rival score at 15 s | 119 | 85 |
| Median rival score at 30 s | 327 | 293 |
| Median rival score at 60 s | 327 (bots dead, rivals stop with the round) | 720 |
| Median bot score at 30 s | 194 (bots dead) | 401 |
| Pace ratio at 15 s | 1.14 | 0.77 |
| Pace ratio at 30 s | **1.69** | **0.73** |
| Best rival reaches stage 2 (90 pts) | yes | yes (median best rival 720 at 60 s, stage 4) |

Rival-only speed sweep with the grace in place (eight bots, 30 s pace ratio): speed 0.85 gives 1.08, 0.70 gives 1.17,
0.65 gives 0.73, 0.60 gives 0.68 with nobody ever swallowed in 60 s (too passive). The step between 0.70 and 0.65 is partly
chaos: one extra prop eaten or one lucky overlap moves a median, which is why the test bounds are loose.

The greedy bot is stronger than a phone player (full speed, perfect target choice, no stick lag), so a rival at roughly 0.75x
of it should feel like a competitive peer for a good player and clearly behind-or-level for a typical one.

## Chosen values

| Constant | File | Before | After | Why |
|---|---|---|---|---|
| `DEFAULT_RIVAL_CONFIG.speed` | `packages/shared/src/rivals.ts` | 0.85 | **0.65** | Pace lever: rivals graze at about three quarters of a greedy bot at 30 s. Still validated (0.1 to 1.25), still read at round start, DEV `?speed=` unchanged. |
| `OPENING_GRACE` | `packages/shared/src/rivalAi.ts` | none | **25 s** | Rivals do not hunt any hole before it (`decide` takes `elapsed`), and the player cannot be swallowed before it (`applyHoleSwallows` drops swallow events whose victim is the player). The second half is needed because a rival grazing the same prop as the player can drive over it by accident (seen at 9 s). |
| `count`, `aggression`, decision interval, sense radius, flee buffer, swallow bonus | | 3 / 0.5 / 0.2 s / 10+3r / 4 / 10 | unchanged | Not needed once speed and grace are in; keeping them keeps AI-04 semantics intact. |

Rival-versus-rival swallows are not affected by the grace (rivals are at the same stage at the start, so they rarely meet).

## Regression test

`apps/client/src/__tests__/rivalBalance.test.ts` (six bots, about 40 s, deterministic seeds) asserts at the default tuning:
no bot is swallowed before `OPENING_GRACE`; pace ratio within 0.5-1.3 at 15 s and 0.6-1.3 at 30 s; the median best
rival reaches stage 2 or more by 60 s. `BALANCE_REPORT=/tmp/bal.txt pnpm --filter @gape/client test rivalBalance` writes the
median table. Measured with the six bots: bot|rival medians 110|86 at 15 s, 401|295 at 30 s, 850|579 at 45 s, 1294|720 at
60 s; one bot swallowed at 30 s.

Existing tests changed: `rivals.test.ts` (default speed 0.65), `holeSwallow.test.ts` (player-swallow cases start past the
grace; new case for the protection), `rivalAi.test.ts` (inputs carry `elapsed`; new grace case).

## Observations (not changed here)

- Rounds are not bit-identical when replayed in one process (the first round after boot differs from the same setup replayed
  later). Something in the physics reset (not the rival state) carries a little history. It does not break any rule but is
  worth a look in Phase 5.
- The player is only protected, not warned: a rival sitting on the player during the grace simply does not eat it. A visible
  cue (for example a short shield tint on the player rim) is a possible UI follow-up.
