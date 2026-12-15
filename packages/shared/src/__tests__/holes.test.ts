import { describe, expect, it } from 'vitest';
import { applyEaten } from '../growth.js';
import { type HoleCore, placeOf, resolveHoleSwallows, swallowGain, swallowsHole } from '../holes.js';

const hole = (id: string, x: number, radius: number, score = 0, alive = true): HoleCore => ({
  id,
  pos: { x, z: 0 },
  growth: { radius, score, tier: 0 },
  alive,
});

describe('swallowsHole', () => {
  it('swallows on the boundary and not past it', () => {
    expect(swallowsHole(hole('a', 0, 2.7), hole('b', 1.2, 1.5))).toBe(true);
    expect(swallowsHole(hole('a', 0, 2.7), hole('b', 1.21, 1.5))).toBe(false);
  });

  it('never lets equal radii swallow each other', () => {
    expect(swallowsHole(hole('a', 0, 2), hole('b', 0, 2))).toBe(false);
  });

  it('ignores dead holes on either side', () => {
    expect(swallowsHole(hole('a', 0, 2.7, 0, false), hole('b', 0, 1.5))).toBe(false);
    expect(swallowsHole(hole('a', 0, 2.7), hole('b', 0, 1.5, 0, false))).toBe(false);
  });
});

describe('swallowGain', () => {
  it('is half the score rounded plus the bonus', () => {
    expect(swallowGain(0)).toBe(10);
    expect(swallowGain(7)).toBe(14);
    expect(swallowGain(40)).toBe(30);
  });
});

describe('resolveHoleSwallows', () => {
  it('resolves one pair into one event', () => {
    const holes = [hole('big', 0, 2.7, 50), hole('small', 0.5, 1.5, 20)];
    expect(resolveHoleSwallows(holes)).toEqual([{ killer: 'big', victim: 'small', gain: 20 }]);
  });

  it('gives no events for far apart or equal holes', () => {
    expect(resolveHoleSwallows([hole('a', 0, 2.7), hole('b', 50, 1.5)])).toEqual([]);
    expect(resolveHoleSwallows([hole('a', 0, 2), hole('b', 0, 2)])).toEqual([]);
    expect(resolveHoleSwallows([])).toEqual([]);
  });

  it('does not mutate its input', () => {
    const holes = [hole('big', 0, 2.7, 50), hole('small', 0, 1.5, 20)];
    const copy = structuredClone(holes);
    resolveHoleSwallows(holes);
    expect(holes).toEqual(copy);
  });

  it('passes a nested chain upward, whatever the input order', () => {
    const a = hole('a', 0, 5.2, 200);
    const b = hole('b', 0, 2.7, 50);
    const c = hole('c', 0, 1.5, 4);
    const expected = [
      { killer: 'b', victim: 'c', gain: 12 },
      { killer: 'a', victim: 'b', gain: 41 },
    ];
    expect(resolveHoleSwallows([a, b, c])).toEqual(expected);
    expect(resolveHoleSwallows([c, a, b])).toEqual(expected);
    expect(resolveHoleSwallows([b, c, a])).toEqual(expected);
  });

  it('resolves independent pairs and skips dead holes', () => {
    const holes = [
      hole('a', 0, 2.7),
      hole('b', 0, 1.5),
      hole('c', 100, 2.7),
      hole('d', 100, 1.5),
      hole('dead', 0, 5.2, 0, false),
      hole('ghost', 100, 1.0, 0, false),
    ];
    const events = resolveHoleSwallows(holes);
    expect(events.map((e) => `${e.killer}>${e.victim}`).sort()).toEqual(['a>b', 'c>d']);
  });

  it('never counts a protected hole as swallowed: no event, no phantom gain, no wrong killer', () => {
    // r1 holds the player, r2 holds r1, all stacked: without protection r2 would be paid for the player's score.
    const holes = [hole('p', 0, 1.5, 40), hole('r1', 0, 2.7, 50), hole('r2', 0, 5.2, 200)];
    const protectedIds = new Set(['p']);
    expect(resolveHoleSwallows(holes, protectedIds)).toEqual([{ killer: 'r2', victim: 'r1', gain: 35 }]);
    expect(resolveHoleSwallows(holes).map((e) => e.victim)).toEqual(['p', 'r1']);
  });

  it('lets a protected hole still swallow others', () => {
    const holes = [hole('p', 0, 2.7, 40), hole('r', 0, 1.5, 10)];
    expect(resolveHoleSwallows(holes, new Set(['p']))).toEqual([{ killer: 'p', victim: 'r', gain: 15 }]);
  });

  it('lets a gain raise the swallower through the stage rule', () => {
    const [event] = resolveHoleSwallows([hole('big', 0, 2.0, 80), hole('small', 0, 1.5, 8)]);
    const grown = applyEaten({ radius: 2.0, score: 80, tier: 1 }, event?.gain ?? 0);
    expect(grown).toMatchObject({ score: 94, tier: 2 });
  });
});

describe('placeOf', () => {
  const field = [
    hole('player', 0, 2, 40),
    hole('r1', 0, 2, 55),
    hole('r2', 0, 2, 40),
    hole('r3', 0, 2, 12, false),
  ];

  it('ranks by score with ties sharing the better place', () => {
    expect(placeOf(field, 'player')).toEqual({ rank: 2, total: 4 });
    expect(placeOf(field, 'r2')).toEqual({ rank: 2, total: 4 });
    expect(placeOf(field, 'r1')).toEqual({ rank: 1, total: 4 });
    expect(placeOf(field, 'r3')).toEqual({ rank: 4, total: 4 });
  });

  it('gives rank 1 of the list length for an unknown id', () => {
    expect(placeOf(field, 'nobody')).toEqual({ rank: 1, total: 4 });
  });
});
