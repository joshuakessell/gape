import { endRound } from '@gape/shared';
import { publishHud, round } from './game/session';
import { modelCounts } from './models/store';
import { warmupDone } from './models/warmup';

// Test-only window hooks for packages/e2e. main.tsx imports this module only inside a VITE_E2E build-time condition,
// so a normal production build drops both the branch and this file's chunk.

interface E2eHooks {
  /** End the running or paused round now, as if the clock ran out. */
  endRoundNow(): void;
  /** Slot-model progress: ready, failed and total. */
  modelsReady(): { ready: number; failed: number; total: number };
  /** True once the shader warm-up has run. */
  warmedUp(): boolean;
}

const hooks: E2eHooks = {
  endRoundNow: () => {
    round.state = endRound(round.state, 'timeout');
    publishHud();
  },
  modelsReady: modelCounts,
  warmedUp: warmupDone,
};

export function installE2eHooks(): void {
  (window as unknown as { __gape: E2eHooks }).__gape = hooks;
}
