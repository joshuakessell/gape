import { useEffect, useSyncExternalStore } from 'react';
import { startRound, subscribeSessionEvents, toTitle } from '../game/session';
import { type HudSnapshot, getHud, subscribeHud } from '../game/store';
import { formatClock, liveMessage, stageName } from './format';
import { Hud } from './Hud';
import { PauseMenu } from './PauseMenu';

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

function ResultsScreen({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="screen screen--results" role="dialog" aria-modal="true">
      <h2>{hud.endReason === 'cleared' ? 'City cleared!' : "Time's up!"}</h2>
      <p>Score {hud.score}</p>
      <p>Stage reached {stageName(hud.tier)}</p>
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

function ScreenView({ hud }: { hud: HudSnapshot }) {
  if (hud.screen === 'title') return <TitleScreen />;
  if (hud.screen === 'results') return <ResultsScreen hud={hud} />;
  if (hud.screen === 'playing') return <Hud hud={hud} />;
  return (
    <>
      <Hud hud={hud} />
      <PauseMenu reason={hud.pauseReason} />
    </>
  );
}

/** Title, in-round HUD and Results overlays, chosen by the store's screen. */
export function ScreenRoot() {
  const hud = useSyncExternalStore(subscribeHud, getHud);
  useEffect(subscribeSessionEvents, []);
  return (
    <>
      <ScreenView hud={hud} />
      <p className="sr-only" aria-live="polite">
        {liveMessage(hud)}
      </p>
    </>
  );
}
