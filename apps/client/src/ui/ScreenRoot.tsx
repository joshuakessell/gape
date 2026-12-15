import { useEffect, useSyncExternalStore } from 'react';
import { subscribeSessionEvents } from '../game/session';
import { type HudSnapshot, getHud, subscribeHud } from '../game/store';
import { cueKey, liveMessage } from './format';
import { Hud } from './Hud';
import { PauseMenu } from './PauseMenu';
import { RivalLabels } from './RivalLabels';
import { Results } from './Results';
import { Title } from './Title';

/**
 * Playing and paused share one tree shape (a fragment holding the Hud first, the pause slot second and the rival name chip layer third), so a
 * pause never unmounts the Hud and replays its banner, "+Ns" pop and bar fill.
 */
export function ScreenView({ hud }: { hud: HudSnapshot }) {
  if (hud.screen === 'title') return <Title hud={hud} />;
  if (hud.screen === 'results') return <Results hud={hud} />;
  return (
    <>
      <Hud hud={hud} />
      {hud.screen === 'paused' && <PauseMenu reason={hud.pauseReason} />}
      <RivalLabels />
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
        {/* keyed per cue: a repeated message replaces the node, so it is announced again */}
        <span key={cueKey(hud)}>{liveMessage(hud)}</span>
      </p>
    </>
  );
}
