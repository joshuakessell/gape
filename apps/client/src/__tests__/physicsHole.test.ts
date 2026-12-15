import { beforeAll, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { placedProps, propPhases } from '../game/propsRuntime';
import { resetGame, startRound } from '../game/session';
import { getHud } from '../game/store';
import { holeState } from '../holeState';
import { MANIFEST } from '../content/manifest';
import { physicsStats } from '../physics/world';
import { bootPhysics, byIsolation, frames } from './physicsKit';

const points = (defId: string): number => MANIFEST.props.find((d) => d.id === defId)!.points;

beforeAll(bootPhysics);

describe('physics hole', () => {
  it('boots with every body enabled and asleep', () => {
    expect(physicsStats()).toMatchObject({ ready: true, bodies: 260, enabled: 260, awake: 0 });
  });

  it('pebble over the opening falls in and scores exactly once', () => {
    const pebble = byIsolation('pebble')[0]!;
    const view = { x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 4 };
    let total = 0;
    let sawPit = false;
    for (let i = 0; i < 180 && propPhases.get(pebble.uid) !== 'gone'; i++) {
      total += frames(1, view);
      sawPit ||= propPhases.get(pebble.uid) === 'pit';
    }
    expect(sawPit).toBe(true);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(total).toBe(points('pebble'));
    expect(frames(30, view)).toBe(0);
  });

  it('stepGame raises the HUD score by the pebble points', () => {
    const pebble = byIsolation('pebble')[1]!;
    resetGame();
    startRound();
    holeState.pos = { ...pebble.pos };
    holeState.growth = { ...holeState.growth, radius: 1.5, tier: 4 };
    const before = holeState.growth.score;
    for (let i = 0; i < 180 && propPhases.get(pebble.uid) !== 'gone'; i++) stepGame(1 / 60);
    expect(propPhases.get(pebble.uid)).toBe('gone');
    expect(holeState.growth.score).toBe(before + points('pebble'));
    expect(getHud().score).toBe(before + points('pebble'));
    expect(placedProps).toHaveLength(260);
    resetGame();
  });
});
