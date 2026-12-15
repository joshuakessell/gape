import { type CSSProperties, memo, useCallback, useSyncExternalStore } from 'react';
import { type Rival, rivals, rosterVersion, subscribeRoster } from '../game/holes';
import { registerChip, registerChipLayer } from './chipRegistry';

/** One chip: a swatch in the rival's rim colour and its name, as a text node. Its position is written by the frame loop. */
const RivalChip = memo(function RivalChip({ rival }: { rival: Rival }) {
  // A stable ref: React calls it on mount and unmount only, never on a HUD re-render.
  const ref = useCallback((el: HTMLDivElement | null) => registerChip(rival.id, el), [rival.id]);
  return (
    <div className="rival-chip" ref={ref}>
      <div className="rival-chip__inner" style={{ '--rim': rival.color } as CSSProperties}>
        <span className="rival-chip__swatch" />
        {rival.name}
      </div>
    </div>
  );
});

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
