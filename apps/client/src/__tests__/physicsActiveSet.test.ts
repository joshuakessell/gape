// The active set skips props that cannot change; these tests prove the skip is sound and its edges hold.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { allPropsGone, markGone, placedProps, propPhases, remaining } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { speedForRadius } from '../holeState';
import { isIdleFar, isIdleFarAll, lastVisited, setActiveSetEnabled } from '../physics/activeSet';
import { kickProp, sleepBody } from '../physics/debug';
import { type HoleView, phaseDecision } from '../physics/propBodies';
import { physicsStats, propBodiesOrNull, stepPhysics } from '../physics/world';
import { wobbleT } from '../physics/wobble';
import { AWAY, bootPhysics, frames, framesMulti, isolated } from './physicsKit';

const DT = 1 / 60;
const TIERS = [
  { tier: 0, radius: 1.5 },
  { tier: 2, radius: 2.7 },
  { tier: 4, radius: 5.2 },
];

beforeAll(bootPhysics);
beforeEach(resetGame);

function skippedWrongly(view: HoleView): { skipped: number; wrong: number } {
  const props = propBodiesOrNull()!;
  let skipped = 0;
  let wrong = 0;
  for (let uid = 0; uid < placedProps.length; uid++) {
    if (propPhases.get(uid) === 'gone' || !isIdleFar(props, uid, view)) continue;
    skipped += 1;
    const d = phaseDecision(props, uid, view);
    if (d.next !== 'rest' || d.resists) wrong += 1;
  }
  return { skipped, wrong };
}

// Sweep the central road, checking each frame's skipped props against the full decision first.
function sweepChecked(tier: number, radius: number): { skipped: number; wrong: number } {
  const total = { skipped: 0, wrong: 0 };
  const perFrame = speedForRadius(radius) * DT;
  for (let x = 0; x <= 50; x += perFrame) {
    const view = { id: 0, x, z: 0, radius, tier, dt: DT };
    const r = skippedWrongly(view);
    total.skipped += r.skipped;
    total.wrong += r.wrong;
    stepPhysics([view]);
  }
  return total;
}

describe('soundness', () => {
  it.each(TIERS)('every prop skipped at tier $tier would have stayed at rest, not resisting', ({ tier, radius }) => {
    const r = sweepChecked(tier, radius);
    expect(r.skipped).toBeGreaterThan(placedProps.length);
    expect(r.wrong).toBe(0);
  }, 30_000);
});

// With several holes: every prop the all-holes skip would pass over must be at rest and not resisting under every one.
function skippedWronglyAll(views: readonly HoleView[]): { skipped: number; wrong: number } {
  const props = propBodiesOrNull()!;
  const total = { skipped: 0, wrong: 0 };
  for (let uid = 0; uid < placedProps.length; uid++) {
    if (propPhases.get(uid) === 'gone' || !isIdleFarAll(props, uid, views)) continue;
    total.skipped += 1;
    if (views.some((v) => phaseDecision(props, uid, v).next !== 'rest' || phaseDecision(props, uid, v).resists)) total.wrong += 1;
  }
  return total;
}

describe('soundness with several holes', () => {
  it.each(TIERS)('skips only props that stay at rest under every hole (player at tier $tier)', ({ tier, radius }) => {
    const spot = isolated('pebble');
    const perFrame = speedForRadius(radius) * DT;
    const total = { skipped: 0, wrong: 0, emptyFrames: 0 };
    for (let x = 0; x <= 50; x += perFrame) {
      const views = [
        { id: 0, x, z: 0, radius, tier, dt: DT },
        { id: 1, x: spot.pos.x, z: spot.pos.z, radius: 1.5, tier: 0, dt: DT },
        { id: 2, x, z: 28, radius: 2.7, tier: 2, dt: DT },
      ];
      const r = skippedWronglyAll(views);
      total.skipped += r.skipped;
      total.wrong += r.wrong;
      if (r.skipped === 0) total.emptyFrames += 1;
      stepPhysics(views);
    }
    expect(total.wrong).toBe(0);
    expect(total.emptyFrames).toBe(0);
    expect(total.skipped).toBeGreaterThan(placedProps.length);
  }, 30_000);
});

describe('edges', () => {
  it('always visits a pit prop until it is gone', () => {
    const pebble = isolated('pebble');
    const view = { x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 0 };
    let i = 0;
    for (; i < 300 && propPhases.get(pebble.uid) !== 'gone'; i++) {
      frames(1, view);
      expect(lastVisited()).toBeGreaterThanOrEqual(1);
    }
    expect(propPhases.get(pebble.uid)).toBe('gone');
  });

  it('keeps a resisting prop visited until its wobble clock resets', () => {
    const crate = isolated('crate');
    const under = { x: crate.pos.x, z: crate.pos.z, radius: 1.5, tier: 0 };
    frames(30, under);
    sleepBody(crate.uid);
    frames(1, under); // between kicks the sleeping crate stays asleep: awake 0 with a running clock
    expect(physicsStats().awake).toBe(0);
    expect(wobbleT[crate.uid]).toBeGreaterThan(0);
    frames(1, AWAY);
    expect(lastVisited()).toBeGreaterThanOrEqual(1);
    expect(wobbleT[crate.uid]).toBe(0);
    frames(1, AWAY);
    expect(lastVisited()).toBe(0);
  });

  it('visits a prop near only the second hole on every frame until it is gone', () => {
    const pebble = isolated('pebble');
    const second = { id: 1, x: pebble.pos.x, z: pebble.pos.z, radius: 1.5, tier: 0 };
    let i = 0;
    for (; i < 300 && propPhases.get(pebble.uid) !== 'gone'; i++) {
      framesMulti(1, [{ ...AWAY, id: 0 }, second]);
      expect(lastVisited()).toBeGreaterThanOrEqual(1);
    }
    expect(propPhases.get(pebble.uid)).toBe('gone');
  });

  it('visits every live prop with the skip off, however many holes there are', () => {
    setActiveSetEnabled(false);
    framesMulti(1, [{ ...AWAY, id: 0 }, { ...AWAY, id: 1, x: 30, z: 30 }]);
    expect(lastVisited()).toBe(placedProps.length);
    setActiveSetEnabled(true);
  });

  it('visits a far body that was woken from the next frame', () => {
    const crate = isolated('crate');
    expect(Math.hypot(crate.pos.x, crate.pos.z)).toBeGreaterThan(AWAY.radius + 0.5);
    frames(2, AWAY);
    expect(lastVisited()).toBe(0);
    kickProp(crate.uid, 1);
    frames(2, AWAY);
    expect(lastVisited()).toBeGreaterThanOrEqual(1);
  });
});

describe('remaining', () => {
  const live = (): number => [...propPhases.values()].filter((p) => p !== 'gone').length;

  it('matches the phases after a sweep, a double mark and a reset', () => {
    sweepChecked(4, 5.2);
    expect(remaining()).toBe(live());
    const uid = placedProps.findIndex((p) => propPhases.get(p.uid) !== 'gone');
    const before = remaining();
    markGone(uid);
    markGone(uid);
    expect(remaining()).toBe(before - 1);
    expect(remaining()).toBe(live());
    resetGame();
    expect(remaining()).toBe(placedProps.length);
  });

  it('reports every prop gone once each has been marked', () => {
    expect(allPropsGone()).toBe(false);
    for (const p of placedProps) markGone(p.uid);
    expect(remaining()).toBe(0);
    expect(allPropsGone()).toBe(true);
  });
});
