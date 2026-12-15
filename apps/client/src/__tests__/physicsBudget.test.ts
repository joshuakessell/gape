// PHY-03: with the whole city loaded the per-frame physics work follows the hole, not the city.
// The awake and visited counts are deterministic and cannot flake; the time ceilings are loose
// (several times the desktop measurement) and only catch an accidental quadratic loop or allocation storm.
// Wall-clock time is noisy on a loaded machine (a GC pause or another test worker lands inside a few frames), so a
// time ceiling is judged on the best of a few identical sweeps: a real regression is slow in every one of them,
// a stray stall is slow in one.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { placedProps } from '../game/propsRuntime';
import { resetGame } from '../game/session';
import { PLAY_BOUNDS, speedForRadius } from '../holeState';
import { lastVisited, setActiveSetEnabled } from '../physics/activeSet';
import type { HoleView } from '../physics/propBodies';
import { setHoleRings } from '../physics/rings';
import { physicsStats, physicsTiming, stepPhysics } from '../physics/world';
import { AWAY, bootPhysics, frames } from './physicsKit';

const DT = 1 / 60;
const SWEEP_END_X = 50;
const MAX_AWAKE = 150;
const MAX_VISITED = 200;
const MEAN_MS = 4;
const P95_MS = 10;
const INIT_MS = 1500;
const RIVAL_RADIUS = 2.7;
const RIVAL_POINTS = [
  [28, 28],
  [-28, 28],
  [-28, -28],
  [28, -28],
  [0, 28],
  [0, -28],
] as const;
const TIERS = [
  { tier: 0, radius: 1.5 },
  { tier: 2, radius: 2.7 },
  { tier: 4, radius: 5.2 },
];

beforeAll(bootPhysics);
afterEach(() => setActiveSetEnabled(true));

const ATTEMPTS = 3;

interface SweepResult {
  maxAwake: number;
  maxVisited: number;
  meanMs: number;
  p95Ms: number;
}

/** Repeat a deterministic sweep until its time is in budget (at most ATTEMPTS); counts take the max, times the best run. */
function bestOf(run: () => SweepResult): SweepResult {
  let best = run();
  for (let attempt = 1; attempt < ATTEMPTS && (best.meanMs > MEAN_MS || best.p95Ms > P95_MS); attempt++) {
    const next = run();
    best = {
      maxAwake: Math.max(best.maxAwake, next.maxAwake),
      maxVisited: Math.max(best.maxVisited, next.maxVisited),
      meanMs: Math.min(best.meanMs, next.meanMs),
      p95Ms: Math.min(best.p95Ms, next.p95Ms),
    };
  }
  return best;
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

interface RivalView extends HoleView {
  dir: number;
}

// Rival views at fixed points: odd ids stay parked, even ids move along x at their own z.
function rivalViews(count: number): RivalView[] {
  return RIVAL_POINTS.slice(0, count).map(([x, z], i) => ({ id: i + 1, x, z, radius: RIVAL_RADIUS, tier: 2, dt: DT, dir: 1 }));
}

// Move the moving rivals one frame along their road, reversing at the playable edge.
function moveRivals(views: readonly RivalView[]): void {
  const step = speedForRadius(RIVAL_RADIUS) * DT;
  const edge = PLAY_BOUNDS.halfW - RIVAL_RADIUS;
  for (const v of views) {
    if (v.id % 2 === 1) continue;
    if (Math.abs(v.x + v.dir * step) > edge) v.dir = -v.dir;
    v.x += v.dir * step;
  }
}

// The central-road sweep with rival views beside the player; every view goes to one stepPhysics call.
function sweepWithRivals(rivals: number): SweepResult {
  resetGame();
  const player = { id: 0, x: 0, z: 0, radius: RIVAL_RADIUS, tier: 2, dt: DT };
  const others = rivalViews(rivals);
  const all = [player, ...others];
  setHoleRings(all.map(({ id, x, z, radius }) => ({ id, x, z, radius })));
  for (let i = 0; i < 60; i++) stepPhysics(all); // warm-up
  const times: number[] = [];
  const peak = { awake: 0, visited: 0 };
  for (player.x = 0; player.x <= SWEEP_END_X; player.x += speedForRadius(RIVAL_RADIUS) * DT) {
    moveRivals(others);
    const began = performance.now();
    stepPhysics(all);
    times.push(performance.now() - began);
    peak.awake = Math.max(peak.awake, physicsStats().awake);
    peak.visited = Math.max(peak.visited, lastVisited());
  }
  times.sort((x, y) => x - y);
  const meanMs = times.reduce((sum, t) => sum + t, 0) / times.length;
  return { maxAwake: peak.awake, maxVisited: peak.visited, meanMs, p95Ms: times[Math.floor(times.length * 0.95)]! };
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
    const r = bestOf(() => sweep(tier, radius));
    expect(r.maxAwake).toBeLessThanOrEqual(MAX_AWAKE);
    expect(r.maxVisited).toBeLessThanOrEqual(MAX_VISITED);
    expect(r.maxVisited).toBeLessThan(placedProps.length / 4);
    expect(r.meanMs).toBeLessThanOrEqual(MEAN_MS);
    expect(r.p95Ms).toBeLessThanOrEqual(P95_MS);
  }, 60_000);

  it.each([3, 6])('keeps the budget with %i rival views, parked and moving, beside the sweeping player', (rivals) => {
    const r = bestOf(() => sweepWithRivals(rivals));
    const half = placedProps.length / 2;
    expect(r.maxAwake).toBeLessThanOrEqual(Math.min(MAX_AWAKE * (1 + rivals), half));
    expect(r.maxVisited).toBeLessThanOrEqual(Math.min(MAX_VISITED * (1 + rivals), half));
    expect(r.maxVisited).toBeLessThan(half);
    expect(r.meanMs).toBeLessThanOrEqual(MEAN_MS);
    expect(r.p95Ms).toBeLessThanOrEqual(P95_MS);
  }, 60_000);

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
