import { afterEach, describe, expect, it } from 'vitest';
import { OrthographicCamera, Vector3 } from 'three';
import { STAGES, circumscribedRadius, mulberry32, type CityProp } from '@gape/shared';
import { CITY } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { POSE_STRIDE, isDisplaced, poseState, poses, propPhases, propsByDef, resetProps } from '../game/propsRuntime';
import { CAMERA_FAR, CAMERA_NEAR, CAMERA_OFFSET, CAMERA_PULLBACK, zoomForViewport } from '../scene/cameraConfig';
import { CAMERA_SLACK, CHUNK_PAD, chunkBoxOf, cullState, drawStats, noteDrawn, updateVisibleChunks, visibleSlice } from '../scene/propCulling';


/** A camera built like drei's OrthographicCamera on a w x h canvas, following a hole at (x, z) at a radius. */
function cameraAt(hole: { x: number; z: number }, radius: number, canvas = { w: 390, h: 844 }): OrthographicCamera {
  const { x, z } = hole;
  const { w, h } = canvas;
  const cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, CAMERA_NEAR, CAMERA_FAR);
  cam.zoom = zoomForViewport(w, h, radius);
  cam.position.set(x + CAMERA_OFFSET.x * CAMERA_PULLBACK, CAMERA_OFFSET.y * CAMERA_PULLBACK, z + CAMERA_OFFSET.z * CAMERA_PULLBACK);
  cam.lookAt(x, 0, z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

const visibleChunks = (): number => cullState.mask.reduce((n, v) => n + v, 0);
const radiusOf = (stage: number): number => STAGES[stage]!.radius;
const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));

describe('updateVisibleChunks', () => {
  it('starts with every chunk visible, so the Title draws the whole city', () => {
    expect(cullState.mask.length).toBe(CITY.chunks.length);
    expect(visibleChunks()).toBe(CITY.chunks.length);
  });

  it('shows at most 16 of the 64 chunks at Pothole, including the four around the hole', () => {
    updateVisibleChunks(cameraAt({ x: 0, z: 0 }, radiusOf(0)));
    expect(visibleChunks()).toBeLessThanOrEqual(16);
    const touching = CITY.chunks.filter((c) => c.rect.x0 <= 0 && c.rect.x1 >= 0 && c.rect.z0 <= 0 && c.rect.z1 >= 0);
    expect(touching.length).toBe(4);
    for (const c of touching) expect(cullState.mask[c.index]).toBe(1);
  });

  it('shows more chunks at Abyss than at Pothole', () => {
    updateVisibleChunks(cameraAt({ x: 0, z: 0 }, radiusOf(0)));
    const pothole = visibleChunks();
    updateVisibleChunks(cameraAt({ x: 0, z: 0 }, radiusOf(4)));
    expect(visibleChunks()).toBeGreaterThan(pothole);
  });

  it('bumps the version only when the mask changes', () => {
    updateVisibleChunks(cameraAt({ x: 0, z: 0 }, radiusOf(0)));
    const v = cullState.version;
    updateVisibleChunks(cameraAt({ x: 0, z: 0 }, radiusOf(0)));
    expect(cullState.version).toBe(v);
    updateVisibleChunks(cameraAt({ x: 40, z: 40 }, radiusOf(0)));
    expect(cullState.version).toBeGreaterThan(v);
  });

  it('derives the chunk pad from the largest circumscribed prop radius in the manifest', () => {
    const widest = Math.max(...MANIFEST.props.map(circumscribedRadius));
    expect(CHUNK_PAD).toBe(widest);
  });
});

/** The 8 corners of a prop's upright hull box: the circumscribed square around its centre, from the ground to its top. */
function hullCorners(p: CityProp): Vector3[] {
  const def = DEFS.get(p.defId)!;
  const r = circumscribedRadius(def);
  const at = (dx: number, y: number, dz: number): Vector3 => new Vector3(p.pos.x + dx * r, y * def.height, p.pos.z + dz * r);
  return [-1, 1].flatMap((dx) => [0, 1].flatMap((y) => [-1, 1].map((dz) => at(dx, y, dz))));
}

const insideClip = (v: Vector3): boolean => Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && Math.abs(v.z) <= 1;

/** True when any corner of the prop's upright hull box is inside the clip volume. */
const anyCornerOnScreen = (p: CityProp, cam: OrthographicCamera): boolean =>
  hullCorners(p).some((c) => insideClip(c.project(cam)));

