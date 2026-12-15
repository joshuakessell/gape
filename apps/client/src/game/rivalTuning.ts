// The one rival tuning config. The round reads it once at startRound, so a change shows on the next round.
import { DEFAULT_RIVAL_CONFIG, type RivalConfig, assertRivalConfig, sanitizeRivalConfig } from '@gape/shared';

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

/** The numbers under ?rivals=, ?aggr= and ?speed=; nothing at all unless dev is true (production ignores the query). */
export function readUrlOverrides(search: string, dev: boolean): Partial<Record<keyof RivalConfig, number>> {
  if (!dev) return {};
  const params = new URLSearchParams(search);
  const out: Partial<Record<keyof RivalConfig, number>> = {};
  const keys = [['rivals', 'count'], ['aggr', 'aggression'], ['speed', 'speed']] as const;
  for (const [key, field] of keys) {
    const raw = params.get(key);
    if (raw !== null) out[field] = Number(raw);
  }
  return out;
}

/** Apply the DEV query overrides over the current config; bad values are clamped or ignored, never thrown. */
export function applyRivalOverrides(search: string, dev: boolean): void {
  const raw = readUrlOverrides(search, dev);
  if (Object.keys(raw).length > 0) setRivalConfig(sanitizeRivalConfig(raw, current));
}
