import { type CSSProperties, useSyncExternalStore } from 'react';
import { type Rival, rivals, rosterVersion, subscribeRoster } from '../game/holes';
import { registerChip, registerChipLayer } from './chipRegistry';

/** One chip: a swatch in the rival's rim colour and its name, as a text node. Its position is written by the frame loop. */
function RivalChip({ rival }: { rival: Rival }) {
  return (
    <div
      className="rival-chip"
      ref={(el) => {
        registerChip(rival.id, el);
      }}
    >
      <div className="rival-chip__inner" style={{ '--rim': rival.color } as CSSProperties}>
        <span className="rival-chip__swatch" />
        {rival.name}
      </div>
    </div>
  );
}

/**
 * The layer of rival name chips. It renders only when the roster changes (a round starts, rivals are
 * cleared); positions and visibility come from the frame loop through the chip registry, never from state.
 */
export function RivalLabels() {
  useSyncExternalStore(subscribeRoster, rosterVersion);
  return (
    <div className="rival-labels" aria-hidden="true" ref={registerChipLayer}>
      {rivals.map((rival) => (
        <RivalChip key={rival.id} rival={rival} />
      ))}
    </div>
  );
}
