import { useEffect, useRef } from 'react';
import { startRound } from '../game/session';

function Hint() {
  // The right hint is picked by CSS (pointer: fine), with no JavaScript.
  return (
    <p className="hint">
      <span className="hint--touch">Drag anywhere to steer</span>
      <span className="hint--fine">WASD or arrow keys to move</span>
    </p>
  );
}

/** Title over the dimmed live scene: one big Play button, focused on open. */
export function Title() {
  const playRef = useRef<HTMLButtonElement>(null);
  useEffect(() => playRef.current?.focus(), []);
  return (
    <div className="screen screen--title" role="dialog" aria-modal="true" aria-labelledby="title-wordmark">
      <div className="stack">
        <div className="title-logo" aria-hidden="true" />
        <h1 id="title-wordmark" className="wordmark">
          GAPE
        </h1>
        <p className="tagline">Swallow the city!</p>
        <button ref={playRef} type="button" className="btn btn--primary btn--play" onClick={startRound}>
          Play
        </button>
        <Hint />
      </div>
    </div>
  );
}
