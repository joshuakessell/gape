// Engine timing for the DEV readout: boot cost once, then step cost over the last frames.

const WINDOW = 60;
const stepMs = new Float32Array(WINDOW);
let filled = 0;
let next = 0;
let initMs = 0;

/** Record how long the engine took to build the world. */
export function recordInit(ms: number): void {
  initMs = ms;
}

/** Record how long one frame's physics step took. */
export function recordStep(ms: number): void {
  stepMs[next] = ms;
  next = (next + 1) % WINDOW;
  filled = Math.min(filled + 1, WINDOW);
}

/** Init time and the mean and max step time over the last 60 frames (zeros before any). */
export function readTiming(): { initMs: number; stepMeanMs: number; stepMaxMs: number } {
  let sum = 0;
  let max = 0;
  for (let i = 0; i < filled; i++) {
    sum += stepMs[i]!;
    max = Math.max(max, stepMs[i]!);
  }
  return { initMs, stepMeanMs: filled > 0 ? sum / filled : 0, stepMaxMs: max };
}
