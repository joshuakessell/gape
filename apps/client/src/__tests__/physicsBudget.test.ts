// PHY-03: with the whole city loaded the per-frame physics work follows the hole, not the city.
// The awake and visited counts are deterministic and cannot flake; the time ceilings are loose
// (several times the desktop measurement) and only catch an accidental quadratic loop or allocation storm.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { placedProps } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { speedForRadius } from '../holeState';
import { lastVisited, setActiveSetEnabled } from '../physics/activeSet';
import { physicsStats, physicsTiming, stepPhysics } from '../physics/world';
import { AWAY, bootPhysics, frames } from './physicsKit';

const DT = 1 / 60;
const SWEEP_END_X = 50;
const MAX_AWAKE = 150;
const MAX_VISITED = 200;
const MEAN_MS = 4;
const P95_MS = 10;
const INIT_MS = 1500;
const TIERS = [
  { tier: 0, radius: 1.5 },
  { tier: 2, radius: 2.7 },
  { tier: 4, radius: 5.2 },
];

beforeAll(bootPhysics);
afterEach(() => setActiveSetEnabled(true));

interface SweepResult {
  maxAwake: number;
  maxVisited: number;
  meanMs: number;
  p95Ms: number;
}

// Drive the hole along the central road (z = 0), timing each stepPhysics call.
function sweep(tier: number, radius: number): SweepResult {
  resetGame();
  frames(60, AWAY); // warm-up: the first frames pay JIT and wasm costs
  const times: number[] = [];
  let maxAwake = 0;
  let maxVisited = 0;
  const perFrame = speedForRadius(radius) * DT;
  for (let x = 0; x <= SWEEP_END_X; x += perFrame) {
    const began = performance.now();
    stepPhysics([{ id: 0, x, z: 0, radius, tier, dt: DT }]);
    times.push(performance.now() - began);
    maxAwake = Math.max(maxAwake, physicsStats().awake);
    maxVisited = Math.max(maxVisited, lastVisited());
  }
  times.sort((a, b) => a - b);
  const meanMs = times.reduce((sum, t) => sum + t, 0) / times.length;
  return { maxAwake, maxVisited, meanMs, p95Ms: times[Math.floor(times.length * 0.95)]! };
}

describe('physics budget on the full city', () => {
  it('has every body, asleep, at boot and after idle frames', () => {
    resetGame();
    expect(physicsStats()).toMatchObject({ ready: true, bodies: placedProps.length, enabled: placedProps.length, awake: 0 });
    frames(120, AWAY);
    expect(physicsStats().awake).toBe(0);
    expect(lastVisited()).toBe(0);
    expect(physicsTiming().initMs).toBeLessThanOrEqual(INIT_MS);
  });

  it.each(TIERS)('keeps awake, visited and step time in budget sweeping at tier $tier', ({ tier, radius }) => {
    const r = sweep(tier, radius);
    expect(r.maxAwake).toBeLessThanOrEqual(MAX_AWAKE);
    expect(r.maxVisited).toBeLessThanOrEqual(MAX_VISITED);
    expect(r.maxVisited).toBeLessThan(placedProps.length / 4);
    expect(r.meanMs).toBeLessThanOrEqual(MEAN_MS);
    expect(r.p95Ms).toBeLessThanOrEqual(P95_MS);
  }, 30_000);

  it('visits every live prop when the skip is off, so the counter measures the gate', () => {
    resetGame();
    setActiveSetEnabled(false);
    frames(1, AWAY);
    expect(lastVisited()).toBe(placedProps.length);
    setActiveSetEnabled(true);
    frames(1, AWAY);
    expect(lastVisited()).toBe(0);
  });
});
