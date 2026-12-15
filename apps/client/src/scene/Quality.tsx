import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { getHud, type Screen } from '../game/store';
import { stepGovernor } from './quality';
import { disturbQuality, isSuppressed, liveGovernor } from './qualityState';

/**
 * Feeds the DPR governor once per frame and applies a step with setDpr. R3F runs frame callbacks before its
 * own render and applies setDpr synchronously, so the resize lands before the same frame is drawn. The
 * Canvas dpr prop is a constant, so a React re-render never undoes a step.
 */
export function Quality() {
  const setDpr = useThree((s) => s.setDpr);
  const lastScreen = useRef<Screen>(getHud().screen);
  useFrame((_, delta) => {
    const now = performance.now();
    const { screen } = getHud();
    if (screen === 'playing' && lastScreen.current !== 'playing') disturbQuality(now);
    lastScreen.current = screen;
    const hidden = document.visibilityState === 'hidden';
    const sample = { frameMs: delta * 1000, nowMs: now, suppressed: isSuppressed({ screen, hidden }) };
    const g = liveGovernor();
    if (stepGovernor(g, sample)) setDpr(g.tier);
  });
  return null;
}
