// Counts and drift read from the prop bodies, for tests and the DEV readout. Kept out of
// world.ts: it walks every body, so the frame loop must never call it.
import { placedProps, propPhases } from '../game/propsRuntime';
import type { HoleBody } from './holeBody';
import type { PropBodies } from './propBodies';

function driftOf(props: PropBodies, uid: number): number {
  const placed = placedProps[uid]!;
  const t = props.bodies[uid]!.translation();
  return Math.hypot(t.x - placed.pos.x, t.y - props.dims[uid]!.halfHeight, t.z - placed.pos.z);
}

/** Counts and drift for tests and debugging; every field is zero or false before the engine is ready. */
export function statsOf(props: PropBodies | null, ring: HoleBody | null) {
  const handles = props ? props.bodies.map((b) => b.handle) : [];
  let enabled = 0;
  let awake = 0;
  let maxPoseDrift = 0;
  props?.bodies.forEach((body, uid) => {
    if (body.isEnabled()) enabled += 1;
    if (body.isEnabled() && !body.isSleeping()) awake += 1;
    if (propPhases.get(uid) !== 'gone') maxPoseDrift = Math.max(maxPoseDrift, driftOf(props, uid));
  });
  const at = ring?.body.translation();
  return { ready: props !== null, bodies: handles.length, enabled, awake, handles, maxPoseDrift, ringRadius: ring?.radius ?? 0, ringX: at?.x ?? 0, ringZ: at?.z ?? 0 };
}
