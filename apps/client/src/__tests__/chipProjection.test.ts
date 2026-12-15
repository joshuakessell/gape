import { describe, expect, it } from 'vitest';
import { OrthographicCamera, Vector3 } from 'three';
import { STAGES, initialGrowth } from '@gape/shared';
import type { HoleCore } from '@gape/shared';
import { CAMERA_FAR, CAMERA_NEAR, CAMERA_OFFSET, CAMERA_PULLBACK, zoomForViewport } from '../scene/cameraConfig';
import { CHIP_GAP, HUD_CLEARANCE, MIN_RIM_ON_SCREEN, type ChipViewport, projectChip } from '../scene/chipProjection';

const W = 390;
const H = 844;
const VIEWPORT: ChipViewport = { width: W, height: H, safeTop: 16, safeRight: 16, safeBottom: 16, safeLeft: 16, chipWidth: 110, chipHeight: 35 };

/** A camera built like drei's OrthographicCamera, following (x, z) at a hole radius. */
function cameraAt(x: number, z: number, radius: number): OrthographicCamera {
  const cam = new OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, CAMERA_NEAR, CAMERA_FAR);
  cam.zoom = zoomForViewport(W, H, radius);
  cam.position.set(x + CAMERA_OFFSET.x * CAMERA_PULLBACK, CAMERA_OFFSET.y * CAMERA_PULLBACK, z + CAMERA_OFFSET.z * CAMERA_PULLBACK);
  cam.lookAt(x, 0, z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

const holeAt = (x: number, z: number, radius: number): HoleCore => ({
  id: '1',
  pos: { x, z },
  growth: { ...initialGrowth(radius), radius },
  alive: true,
});

/** Pixel position of a ground point, projected independently of the module under test. */
function pixel(cam: OrthographicCamera, x: number, z: number): { x: number; y: number } {
  const v = new Vector3(x, 0, z).project(cam);
  return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
}

/** The smallest screen y over a fine sample of the rim (a brute-force check of the rim top). */
function rimTop(cam: OrthographicCamera, h: HoleCore): number {
  let top = Infinity;
  for (let k = 0; k < 720; k++) {
    const a = (k / 720) * Math.PI * 2;
    top = Math.min(top, pixel(cam, h.pos.x + Math.cos(a) * h.growth.radius, h.pos.z + Math.sin(a) * h.growth.radius).y);
  }
  return top;
}

describe('projectChip', () => {
  it.each([1.5, 2.7, 5.2])('puts the chip bottom 8px above the rim top at radius %s', (radius) => {
    const cam = cameraAt(0, 0, radius);
    const hole = holeAt(0, 0, radius);
    const centre = pixel(cam, 0, 0);
    const top = rimTop(cam, hole);
    expect(top).toBeLessThan(centre.y);
    const p = projectChip(cam, hole, VIEWPORT);
    expect(p.visible).toBe(true);
    expect(p.x).toBeCloseTo(centre.x, 3);
    expect(p.y).toBeCloseTo(top - CHIP_GAP, 2);
  });

  it('keeps the gap at every stage radius', () => {
    for (const stage of STAGES) {
      const cam = cameraAt(0, 0, stage.radius);
      const hole = holeAt(0, 0, stage.radius);
      expect(projectChip(cam, hole, VIEWPORT).y).toBeCloseTo(rimTop(cam, hole) - CHIP_GAP, 2);
    }
  });

  it('hides a hole 200 units from the focus', () => {
    expect(projectChip(cameraAt(0, 0, 1.5), holeAt(200, 0, 1.5), VIEWPORT).visible).toBe(false);
  });

  it('shows a hole just past the left edge with part of its rim on screen, chip kept inside the safe left', () => {
    const cam = cameraAt(0, 0, 1.5);
    // Walk along ground-left until the centre is a few pixels off screen but the rim still reaches in.
    const left = new Vector3(-1, 0, 1).normalize();
    let d = 0;
    while (pixel(cam, left.x * d, left.z * d).x > -5) d += 0.1;
    const hole = holeAt(left.x * d, left.z * d, 1.5);
    expect(pixel(cam, hole.pos.x, hole.pos.z).x).toBeLessThan(0);
    const p = projectChip(cam, hole, VIEWPORT);
    expect(p.visible).toBe(true);
    expect(p.x).toBeGreaterThanOrEqual(VIEWPORT.safeLeft + VIEWPORT.chipWidth / 2);
  });

  it('keeps the chip below the HUD near the top and above the bottom inset near the bottom', () => {
    const cam = cameraAt(0, 0, 1.5);
    const up = new Vector3(-1, 0, -1).normalize();
    const high = projectChip(cam, holeAt(up.x * 14, up.z * 14, 1.5), VIEWPORT);
    expect(high.visible).toBe(true);
    expect(high.y - VIEWPORT.chipHeight).toBeGreaterThanOrEqual(VIEWPORT.safeTop + HUD_CLEARANCE);
    const low = projectChip(cam, holeAt(-up.x * 14, -up.z * 14, 1.5), VIEWPORT);
    expect(low.visible).toBe(true);
    expect(low.y).toBeLessThanOrEqual(H - VIEWPORT.safeBottom);
  });
});

describe('the on-screen fraction rule', () => {
  const cam = cameraAt(0, 0, 1.5);
  const left = new Vector3(-1, 0, 1).normalize();

  /** A hole whose centre sits at this screen x (walked along ground-left of the focus). */
  function holeAtScreenX(targetX: number): HoleCore {
    let d = 0;
    while (pixel(cam, left.x * d, left.z * d).x > targetX) d += 0.01;
    return holeAt(left.x * d, left.z * d, 1.5);
  }

  /** The rim box's width in pixels, from the eight rim extremes. */
  const rimWidth = (h: HoleCore): number => {
    const xs = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => pixel(cam, h.pos.x + Math.cos((deg * Math.PI) / 180) * 1.5, h.pos.z + Math.sin((deg * Math.PI) / 180) * 1.5).x);
    return Math.max(...xs) - Math.min(...xs);
  };

  it('hides a chip whose rim is only a sliver on screen, instead of pinning it at the clamp', () => {
    const half = rimWidth(holeAt(0, 0, 1.5)) / 2;
    expect(projectChip(cam, holeAtScreenX(-half * 0.8), VIEWPORT).visible).toBe(false);
  });

  it('shows it again once at least the minimum fraction of the rim is on screen', () => {
    const half = rimWidth(holeAt(0, 0, 1.5)) / 2;
    expect(projectChip(cam, holeAtScreenX(-half * 0.2), VIEWPORT).visible).toBe(true);
    expect(MIN_RIM_ON_SCREEN).toBe(0.3);
  });
});
