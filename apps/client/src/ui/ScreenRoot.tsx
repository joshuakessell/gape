import { TIERS } from '@gape/shared';
import { useEffect, useSyncExternalStore } from 'react';
import { pauseGame, startRound, subscribeSessionEvents, toTitle } from '../game/session';
import { type HudSnapshot, getHud, subscribeHud } from '../game/store';
import { PauseMenu } from './PauseMenu';

function formatClock(totalSeconds: number): string {
  const whole = Math.floor(Math.max(0, totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function TitleScreen() {
  return (
    <div className="screen screen--title" role="dialog" aria-modal="true">
      <h1>GAPE</h1>
      <p>Swallow the city!</p>
      <button type="button" className="btn btn--primary" onClick={startRound}>
        Play
      </button>
    </div>
  );
}

function RoundHud({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="hud">
      <button type="button" className="btn hud__pause" aria-label="Pause" onClick={() => pauseGame('manual')}>
        <span className="hud__pause-bar" />
        <span className="hud__pause-bar" />
      </button>
      <div>{formatClock(hud.secondsLeft)}</div>
      <div>
        {hud.score} / {hud.benchmark}
      </div>
      {hud.extensionSeq > 0 && (
        <span key={hud.extensionSeq} className="hud__extension">
          +{hud.extensionSeconds}s
        </span>
      )}
    </div>
  );
}

function ResultsScreen({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="screen screen--results" role="dialog" aria-modal="true">
      <h2>{hud.endReason === 'cleared' ? 'City cleared!' : "Time's up!"}</h2>
      <p>Score {hud.score}</p>
      <p>Stage reached {TIERS[hud.tier]?.name ?? ''}</p>
      <p>Time survived {formatClock(hud.elapsed)}</p>
      <button type="button" className="btn btn--primary" onClick={startRound}>
        Play Again
      </button>
      <button type="button" className="btn" onClick={toTitle}>
        Back to Title
      </button>
    </div>
  );
}

/** Title, in-round HUD and Results overlays, chosen by the store's screen. */
export function ScreenRoot() {
  const hud = useSyncExternalStore(subscribeHud, getHud);
  useEffect(subscribeSessionEvents, []);
  if (hud.screen === 'title') return <TitleScreen />;
  if (hud.screen === 'playing') return <RoundHud hud={hud} />;
  if (hud.screen === 'results') return <ResultsScreen hud={hud} />;
  return (
    <>
      <RoundHud hud={hud} />
      <PauseMenu reason={hud.pauseReason} />
    </>
  );
}
