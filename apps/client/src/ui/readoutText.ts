// The DEV readout's one line, kept pure so it is unit-testable without React or the engine.

interface Timing {
  initMs: number;
  stepMeanMs: number;
  stepMaxMs: number;
  aiMeanMs: number;
}

interface Bodies {
  live: number;
  awake: number;
}

interface Draw {
  drawn: number;
  culled: number;
}

const ms = (n: number): string => (Number.isFinite(n) ? n : 0).toFixed(1);
const count = (n: number): string => String(Number.isFinite(n) ? Math.round(n) : 0);

/** Physics step mean and max, rival AI time, init time, live and awake bodies, drawn and culled instances, on one line. */
export function formatReadout(timing: Timing, bodies: Bodies, draw: Draw): string {
  const step = `physics step ${ms(timing.stepMeanMs)} / ${ms(timing.stepMaxMs)} ms`;
  const ai = `ai ${ms(timing.aiMeanMs)} ms`;
  const init = `init ${ms(timing.initMs)} ms`;
  const live = `live ${count(bodies.live)} awake ${count(bodies.awake)}`;
  return `${step} · ${ai} · ${init} · ${live} · drawn ${count(draw.drawn)} culled ${count(draw.culled)}`;
}
