import { useEffect, useRef } from 'react';
import { playWhenReady } from '../game/physicsBoot';
import type { HudSnapshot } from '../game/store';

function Hint() {
  // The right hint is picked by CSS (pointer: fine), with no JavaScript.
  return (
    <p className="hint">
      <span className="hint--touch">Drag anywhere to steer</span>
      <span className="hint--fine">WASD or arrow keys to move</span>
    </p>
  );
}

/** The Play button, focused on open. It stays focusable (not disabled) and reads Loading... while a tap waits for the engine. */
function PlayButton({ pending }: { pending: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <button
      ref={ref}
      type="button"
      className="btn btn--primary btn--play"
      aria-busy={pending}
      onClick={() => void playWhenReady()}
    >
      {pending ? 'Loading...' : 'Play'}
    </button>
  );
}

/** Title over the dimmed live scene: one big Play button. */
export function Title({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="screen screen--title" role="dialog" aria-modal="true" aria-labelledby="title-wordmark">
      <div className="stack">
        <div className="title-logo" aria-hidden="true" />
        <h1 id="title-wordmark" className="wordmark">
          GAPE
        </h1>
        <p className="tagline">Swallow the city!</p>
        <PlayButton pending={hud.playPending} />
        {hud.physics === 'error' && !hud.playPending && (
          <p className="tagline" role="status">
            Couldn't load the city. Tap Play to try again.
          </p>
        )}
        <Hint />
      </div>
    </div>
  );
}
