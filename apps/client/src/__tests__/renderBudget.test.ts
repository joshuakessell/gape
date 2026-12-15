import { describe, expect, it } from 'vitest';
import { STAGES } from '@gape/shared';
import { modelById } from '../content/models';
import { PLAY_BOUNDS } from '../holeState';
import { SLOTS, type Slot } from '../models/slots';
import { cullState, updateVisibleChunks, visibleSlice } from '../scene/propCulling';
import { geometryFor } from '../scene/propGeometry';
import { cameraAt } from './cameraKit';

// The MOB-03 render budget over the real culling and the committed model index. Every model is assumed loaded
// (the worst case: a slot with a model draws its model's triangles, never the cheaper primitive).
const MAX_TRIANGLES = 450_000;
const MAX_TRIANGLES_FIRST_STAGE = 200_000;
const MAX_DRAW_CALLS = 70;
const GRID = 6;
const CANVASES = [
  { name: '390x844', w: 390, h: 844 },
  { name: '844x390', w: 844, h: 390 },
] as const;

function primitiveTriangles(slot: Slot): number {
  const g = geometryFor(slot.def);
  const tris = (g.index?.count ?? g.getAttribute('position').count) / 3;
  g.dispose();
  return tris;
}

/** Triangles one instance of the slot draws: its model's, or its archetype's primitive when it has no model. */
function slotTriangles(slot: Slot): number {
  const model = slot.modelId === null ? undefined : modelById(slot.modelId);
  return model ? model.tris : primitiveTriangles(slot);
}

const TRIANGLES = SLOTS.map(slotTriangles);

interface Cost {
  triangles: number;
  drawCalls: number;
}

const shown: Parameters<typeof visibleSlice>[1][] = SLOTS.map(() => []);

/** Visible prop cost for the current culling mask: one draw call per slot with any visible prop. */
function costNow(): Cost {
  const cost = { triangles: 0, drawCalls: 0 };
  SLOTS.forEach((slot, i) => {
    const n = visibleSlice(slot.props, shown[i]).length;
    if (n === 0) return;
    cost.drawCalls += 1;
    cost.triangles += n * TRIANGLES[i]!;
  });
  return cost;
}

function gridPositions(): { x: number; z: number }[] {
  const { halfW, halfH } = PLAY_BOUNDS;
  const out: { x: number; z: number }[] = [];
  for (let x = -halfW; x <= halfW; x += GRID) {
    for (let z = -halfH; z <= halfH; z += GRID) out.push({ x, z });
  }
  return out;
}

interface Worst extends Cost {
  where: string;
  mean: number;
  samples: number;
}

const newWorst = (): Worst => ({ triangles: 0, drawCalls: 0, where: '', mean: 0, samples: 0 });

/** Fold one hole position's cost into the running worst cases and the triangle sum. */
function record(result: { triangles: Worst; drawCalls: Worst }, cost: Cost, where: string): void {
  if (cost.triangles > result.triangles.triangles) Object.assign(result.triangles, { ...cost, where });
  if (cost.drawCalls > result.drawCalls.drawCalls) Object.assign(result.drawCalls, { ...cost, where });
  result.triangles.mean += cost.triangles;
  result.triangles.samples += 1;
}

function sweepStage(stage: number): { triangles: Worst; drawCalls: Worst } {
  const radius = STAGES[stage]!.radius;
  const result = { triangles: newWorst(), drawCalls: newWorst() };
  const cases = CANVASES.flatMap((canvas) => gridPositions().map((pos) => ({ canvas, pos })));
  for (const { canvas, pos } of cases) {
    updateVisibleChunks(cameraAt(pos, radius, canvas));
    record(result, costNow(), `stage ${stage + 1} (${radius}) hole (${pos.x}, ${pos.z}) canvas ${canvas.name}`);
  }
  cullState.mask.fill(1);
  result.triangles.mean /= result.triangles.samples;
  return result;
}

describe('render budget over the real culling', () => {
  const positions = gridPositions();
  const sweeps = STAGES.map((_, stage) => sweepStage(stage));

  it('sweeps a real grid, not an empty one', () => {
    expect(positions.length).toBeGreaterThan(100);
    sweeps.forEach((s, stage) => {
      expect(s.drawCalls.drawCalls, `stage ${stage + 1} draw calls`).toBeGreaterThan(0);
      expect(s.triangles.samples).toBe(positions.length * CANVASES.length);
    });
  });

  it.each(STAGES.map((_, stage) => stage))('keeps stage index %i under the triangle and draw-call budget everywhere', (stage) => {
    const { triangles, drawCalls } = sweeps[stage]!;
    const limit = stage === 0 ? MAX_TRIANGLES_FIRST_STAGE : MAX_TRIANGLES;
    expect(triangles.triangles, `triangles at ${triangles.where}`).toBeLessThanOrEqual(limit);
    expect(triangles.triangles, `triangles at ${triangles.where}`).toBeLessThanOrEqual(MAX_TRIANGLES);
    expect(drawCalls.drawCalls, `draw calls at ${drawCalls.where}`).toBeLessThanOrEqual(MAX_DRAW_CALLS);
  });

  it('restores the all-visible mask after the sweep', () => {
    expect(cullState.mask.every((v) => v === 1)).toBe(true);
  });

  it('prints the per-stage mean and max only when MODEL_REPORT is 1', () => {
    if (process.env.MODEL_REPORT !== '1') return;
    const lines = sweeps.map(
      (s, i) =>
        `stage ${i + 1}: triangles mean ${Math.round(s.triangles.mean)} max ${s.triangles.triangles} (${s.triangles.where}), draw calls max ${s.drawCalls.drawCalls} (${s.drawCalls.where})`,
    );
    console.info(['Render budget (every model loaded)', ...lines].join('\n'));
  });
});
