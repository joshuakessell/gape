import { afterEach, describe, expect, it } from 'vitest';
import { stepGame } from '../game/gameLoop';
import { resetGame, startRound } from '../game/session';
import { holeState } from '../holeState';
import { clearStick, setStickFromDrag, stick } from '../input/stickState';

const R = Math.SQRT1_2;

afterEach(() => clearStick());

describe('stick state', () => {
  it('maps an upward drag to the up-screen ground direction', () => {
    expect(setStickFromDrag(0, -40)).toEqual({ x: 0, z: -40 });
    expect(stick.dir.x).toBeCloseTo(-R, 3);
    expect(stick.dir.z).toBeCloseTo(-R, 3);
  });

  it('stays still inside the dead zone', () => {
    expect(setStickFromDrag(5, 0)).toEqual({ x: 5, z: 0 });
    expect(stick.dir).toEqual({ x: 0, z: 0 });
  });

  it('caps knob travel and still steers', () => {
    expect(setStickFromDrag(100, 0)).toEqual({ x: 56, z: 0 });
    expect(stick.dir.x).toBeCloseTo(R, 3);
    expect(stick.dir.z).toBeCloseTo(-R, 3);
  });

  it('clears to zero', () => {
    setStickFromDrag(0, -40);
    clearStick();
    expect(stick.dir).toEqual({ x: 0, z: 0 });
  });

  it('moves the hole through the game loop', () => {
    resetGame();
    startRound();
    setStickFromDrag(0, -40);
    stepGame(1 / 32);
    expect(holeState.pos.x).toBeCloseTo(-0.265, 3);
    expect(holeState.pos.z).toBeCloseTo(-0.265, 3);
    resetGame();
  });
});
