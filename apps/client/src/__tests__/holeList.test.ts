import { MAX_HOLES } from '@gape/shared';
import { Color } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { allHoles, clearRivals, makeRival, rivalById, rivals, rosterVersion, setRivals, subscribeRoster } from '../game/holes';
import { resetStageFx, stageFx } from '../game/stageFx';
import { PLAYER_ID, holeState, resetHole } from '../holeState';
import { fillHoleList, makeHoleList } from '../scene/holeList';
import { RIM_COLOR, makeHoleUniforms, writeHoleUniforms } from '../scene/holeShader';

afterEach(() => {
  clearRivals();
  resetHole();
  resetStageFx();
});

const two = () => [makeRival(0, { x: 28, z: 28 }), makeRival(1, { x: -28, z: 28 })];

describe('hole registry', () => {
  it('holds the player first, then rivals in id order, named and coloured by index', () => {
    const before = rosterVersion();
    setRivals(two());
    const holes = allHoles();
    expect(holes.map((h) => h.id)).toEqual([PLAYER_ID, '1', '2']);
    expect(holes[0]).toBe(holeState);
    expect(rivals.map((r) => [r.name, r.color])).toEqual([['Rusty', '#ff9a33'], ['Gulp', '#2fe0ff']]);
    expect(rosterVersion()).toBeGreaterThan(before);
  });

  it('leaves only the player after clearRivals, and reuses the array until the roster changes', () => {
    setRivals(two());
    expect(allHoles()).toBe(allHoles());
    clearRivals();
    expect(allHoles()).toHaveLength(1);
  });

  it('finds a rival by id and notifies subscribers, until they unsubscribe', () => {
    let calls = 0;
    const off = subscribeRoster(() => (calls += 1));
    setRivals(two());
    expect(rivalById('2')?.name).toBe('Gulp');
    expect(rivalById(PLAYER_ID)).toBeUndefined();
    off();
    clearRivals();
    expect(calls).toBe(1);
  });

  it('makes the player hole 0 and alive, and a reset keeps it alive', () => {
    expect(holeState.id).toBe('0');
    expect(holeState.alive).toBe(true);
    holeState.alive = false;
    resetHole();
    expect(holeState.alive).toBe(true);
  });
});

describe('draw list', () => {
  const sized = () => {
    setRivals(two());
    holeState.growth = { ...holeState.growth, radius: 2.0 };
    const [a, b] = rivals;
    a!.growth = { ...a!.growth, radius: 2.7 };
    b!.growth = { ...b!.growth, radius: 1.5 };
  };

  it('sorts ascending by radius, with the player pulsing and rivals not', () => {
    sized();
    stageFx.pulse = 0.5;
    const list = makeHoleList();
    expect(fillHoleList(list)).toBe(3);
    expect(list.slice(0, 3).map((h) => h.id)).toEqual(['2', PLAYER_ID, '1']);
    expect(list.slice(0, 3).map((h) => h.pulse)).toEqual([0, 0.5, 0]);
    expect(list[1]?.rim.equals(new Color(RIM_COLOR))).toBe(true);
    expect(list[2]?.rim.equals(new Color('#ff9a33'))).toBe(true);
  });

  it('leaves out a hole that is not alive', () => {
    sized();
    const [first] = rivals;
    first!.alive = false;
    const list = makeHoleList();
    expect(fillHoleList(list)).toBe(2);
    expect(list.slice(0, 2).map((h) => h.id)).toEqual(['2', PLAYER_ID]);
  });

  it('breaks radius ties by id', () => {
    setRivals(two());
    const list = makeHoleList();
    fillHoleList(list);
    expect(list.slice(0, 3).map((h) => h.id)).toEqual([PLAYER_ID, '1', '2']);
  });

  it('never writes more than MAX_HOLES entries', () => {
    setRivals(Array.from({ length: 8 }, (_, i) => makeRival(i, { x: i, z: 0 })));
    const list = makeHoleList();
    expect(list).toHaveLength(MAX_HOLES);
    expect(fillHoleList(list)).toBe(MAX_HOLES);
  });
});

describe('hole uniforms', () => {
  it('starts with the player alone at the origin', () => {
    const u = makeHoleUniforms();
    expect(u.uHoleCount.value).toBe(1);
    expect(u.uHoles.value).toHaveLength(MAX_HOLES);
    expect(u.uHoles.value[0]?.toArray()).toEqual([0, 0, 1.5, 0]);
    expect(u.uHoleRims.value[0]?.equals(new Color(RIM_COLOR))).toBe(true);
    expect(u.uRimWiden.value).toBe(1);
    expect(makeHoleUniforms(true).uRimWiden.value).toBe(0);
  });

  it('writes the sorted list in place and sets the count', () => {
    setRivals(two());
    holeState.growth = { ...holeState.growth, radius: 2.0 };
    const [a, b] = rivals;
    a!.growth = { ...a!.growth, radius: 2.7 };
    b!.growth = { ...b!.growth, radius: 1.5 };
    const list = makeHoleList();
    const u = makeHoleUniforms();
    const holes = u.uHoles.value;
    writeHoleUniforms(u, list, fillHoleList(list));
    expect(u.uHoles.value).toBe(holes);
    expect(u.uHoleCount.value).toBe(3);
    expect(u.uHoles.value[0]?.toArray()).toEqual([-28, 28, 1.5, 0]);
    expect(u.uHoleRims.value[2]?.equals(new Color('#ff9a33'))).toBe(true);
  });

  it('clamps an oversized count so the arrays are never overrun', () => {
    const list = makeHoleList();
    const u = makeHoleUniforms();
    writeHoleUniforms(u, list, 99);
    expect(u.uHoleCount.value).toBe(MAX_HOLES);
    writeHoleUniforms(u, list, -3);
    expect(u.uHoleCount.value).toBe(0);
  });
});