describe('chunk boxes', () => {
  it('contain the upright hull box of every prop in the chunk', () => {
    for (const p of CITY.props) {
      const box = chunkBoxOf(p.chunk)!;
      for (const c of hullCorners(p)) expect(box.containsPoint(c), `prop ${p.uid}`).toBe(true);
    }
  });

  it('keep the full camera slack beyond every hull, even for the widest props at a chunk edge', () => {
    for (const p of CITY.props) {
      const box = chunkBoxOf(p.chunk)!;
      for (const c of hullCorners(p)) {
        const grown = new Vector3(c.x + Math.sign(c.x - p.pos.x) * CAMERA_SLACK, c.y, c.z + Math.sign(c.z - p.pos.z) * CAMERA_SLACK);
        expect(box.containsPoint(grown), `prop ${p.uid}`).toBe(true);
      }
    }
  });

  it('exist exactly for the chunks that hold props', () => {
    for (const c of CITY.chunks) expect(chunkBoxOf(c.index) !== null).toBe(c.count > 0);
  });
});

/** Every prop with a hull corner on screen must sit in a visible chunk. */
function expectOnScreenPropsVisible(cam: OrthographicCamera): void {
  updateVisibleChunks(cam);
  const hidden = CITY.props.filter((p) => cullState.mask[p.chunk] !== 1 && anyCornerOnScreen(p, cam));
  expect(hidden.map((p) => p.uid)).toEqual([]);
}

describe('culling soundness', () => {
  const { halfW, halfH } = CITY.bounds;

  it.each([0, 1, 2, 3, 4])('never hides a prop with a hull corner on screen (stage %i)', (stage) => {
    const rand = mulberry32(900 + stage);
    for (let n = 0; n < 50; n++) {
      const hole = { x: (rand() * 2 - 1) * halfW, z: (rand() * 2 - 1) * halfH };
      expectOnScreenPropsVisible(cameraAt(hole, radiusOf(stage)));
    }
  });
});

describe('visibleSlice', () => {
  const list = propsByDef.get('lamp')!;

  it('returns every live prop when every chunk is visible', () => {
    cullState.mask.fill(1);
    expect(visibleSlice(list)).toEqual(list);
  });

  it('keeps list order and drops props in hidden chunks and gone props', () => {
    cullState.mask.fill(1);
    const hidden = list[2]!.chunk;
    cullState.mask[hidden] = 0;
    const gone = list.find((p) => p.chunk !== hidden)!;
    propPhases.set(gone.uid, 'gone');
    const expected = list.filter((p) => p.chunk !== hidden && p.uid !== gone.uid);
    expect(visibleSlice(list)).toEqual(expected);
    propPhases.set(gone.uid, 'rest');
    cullState.mask.fill(1);
  });

  describe('props away from their seeded pose', () => {
    const hidden = (uid: number): CityProp => list.find((p) => p.uid === uid)!;
    const target = list[0]!;
    const hideHome = (): void => {
      cullState.mask.fill(1);
      cullState.mask[target.chunk] = 0;
    };

    afterEach(() => {
      resetProps();
      cullState.mask.fill(1);
    });

    it('hides a prop at its seeded pose when its home chunk is hidden', () => {
      hideHome();
      expect(visibleSlice(list)).not.toContain(hidden(target.uid));
    });

    it('still draws a prop in the pit when its home chunk is hidden', () => {
      hideHome();
      propPhases.set(target.uid, 'pit');
      expect(visibleSlice(list)).toContain(target);
    });

    it('still draws a prop that has moved away from home when its home chunk is hidden', () => {
      hideHome();
      poses[target.uid * POSE_STRIDE] = target.pos.x + 30;
      expect(isDisplaced(target.uid)).toBe(true);
      expect(visibleSlice(list)).toContain(target);
    });

    it('still draws a prop that tipped over in place when its home chunk is hidden', () => {
      hideHome();
      const o = target.uid * POSE_STRIDE;
      poses.set([Math.sin(0.5), 0, 0, Math.cos(0.5)], o + 3);
      expect(isDisplaced(target.uid)).toBe(true);
      expect(visibleSlice(list)).toContain(target);
    });

    it('treats the seeded pose, and a settle jitter under the tolerance, as not displaced', () => {
      expect(isDisplaced(target.uid)).toBe(false);
      poses[target.uid * POSE_STRIDE + 1] = poses[target.uid * POSE_STRIDE + 1]! + 0.005;
      expect(isDisplaced(target.uid)).toBe(false);
    });

    it('reports every prop as not displaced after a reset', () => {
      poses[target.uid * POSE_STRIDE] = target.pos.x + 5;
      poseState.version += 1;
      resetProps();
      expect(isDisplaced(target.uid)).toBe(false);
    });
  });

  it('reuses the array it is given', () => {
    const out: CityProp[] = [list[0]!];
    expect(visibleSlice(list, out)).toBe(out);
    expect(out.length).toBe(list.length);
  });
});

describe('drawStats', () => {
  it('sums drawn instances and counts the rest of the live props as culled', () => {
    noteDrawn('a', 10);
    noteDrawn('b', 5);
    noteDrawn('a', 20);
    const { drawn, culled } = drawStats();
    expect(drawn).toBe(25);
    expect(culled).toBe(CITY.props.length - 25);
  });
});
