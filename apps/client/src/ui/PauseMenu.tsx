import { useEffect, useRef, useState } from 'react';
import { resumeGame, toTitle } from '../game/session';
import type { PauseReason } from '../game/store';

const ARM_MS = 3000;

/** Quit to Title needs a second tap within 3 s; the arm reverts on its own. */
function QuitButton() {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), ARM_MS);
    return () => clearTimeout(id);
  }, [armed]);
  const onClick = (): void => (armed ? toTitle() : setArmed(true));
  return (
    <button type="button" className={armed ? 'btn btn--armed' : 'btn btn--secondary'} onClick={onClick}>
      {armed ? 'Tap again to quit' : 'Quit to Title'}
    </button>
  );
}

/** Pause card over the frozen scene: Resume, or a two-tap Quit to Title. */
export function PauseMenu({ reason }: { reason: PauseReason | null }) {
  const resumeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => resumeRef.current?.focus(), []);
  return (
    <div className="screen screen--pause" role="dialog" aria-modal="true" aria-labelledby="pause-heading">
      <div className="card">
        <h2 id="pause-heading">Paused</h2>
        <p>{reason === 'hidden' ? 'Welcome back! Ready when you are.' : "Timer's frozen. Take a breather."}</p>
        <button ref={resumeRef} type="button" className="btn btn--primary" onClick={resumeGame}>
          Resume
        </button>
        <QuitButton />
      </div>
    </div>
  );
}
