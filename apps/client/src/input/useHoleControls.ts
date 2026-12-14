import { keysToDir, isMoveKey, type MoveInput } from '@gape/shared';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect } from 'react';
import { holeState } from '../holeState';
import { clearStick, stick } from './stickState';

/** Tap/click the ground to set a seek target. */
function onGroundPointerDown(e: ThreeEvent<PointerEvent>): void {
  holeState.target = { x: e.point.x, z: e.point.z };
}

function onKey(e: KeyboardEvent, pressed: boolean): void {
  if (!isMoveKey(e.code)) return;
  e.preventDefault();
  if (!pressed) {
    holeState.pressed.delete(e.code);
    return;
  }
  holeState.pressed.add(e.code);
  holeState.target = null; // keyboard cancels an active tap-seek
}

function subscribeKeys(): () => void {
  const down = (e: KeyboardEvent): void => onKey(e, true);
  const up = (e: KeyboardEvent): void => onKey(e, false);
  // Clear held keys on focus loss / tab switch, else a missed keyup leaves the
  // hole drifting (the keyup fires on a window we're no longer listening to).
  const clear = (): void => {
    holeState.pressed.clear();
    clearStick();
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', clear);
    document.removeEventListener('visibilitychange', clear);
  };
}

/** This frame's movement input, read by the game loop. */
export function readMoveInput(): MoveInput {
  return { keyDir: keysToDir(holeState.pressed), target: holeState.target, stickDir: stick.dir };
}

/** Wires keyboard and tap input. */
export function useHoleControls(): { onGroundPointerDown: (e: ThreeEvent<PointerEvent>) => void } {
  useEffect(subscribeKeys, []);
  return { onGroundPointerDown };
}
