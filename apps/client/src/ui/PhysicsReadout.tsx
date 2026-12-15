import { type CSSProperties, useEffect, useState } from 'react';
import { physicsStats, physicsTiming } from '../physics/world';

const REFRESH_MS = 500;

// Above the Title, Pause and Results scrims (z 30), inside the safe areas, wrapping instead of clipping.
const STYLE: CSSProperties = {
  position: 'fixed',
  left: 'var(--safe-left)',
  bottom: 'var(--safe-bottom)',
  zIndex: 40,
  font: '11px/1.4 monospace',
  color: 'rgba(255, 255, 255, 0.7)',
  pointerEvents: 'none',
};

function line(): string {
  const { initMs, stepMeanMs, stepMaxMs } = physicsTiming();
  const ms = (n: number): string => n.toFixed(1);
  return `physics step ${ms(stepMeanMs)} / ${ms(stepMaxMs)} ms · init ${ms(initMs)} ms · awake ${physicsStats().awake}`;
}

/**
 * DEV-only engine timing, fixed bottom-left. Refreshes twice a second from a timer, never per
 * frame, so React does not re-render in the render loop. It is a tool, not player UI, so it
 * uses inline styles and sits outside the type scale.
 */
export function PhysicsReadout() {
  const [text, setText] = useState(line);
  useEffect(() => {
    const id = setInterval(() => setText(line()), REFRESH_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <div aria-hidden="true" style={STYLE}>
      {text}
    </div>
  );
}
