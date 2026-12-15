import { SLOTS } from '../models/slots';
import { PropSlot } from './PropSlot';

/** One instanced mesh per (archetype, model) slot: the real model when loaded, the primitive until then. */
export function Props() {
  return (
    <>
      {SLOTS.map((slot) => (
        <PropSlot key={slot.key} slot={slot} />
      ))}
    </>
  );
}
