import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BufferGeometry, Material, Texture } from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MODELS } from '../content/models';
import { stepGame } from '../game/gameLoop';
import { getHud } from '../game/store';
import { resetGame, round, startRound, toTitle } from '../game/session';
import { buildModel } from '../models/build';
import { markReady, readyModel } from '../models/store';
import { bootPhysics } from './physicsKit';
import { parseGlb } from './glbStub';

const DT = 1 / 32;
const MODELS_DIR = join(__dirname, '..', '..', 'public', 'models');

beforeAll(bootPhysics);
afterAll(() => vi.restoreAllMocks());

async function readyModelOf(id: string) {
  const entry = MODELS.find((m) => m.id === id)!;
  const loaded = buildModel((await parseGlb(readFileSync(join(MODELS_DIR, entry.file)))).scene, entry);
  markReady(loaded);
  return { entry, loaded };
}

function stepUntilResults(): void {
  for (let i = 0; i < 4000 && getHud().screen !== 'results'; i++) stepGame(DT);
  expect(getHud().screen).toBe('results');
}

describe('GPU resources across rounds', () => {
  it('Play Again and Back to Title dispose and reload nothing and keep the identical views', async () => {
    const [a, b] = [await readyModelOf('medium-tree'), await readyModelOf('sedan')];
    const defs = [a, b].map(({ entry, loaded }) => [entry.archetype, entry.id, loaded] as const);
    const before = defs.map(([def, id]) => readyModel(def, id));
    expect(before.every((v) => v !== null)).toBe(true);

    const spies = [BufferGeometry, Material, Texture].map((type) => vi.spyOn(type.prototype, 'dispose'));
    resetGame();
    startRound();
    for (let i = 0; i < 20; i++) stepGame(DT);
    round.state = { ...round.state, timeLeft: 1 };
    stepUntilResults();
    startRound(); // Results: Play Again
    for (let i = 0; i < 20; i++) stepGame(DT);
    round.state = { ...round.state, timeLeft: 1 };
    stepUntilResults();
    toTitle(); // Results: Back to Title
    startRound();

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    defs.forEach(([def, id, loaded], i) => {
      expect(readyModel(def, id)).toBe(before[i]);
      expect(before[i]!.geometry).toBe(loaded.geometries.get(def));
      expect(before[i]!.material).toBe(loaded.material);
    });
  }, 30_000);
});
