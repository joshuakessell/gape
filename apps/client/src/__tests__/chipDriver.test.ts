import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OrthographicCamera } from 'three';
import { CAMERA_FAR, CAMERA_NEAR, CAMERA_OFFSET, CAMERA_PULLBACK, zoomForViewport } from '../scene/cameraConfig';
import { CHIP_SHOWN_CLASS, driveChips } from '../scene/chipDriver';
import { clearRivals, makeRival, rivals, setRivals } from '../game/holes';
import { registerChip, resetChipState, wasOnScreen } from '../ui/chipRegistry';

const SIZE = { width: 390, height: 844 };

function cameraAtOrigin(): OrthographicCamera {
  const cam = new OrthographicCamera(-SIZE.width / 2, SIZE.width / 2, SIZE.height / 2, -SIZE.height / 2, CAMERA_NEAR, CAMERA_FAR);
  cam.zoom = zoomForViewport(SIZE.width, SIZE.height, 1.5);
  cam.position.set(CAMERA_OFFSET.x * CAMERA_PULLBACK, CAMERA_OFFSET.y * CAMERA_PULLBACK, CAMERA_OFFSET.z * CAMERA_PULLBACK);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

/** A node with just what the driver touches, counting every write. */
function fakeNode() {
  const counts = { transform: 0, add: 0, remove: 0 };
  const classes = new Set<string>();
  let transform = '';
  const style = {
    get transform() {
      return transform;
    },
    set transform(v: string) {
      transform = v;
      counts.transform += 1;
    },
  };
  const classList = {
    add: (c: string) => {
      classes.add(c);
      counts.add += 1;
    },
    remove: (c: string) => {
      classes.delete(c);
      counts.remove += 1;
    },
  };
  const node = { style, classList, firstElementChild: { offsetWidth: 110, offsetHeight: 35 } } as unknown as HTMLElement;
  return { node, counts, shown: () => classes.has(CHIP_SHOWN_CLASS) };
}

/** Far enough from the first rival (at the origin) that their chips do not overlap. */
const APART = { x: 4, z: -4 };

const camera = cameraAtOrigin();
let a: ReturnType<typeof fakeNode>;
let b: ReturnType<typeof fakeNode>;

beforeEach(() => {
  setRivals([makeRival(0, { x: 0, z: 0 }), makeRival(1, APART)]);
  a = fakeNode();
  b = fakeNode();
  registerChip('1', a.node);
  registerChip('2', b.node);
});

afterEach(() => {
  registerChip('1', null);
  registerChip('2', null);
  clearRivals();
  resetChipState();
});

describe('driveChips', () => {
  it('writes each on-screen chip once and shows it once across repeated frames', () => {
    driveChips(camera, SIZE);
    driveChips(camera, SIZE);
    for (const c of [a, b]) {
      expect(c.counts).toEqual({ transform: 1, add: 1, remove: 0 });
      expect(c.shown()).toBe(true);
    }
  });

  it('rewrites only the chip of a rival that moved', () => {
    driveChips(camera, SIZE);
    const moved = setRivalPos('2', 3, -4);
    expect(moved).toBe(true);
    driveChips(camera, SIZE);
    expect(a.counts.transform).toBe(1);
    expect(b.counts.transform).toBe(2);
  });

  it('hides a rival that left the screen, clears its flag, and restores both when it returns', () => {
    driveChips(camera, SIZE);
    expect(wasOnScreen('2')).toBe(true);
    setRivalPos('2', 200, 0);
    driveChips(camera, SIZE);
    expect(b.shown()).toBe(false);
    expect(wasOnScreen('2')).toBe(false);
    setRivalPos('2', APART.x, APART.z);
    driveChips(camera, SIZE);
    expect(b.shown()).toBe(true);
    expect(wasOnScreen('2')).toBe(true);
    expect(b.counts.transform).toBe(1);
  });

  it('hides the chip of a swallowed rival without removing its node', () => {
    driveChips(camera, SIZE);
    setRivalAlive('1', false);
    driveChips(camera, SIZE);
    expect(a.shown()).toBe(false);
    expect(wasOnScreen('1')).toBe(false);
    expect(b.shown()).toBe(true);
  });

  it('hides the chip of the rival farther from the player where two chips overlap, and restores it when they part', () => {
    setRivalPos('2', 1, -1); // right beside rival 1; the player stands at the origin, so rival 1 is nearer
    driveChips(camera, SIZE);
    expect(a.shown()).toBe(true);
    expect(b.shown()).toBe(false);
    expect(wasOnScreen('2')).toBe(true); // the toast flag follows the rim, not the declutter
    setRivalPos('2', APART.x, APART.z);
    driveChips(camera, SIZE);
    expect(b.shown()).toBe(true);
  });

  it('starts a fresh node unshown, even after a previous one was shown for the same id', () => {
    driveChips(camera, SIZE);
    const fresh = fakeNode();
    registerChip('1', fresh.node);
    driveChips(camera, SIZE);
    expect(fresh.shown()).toBe(true);
    expect(fresh.counts.transform).toBe(1);
  });
});

describe('with no rivals', () => {
  it('writes nothing, and resetChipState clears every on-screen flag', () => {
    driveChips(camera, SIZE);
    expect(wasOnScreen('1')).toBe(true);
    clearRivals();
    const before = a.counts.transform + b.counts.transform + a.counts.add + b.counts.add;
    driveChips(camera, SIZE);
    expect(a.counts.transform + b.counts.transform + a.counts.add + b.counts.add).toBe(before);
    resetChipState();
    expect(wasOnScreen('1')).toBe(false);
    expect(wasOnScreen('2')).toBe(false);
  });
});

function setRivalPos(id: string, x: number, z: number): boolean {
  const rival = rivals.find((r) => r.id === id);
  if (rival) rival.pos = { x, z };
  return rival !== undefined;
}

function setRivalAlive(id: string, alive: boolean): void {
  const rival = rivals.find((r) => r.id === id);
  if (rival) rival.alive = alive;
}
