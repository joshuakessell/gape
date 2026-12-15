// The one rival tuning config. The round reads it once at startRound, so a change shows on the next round.
import { DEFAULT_RIVAL_CONFIG, OPENING_GRACE, type RivalConfig, assertRivalConfig, sanitizeRivalConfig } from '@gape/shared';

assertRivalConfig(DEFAULT_RIVAL_CONFIG); // startup invariant: the defaults written in code are valid

let current: Readonly<RivalConfig> = DEFAULT_RIVAL_CONFIG;
let grace = OPENING_GRACE;

/** Opening seconds in which rivals hunt nobody and the player cannot be swallowed; OPENING_GRACE unless a DEV override shortened it. */
export function graceSeconds(): number {
  return grace;
}

/** Set the grace, clamped to 0..OPENING_GRACE (it can be shortened, never lengthened); a non-number is ignored. */
export function setGraceSeconds(seconds: number): void {
  if (Number.isFinite(seconds)) grace = Math.min(OPENING_GRACE, Math.max(0, seconds));
}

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
    if (raw !== null && raw.trim() !== '') out[field] = Number(raw);
  }
  return out;
}

/** The seconds under ?grace= in a DEV build (for provoking swallow toasts early); undefined in production or when absent or empty. */
export function readGraceOverride(search: string, dev: boolean): number | undefined {
  const raw = dev ? new URLSearchParams(search).get('grace') : null;
  return raw === null || raw.trim() === '' ? undefined : Number(raw);
}

/** Apply the DEV query overrides over the current config; bad values are clamped or ignored, never thrown. */
export function applyRivalOverrides(search: string, dev: boolean): void {
  const seconds = readGraceOverride(search, dev);
  if (seconds !== undefined) setGraceSeconds(seconds);
  const raw = readUrlOverrides(search, dev);
  if (Object.keys(raw).length > 0) setRivalConfig(sanitizeRivalConfig(raw, current));
}
