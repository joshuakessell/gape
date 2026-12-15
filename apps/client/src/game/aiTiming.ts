// Rival AI timing for the DEV readout: a 60-frame window of per-frame costs, mirroring physicsTiming.

const WINDOW = 60;
const aiMs = new Float32Array(WINDOW);
let filled = 0;
let next = 0;
let total = 0;

/** Record how long one frame's rival AI took. */
export function recordAi(ms: number): void {
  aiMs[next] = ms;
  next = (next + 1) % WINDOW;
  filled = Math.min(filled + 1, WINDOW);
  total += 1;
}

/** Mean and max AI time over the last 60 frames, and the samples recorded since the last reset (zeros before any). */
export function readAiTiming(): { meanMs: number; maxMs: number; frames: number } {
  let sum = 0;
  let max = 0;
  for (let i = 0; i < filled; i++) {
    sum += aiMs[i]!;
    max = Math.max(max, aiMs[i]!);
  }
  return { meanMs: filled > 0 ? sum / filled : 0, maxMs: max, frames: total };
}

/** Test hook: forget every sample (a fresh measurement). Nothing in the game calls it. */
export function resetAiTiming(): void {
  aiMs.fill(0);
  filled = 0;
  next = 0;
  total = 0;
}
