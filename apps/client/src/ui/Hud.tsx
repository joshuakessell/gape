import { benchmarkProgress } from '@gape/shared';
import type { CSSProperties } from 'react';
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

function Timer({ hud }: { hud: HudSnapshot }) {
  const low = isLowTime(hud.secondsLeft) ? ' hud__timer--low' : '';
  return (
    <div className="hud__timer-wrap">
      {/* keyed so an extension replays the pop */}
      <div key={hud.extensionSeq} className={`hud__timer${low}`}>
        {formatClock(hud.secondsLeft)}
      </div>
      {hud.extensionSeq > 0 && (
        <span key={hud.extensionSeq} className="hud__extension">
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

/** In-round HUD: stage chip, timer pill with +Ns pop, pause button, benchmark bar. */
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
    </div>
  );
}
