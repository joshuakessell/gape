import { createPhysics, isPhysicsReady } from '../physics/world';
import { loadRapier } from '../physics/rapierLoader';
import { isPlayPending, notePhysics, startRound } from './session';

// One load at a time: concurrent callers share this promise. Cleared when it settles.
let inflight: Promise<boolean> | null = null;

// Start the round, turning a throw (the world steps while it resets) into the error
// state instead of an unhandled rejection. The engine is ready, so Play retries.
function tryStart(): void {
  notePhysics('ready', false);
  try {
    startRound();
  } catch (e) {
    console.warn('[gape] could not start the round', e);
    notePhysics('error', false);
  }
}

async function load(): Promise<boolean> {
  notePhysics('loading', isPlayPending());
  try {
    createPhysics(await loadRapier());
  } catch (e) {
    console.warn('[gape] physics failed to load', e);
    notePhysics('error', false);
    return false;
  }
  if (isPlayPending()) tryStart();
  else notePhysics('ready', false);
  return true;
}

/** Load the engine and build the world. Resolves true when ready; on any failure it warns once and resolves false. */
export function ensurePhysics(): Promise<boolean> {
  if (isPhysicsReady()) return Promise.resolve(true);
  inflight ??= load().finally(() => {
    inflight = null;
  });
  return inflight;
}

/** Play: start now when the engine is ready, otherwise wait for it and start by itself (no second tap). */
export async function playWhenReady(): Promise<void> {
  if (isPhysicsReady()) {
    tryStart();
    return;
  }
  if (!isPlayPending()) notePhysics('loading', true);
  await ensurePhysics();
}
