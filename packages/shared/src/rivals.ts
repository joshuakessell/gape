/** Tuning for the rival holes in a round. */
export interface RivalConfig {
  /** How many rivals roam the city, 0..MAX_RIVALS. */
  count: number;
  /** 0..1: how readily a rival hunts a smaller hole instead of grazing props. */
  aggression: number;
  /** Rival speed as a factor of the player's speed, in (0, MAX_RIVAL_SPEED]. */
  speed: number;
}

/** One rim colour per rival (UI-SPEC), so no more than seven. */
export const MAX_RIVALS = 7;
/** Holes in a round, player included: the shader and lip slot count. */
export const MAX_HOLES = MAX_RIVALS + 1;
/** Sanitiser floor: a rival never stands still. */
export const MIN_RIVAL_SPEED = 0.1;
/** Keeps a rival's largest one-frame move under the ring teleport distance. */
export const MAX_RIVAL_SPEED = 1.25;

/** Three rivals, middling hunger, about two thirds of the player's speed (balance pass, see 04-BALANCE.md). */
export const DEFAULT_RIVAL_CONFIG: Readonly<RivalConfig> = Object.freeze({
  count: 3,
  aggression: 0.5,
  speed: 0.65,
});

function fail(field: string, rule: string): never {
  throw new Error(`invalid rival config: ${field} ${rule}`);
}

/** Startup check for a config written in code; throws a named error on any bad field. */
export function assertRivalConfig(config: RivalConfig): void {
  const { count, aggression, speed } = config;
  if (!Number.isInteger(count) || count < 0 || count > MAX_RIVALS) {
    fail('count', `must be an integer from 0 to ${MAX_RIVALS}`);
  }
  if (!Number.isFinite(aggression) || aggression < 0 || aggression > 1) fail('aggression', 'must be from 0 to 1');
  if (!Number.isFinite(speed) || speed <= 0 || speed > MAX_RIVAL_SPEED) {
    fail('speed', `must be above 0 and at most ${MAX_RIVAL_SPEED}`);
  }
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The clamped value, or the fallback when the input is missing or not a finite number. */
function pick(raw: number | undefined, fallback: number, range: readonly [number, number]): number {
  return raw === undefined || !Number.isFinite(raw) ? fallback : clamp(raw, range[0], range[1]);
}

/** Clamp untrusted values field by field onto a base config; never throws. */
export function sanitizeRivalConfig(raw: Partial<Record<keyof RivalConfig, number | undefined>>, base: RivalConfig): RivalConfig {
  const count = pick(raw.count, base.count, [0, MAX_RIVALS]);
  return {
    count: Math.round(count),
    aggression: pick(raw.aggression, base.aggression, [0, 1]),
    speed: pick(raw.speed, base.speed, [MIN_RIVAL_SPEED, MAX_RIVAL_SPEED]),
  };
}
