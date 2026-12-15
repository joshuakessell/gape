// Pure UI formatting. Title Case for stage names lives here, not in
// @gape/shared, because it is presentation only.
import { TIERS } from '@gape/shared';
import type { HoleEvent, Place } from '../game/holeEvents';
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

/** Live-region text for a stage-up, e.g. "Stage up! Manhole". */
export function stageUpText(tier: number): string {
  return `Stage up! ${stageName(tier)}`;
}

/** Results heading when a rival swallowed the player, e.g. "Swallowed by Rusty!". */
export function swallowedByHeading(name: string): string {
  return `Swallowed by ${name}!`;
}

// True when the round ended by a rival swallowing the player and the swallower's name is known.
function swallowedEnd(hud: HudSnapshot): boolean {
  return hud.endReason === 'swallowed' && !!hud.swallowedBy;
}

/** Toast and live-region text for a swallow event, e.g. "You swallowed Rusty!" or "Gulp swallowed Chomp". */
export function swallowToastText(event: HoleEvent): string {
  if (event.kind === 'rival') return `${event.eater.name} swallowed ${event.victim.name}`;
  const [first] = event.victims;
  if (event.victims.length === 1 && first) return `You swallowed ${first.name}!`;
  return `You swallowed ${event.victims.length} rivals!`;
}

// The live text while playing: stage-up beats swallow, swallow beats goal (the session sets the last cue).
function playingMessage(hud: HudSnapshot): string {
  if (hud.lastCue === 'stage' && hud.stageSeq > 0) return stageUpText(hud.tier);
  if (hud.lastCue === 'hole' && hud.holeEvent) return swallowToastText(hud.holeEvent);
  if (hud.lastCue === 'goal' && hud.extensionSeq > 0) {
    return `Goal reached, plus ${hud.extensionSeconds} seconds`;
  }
  return '';
}

/**
 * Polite live-region text: stage-ups, swallows, goals and the round ending, never the ticking
 * timer. Cues are events: the session clears the last cue on resume, so a resume
 * never speaks an old one.
 */
export function liveMessage(hud: HudSnapshot): string {
  if (hud.screen === 'results') return swallowedEnd(hud) ? `${swallowedByHeading(hud.swallowedBy!)} Round over` : 'Round over';
  return hud.screen === 'playing' ? playingMessage(hud) : '';
}

/** Changes with every cue, so two identical messages in a row still replace the live-region node. */
export function cueKey(hud: HudSnapshot): number {
  return hud.extensionSeq + hud.stageSeq + hud.eventSeq;
}

/** Friendly gap to the goal; '' once the goal is met. */
export function pointsShortLine(score: number, goal: number): string {
  const n = goal - score;
  if (n <= 0) return '';
  return `You were ${n} ${n === 1 ? 'point' : 'points'} short of ${goal}.`;
}

/** Stage reached, e.g. "Stage 3: Sinkhole". */
export function stageLabel(tier: number): string {
  return `Stage ${tier + 1}: ${stageName(tier)}`;
}

export function resultsHeading(hud: HudSnapshot): string {
  if (swallowedEnd(hud)) return swallowedByHeading(hud.swallowedBy!);
  if (hud.score === 0) return 'Nothing swallowed!';
  return hud.endReason === 'cleared' ? 'City cleared!' : "Time's up!";
}

export function resultsSubline(hud: HudSnapshot): string {
  if (hud.score === 0) return 'Drag onto the small stuff first, then work your way up.';
  if (hud.endReason === 'cleared') return 'You ate everything in sight.';
  return pointsShortLine(hud.score, hud.benchmark);
}

/** English ordinal: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/** The place line, e.g. "2nd of 4". */
export function placeLine(place: Readonly<Place>): string {
  return `${ordinal(place.rank)} of ${place.total}`;
}

/** One Results stat: its label and value. */
export interface StatRow {
  label: string;
  value: string;
}

/** The Results stats, Place first when the round had rivals, then Stage reached and Time survived. */
export function statRows(hud: HudSnapshot): StatRow[] {
  const rows: StatRow[] = [
    { label: 'Stage reached', value: stageLabel(hud.tier) },
    { label: 'Time survived', value: formatClock(hud.elapsed) },
  ];
  if (hud.rivalCount > 0 && hud.place) rows.unshift({ label: 'Place', value: placeLine(hud.place) });
  return rows;
}
