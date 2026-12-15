import { Box3, type Camera, Frustum, Matrix4, Vector3 } from 'three';
import { type Chunk, type CityProp, type PropDef, circumscribedRadius, fitScale, hullSize } from '@gape/shared';
import { CITY } from '../content/city';
import { MANIFEST } from '../content/manifest';
import { modelsFor } from '../content/models';
import { isDisplaced, propPhases, remaining } from '../game/propsRuntime';

/**
 * How far an archetype's props reach sideways from their centre: the larger of the hull's circumscribed radius
 * and, for each model that serves it, the fitted scale times the model's horizontal reach. A model can poke
 * past the hull (a lamp arm or sign plate on a `height` fit, a model filling a cylinder hull's square box), so
 * culling by the hull alone would hide it while part of it is still on screen. Fitted height never exceeds
 * the hull height, so only the sideways reach widens.
 */
export function propReach(def: PropDef): number {
  const hull = hullSize(def);
  const modelReaches = modelsFor(def.id).map((m) => fitScale({ w: m.bbox[0], h: m.bbox[1], d: m.bbox[2] }, hull, m.fit) * m.reach);
  return Math.max(circumscribedRadius(def), ...modelReaches);
}

const REACH = new Map(MANIFEST.props.map((d) => [d.id, propReach(d)]));

/**
 * The most a chunk's hulls may reach past its rectangle: the largest prop reach in the manifest (3.54 for a
 * tower, more for a model that overhangs), so a prop whose centre is in the chunk but whose hull or model pokes
 * out is still inside the cap. Derived, so a bigger archetype or model widens it instead of being silently clipped.
 */
export const CHUNK_PAD = Math.max(...REACH.values());

/**
 * Extra reach on every side of a chunk's hulls, added after the cap so it is never clipped away. It is
 * insurance in case the camera matrix is a frame old; CameraRig updates the mask before Props reads it.
 */
export const CAMERA_SLACK = 0.5;

const CHUNKS = CITY.chunks;
const DEFS = new Map(MANIFEST.props.map((d) => [d.id, d]));

/**
 * One 3D box per chunk: the union of its props' upright hull boxes (ground to top, centre plus or minus the
 * reach) held inside the chunk rectangle padded by CHUNK_PAD and from just under the ground to
 * its tallest prop plus 1, then grown by the camera slack. It is tighter than the padded rectangle (a road chunk holds
 * only small props) and still contains every hull, so culling by it never hides a prop that is on screen.
 * An empty chunk has no box: it has nothing to draw.
 */
function chunkBox(chunk: Chunk): Box3 | null {
  if (chunk.count === 0) return null;
  const hulls = new Box3().makeEmpty();
  for (let i = chunk.first; i < chunk.first + chunk.count; i++) {
    const p = CITY.props[i]!;
    const def = DEFS.get(p.defId)!;
    const r = REACH.get(def.id)!;
    hulls.expandByPoint(new Vector3(p.pos.x - r, 0, p.pos.z - r));
    hulls.expandByPoint(new Vector3(p.pos.x + r, def.height, p.pos.z + r));
  }
  const { rect, top } = chunk;
  const cap = new Box3(
    new Vector3(rect.x0 - CHUNK_PAD, -1, rect.z0 - CHUNK_PAD),
    new Vector3(rect.x1 + CHUNK_PAD, top + 1, rect.z1 + CHUNK_PAD),
  );
  return hulls.intersect(cap).expandByScalar(CAMERA_SLACK);
}

const BOXES: readonly (Box3 | null)[] = CHUNKS.map(chunkBox);

/** A chunk's culling box, or null for an empty chunk (for tests). */
export function chunkBoxOf(index: number): Box3 | null {
  return BOXES[index] ?? null;
}

/**
 * Which chunks the camera sees (1 visible, 0 hidden). Starts all visible so the Title draws the whole city
 * before the first camera frame. `version` is bumped only when the mask changes, so the renderer rewrites
 * its buffers on a change and not every frame.
 */
export const cullState = { mask: new Uint8Array(CHUNKS.length).fill(1), version: 0 };

const frustum = new Frustum();
const clip = new Matrix4();

/** Refresh the visible-chunk mask from the camera. Allocates nothing, so it is safe to call every frame. */
export function updateVisibleChunks(camera: Camera): void {
  camera.updateMatrixWorld();
  clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(clip);
  let changed = false;
  for (let i = 0; i < BOXES.length; i++) {
    const box = BOXES[i]!;
    const seen = box !== null && frustum.intersectsBox(box) ? 1 : 0;
    if (cullState.mask[i] !== seen) {
      cullState.mask[i] = seen;
      changed = true;
    }
  }
  if (changed) cullState.version += 1;
}

/**
 * The live props of one archetype list that must be drawn, in list order, written into `out` (cleared first)
 * so a caller can reuse one array per archetype and allocate nothing per frame. A prop is drawn when its home
 * chunk is visible, and also when it is in the pit or displaced from its seeded pose: the chunk boxes cover
 * seeded poses only, so a prop carried by the hole or knocked away from home is drawn wherever it is.
 */
export function visibleSlice(list: readonly CityProp[], out: CityProp[] = []): CityProp[] {
  out.length = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i]!;
    const phase = propPhases.get(p.uid);
    if (phase === 'gone') continue;
    if (cullState.mask[p.chunk] === 1 || phase === 'pit' || isDisplaced(p.uid)) out.push(p);
  }
  return out;
}

const drawnByDef = new Map<string, number>();

/** Record how many instances an archetype wrote for the current frame. */
export function noteDrawn(defId: string, n: number): void {
  drawnByDef.set(defId, n);
}

/** Instances drawn (summed over archetypes) and live props not drawn, for the DEV readout. */
export function drawStats(): { drawn: number; culled: number } {
  let drawn = 0;
  for (const n of drawnByDef.values()) drawn += n;
  return { drawn, culled: Math.max(0, remaining() - drawn) };
}
