import { describe, expect, it } from 'vitest';
import type { Slot } from '../models/slots';
import { loadOrder, nearestByModel, PLAYER_SPAWN } from '../models/order';
import { SLOTS, slotModelIds } from '../models/slots';
import { MODELS } from '../content/models';

const slot = (modelId: string | null, points: [number, number][]): Slot =>
  ({ key: String(modelId), def: {} as Slot['def'], modelId, props: points.map(([x, z]) => ({ pos: { x, z } })) as unknown as Slot['props'] });

describe('nearestByModel', () => {
  it('takes the smallest distance over every prop of a model, across slots', () => {
    const slots = [slot('a', [[3, 4], [30, 40]]), slot('a', [[0, 2]]), slot('b', [[6, 8]]), slot(null, [[0, 0]])];
    const map = nearestByModel(slots, PLAYER_SPAWN);
    expect(map.get('a')).toBe(2);
    expect(map.get('b')).toBe(10);
    expect(map.has('null')).toBe(false);
  });

  it('gives a model with no props Infinity', () => {
    expect(nearestByModel([slot('a', [])], PLAYER_SPAWN).get('a')).toBe(Infinity);
  });

  it('measures from the given spawn', () => {
    expect(nearestByModel([slot('a', [[5, 5]])], { x: 5, z: 2 }).get('a')).toBe(3);
  });
});

describe('loadOrder', () => {
  const entries = [
    { id: 'far', class: 'small' as const },
    { id: 'big', class: 'large' as const },
    { id: 'small', class: 'small' as const },
    { id: 'lost', class: 'small' as const },
  ];

  it('sorts by distance, then class rank, then index order', () => {
    const nearest = new Map([['far', 50], ['big', 5], ['small', 5]]);
    expect(loadOrder(entries, nearest)).toEqual(['small', 'big', 'far', 'lost']);
  });

  it('keeps index order for a full tie and puts Infinity last without NaN trouble', () => {
    const tie = [{ id: 'x', class: 'tower' as const }, { id: 'y', class: 'tower' as const }];
    expect(loadOrder(tie, new Map())).toEqual(['x', 'y']);
  });

  it('contains every slot model id exactly once on the real city', () => {
    const wanted = new Set(slotModelIds());
    const ids = loadOrder(MODELS.filter((m) => wanted.has(m.id)), nearestByModel(SLOTS, PLAYER_SPAWN));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ids)).toEqual(wanted);
  });
});
