// The one rival tuning config. The round reads it once at startRound, so a change shows on the next round.
import { DEFAULT_RIVAL_CONFIG, type RivalConfig, assertRivalConfig } from '@gape/shared';

assertRivalConfig(DEFAULT_RIVAL_CONFIG); // startup invariant: the defaults written in code are valid

let current: Readonly<RivalConfig> = DEFAULT_RIVAL_CONFIG;

/** The config the next round will use. */
export function currentRivalConfig(): Readonly<RivalConfig> {
  return current;
}

/** Replace the config; throws (leaving the old one) when any field is out of range. */
export function setRivalConfig(config: RivalConfig): void {
  assertRivalConfig(config);
  current = Object.freeze({ ...config });
}
