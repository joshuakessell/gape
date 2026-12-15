import { DEFAULT_RIVAL_CONFIG, OPENING_GRACE } from '@gape/shared';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { rivals } from '../game/holes';
import { round, startRound, toTitle } from '../game/session';
import { holeState } from '../holeState';
import { setGraceSeconds, setRivalConfig } from '../game/rivalTuning';
import { bootPhysics } from './physicsKit';

// AI-04 / SC4: aggression is one of the tunable knobs and the next round reflects it end to end.
const DT = 1 / 60;
const config = (over: Partial<typeof DEFAULT_RIVAL_CONFIG>) => ({ ...DEFAULT_RIVAL_CONFIG, ...over });

beforeAll(bootPhysics);
afterEach(() => {
  round.state = { ...round.state, status: 'ended' };
  toTitle();
  setRivalConfig(config({ count: 0 }));
  setGraceSeconds(OPENING_GRACE);
});

// A big rival 14 units from a rich, small, motionless player; after 40 frames the closing distance shows
// whether it hunted the player (the player's score makes the hunt worth more than any prop).
function closing(): number {
  startRound();
  holeState.growth = { ...holeState.growth, score: 4000 };
  const r = rivals[0]!;
  r.pos = { x: holeState.pos.x + 14, z: holeState.pos.z };
  r.growth = { radius: 2.7, tier: 2, score: 0 };
  for (let i = 0; i < 40; i++) stepGame(DT);
  return 14 - Math.hypot(r.pos.x - holeState.pos.x, r.pos.z - holeState.pos.z);
}

describe('rival aggression', () => {
  it('a high aggression hunts the player and zero aggression does not, from the next round', () => {
    setGraceSeconds(0);
    setRivalConfig(config({ count: 1, aggression: 0, speed: 1 }));
    const passive = closing();
    round.state = { ...round.state, status: 'ended' };
    toTitle();
    setRivalConfig(config({ count: 1, aggression: 1, speed: 1 }));
    const hunter = closing();
    expect(hunter).toBeGreaterThan(passive + 2);
    expect(hunter).toBeGreaterThan(7);
  });

  it('changing aggression mid-round waits for the next round', () => {
    setGraceSeconds(0);
    setRivalConfig(config({ count: 1, aggression: 0 }));
    startRound();
    holeState.growth = { ...holeState.growth, score: 4000 };
    setRivalConfig(config({ count: 1, aggression: 1 }));
    const r = rivals[0]!;
    r.pos = { x: holeState.pos.x + 14, z: holeState.pos.z };
    r.growth = { radius: 2.7, tier: 2, score: 0 };
    for (let i = 0; i < 40; i++) stepGame(DT);
    expect(14 - Math.hypot(r.pos.x - holeState.pos.x, r.pos.z - holeState.pos.z)).toBeLessThan(7);
  });
});
