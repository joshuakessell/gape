import { benchmarkProgress } from '@gape/shared';
import type { CSSProperties } from 'react';
import type { HoleEvent, HoleRef } from '../game/holeEvents';
import { pauseGame } from '../game/session';
import type { HudSnapshot } from '../game/store';
import { captionAria, formatClock, isLowTime, stageAria, stageName } from './format';

function PauseButton() {
  return (
    <button type="button" className="btn hud__pause" aria-label="Pause" onClick={() => pauseGame('manual')}>
      <span className="hud__pause-bar" />
      <span className="hud__pause-bar" />
    </button>
  );
}

/** The clock and, after a time extension, its "+Ns" pop. The two are siblings, so each key needs its own prefix. */
export function Timer({ hud }: { hud: HudSnapshot }) {
  const low = isLowTime(hud.secondsLeft) ? ' hud__timer--low' : '';
  return (
    <div className="hud__timer-wrap">
      {/* keyed so an extension replays the pop */}
      <div key={`timer-${hud.extensionSeq}`} className={`hud__timer${low}`}>
        {formatClock(hud.secondsLeft)}
      </div>
      {hud.extensionSeq > 0 && (
        <span key={`extension-${hud.extensionSeq}`} className="hud__extension">
          +{hud.extensionSeconds}s
        </span>
      )}
    </div>
  );
}

function BenchmarkBar({ hud }: { hud: HudSnapshot }) {
  const fill = benchmarkProgress(hud.score, hud.prevBenchmark, hud.benchmark);
  return (
    <div className="hud__bar">
      <div key={hud.benchmark} className="hud__bar-fill" style={{ '--fill': fill } as CSSProperties} />
      <span className="hud__caption" aria-label={captionAria(hud.score, hud.benchmark)}>
        {hud.score} / {hud.benchmark}
      </span>
    </div>
  );
}

// Keyed on stageSeq so each stage-up remounts it and replays the animation. Hidden
// from assistive tech: the polite live region speaks the same text.
function StageBanner({ hud }: { hud: HudSnapshot }) {
  return (
    <div key={hud.stageSeq} className="hud__stage-banner" aria-hidden="true">
      <span className="hud__stage-banner-label">Stage up!</span>
      <span className="hud__stage-banner-name">{stageName(hud.tier)}</span>
    </div>
  );
}

// A 12px dot in a rival's rim colour; the colour only travels in a custom property.
function Swatch({ color }: { color: string }) {
  return <span className="hud__event-swatch" style={{ '--rim': color } as CSSProperties} />;
}

function YouLine({ victims }: { victims: readonly HoleRef[] }) {
  const [one] = victims;
  if (victims.length !== 1 || !one) return <>You swallowed {victims.length} rivals!</>;
  return (
    <>
      You swallowed <Swatch color={one.color} /> <strong>{one.name}</strong>!
    </>
  );
}

function RivalLine({ event }: { event: Extract<HoleEvent, { kind: 'rival' }> }) {
  return (
    <>
      <Swatch color={event.eater.color} /> {event.eater.name} swallowed <Swatch color={event.victim.color} /> {event.victim.name}
    </>
  );
}

/**
 * The swallow toast: keyed on eventSeq so a newer event replays it. Hidden from assistive tech:
 * the polite live region speaks the same text.
 */
export function EventToast({ hud }: { hud: HudSnapshot }) {
  const event = hud.holeEvent;
  if (hud.eventSeq <= 0 || !event) return null;
  return (
    <div key={hud.eventSeq} className={`hud__event hud__event--${event.kind}`} aria-hidden="true">
      {event.kind === 'you' ? <YouLine victims={event.victims} /> : <RivalLine event={event} />}
    </div>
  );
}

/** In-round HUD: stage chip, timer pill with +Ns pop, pause button, benchmark bar, stage-up banner, swallow toast. */
export function Hud({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="hud">
      <div className="hud__row">
        <div key={hud.tier} className="hud__chip" aria-label={stageAria(hud.tier)}>
          {stageName(hud.tier)}
        </div>
        <Timer hud={hud} />
        <PauseButton />
      </div>
      <BenchmarkBar hud={hud} />
      {hud.stageSeq > 0 && <StageBanner hud={hud} />}
      <EventToast hud={hud} />
    </div>
  );
}
