// Pure UI formatting. Title Case for stage names lives here, not in
// @gape/shared, because it is presentation only.
import { TIERS } from '@gape/shared';
import type { HudSnapshot } from '../game/store';

/** Seconds as M:SS, floored, never negative. */
export function formatClock(totalSeconds: number): string {
  const whole = Math.floor(Math.max(0, totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Stage name in Title Case, or '' past the last stage. */
export function stageName(tier: number): string {
  const name = TIERS[tier]?.name ?? '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Screen-reader label for the stage chip, e.g. "Stage 2, manhole". */
export function stageAria(tier: number): string {
  return `Stage ${tier + 1}, ${stageName(tier).toLowerCase()}`;
}

/** Screen-reader label for the bar caption. */
export function captionAria(score: number, benchmark: number): string {
  return `Score ${score} of ${benchmark} for the next goal`;
}

/** The timer turns red and pulses from this many seconds left. */
export const LOW_TIME_SECONDS = 10;

export function isLowTime(secondsLeft: number): boolean {
  return secondsLeft <= LOW_TIME_SECONDS;
}

/** Polite live-region text: goals and the round ending, never the ticking timer. */
export function liveMessage(hud: HudSnapshot): string {
  if (hud.screen === 'results') return 'Round over';
  if (hud.screen === 'playing' && hud.extensionSeq > 0) {
    return `Goal reached, plus ${hud.extensionSeconds} seconds`;
  }
  return '';
}
