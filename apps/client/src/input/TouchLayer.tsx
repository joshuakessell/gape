import { type PointerEvent, type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getHud, subscribeHud } from '../game/store';
import { STICK, clearStick, setStickFromDrag } from './stickState';
import './touchLayer.css';

const HINT_SECONDS = 4;

interface Active {
  id: number;
  ox: number;
  oy: number;
}

interface StickRefs {
  ring: RefObject<HTMLDivElement | null>;
  knob: RefObject<HTMLDivElement | null>;
  active: RefObject<Active | null>;
}

function hintText(): string {
  return window.matchMedia('(pointer: fine)').matches ? 'WASD or arrow keys to move' : 'Drag anywhere to steer';
}

function showRing(ring: HTMLDivElement | null, x: number, y: number): void {
  if (!ring) return;
  ring.style.transition = 'none'; // visible on the touch-down frame, even mid-fade
  ring.style.transform = `translate(${x - STICK.maxRadius}px, ${y - STICK.maxRadius}px)`;
  ring.style.opacity = '1';
}

function moveKnob(knob: HTMLDivElement | null, x: number, y: number): void {
  if (knob) knob.style.transform = `translate(${x}px, ${y}px)`;
}

function endStick(refs: StickRefs): void {
  refs.active.current = null;
  clearStick();
  const ring = refs.ring.current;
  if (!ring) return;
  ring.style.transition = '';
  ring.style.opacity = '0';
}

const WINDOW_END_EVENTS = ['resize', 'orientationchange'] as const;
// Backstop: a release that lands outside the layer (after capture was lost)
// still ends the stick.
const WINDOW_RELEASE_EVENTS = ['pointerup', 'pointercancel'] as const;

/** Any interruption (resize, rotation, hidden tab, unmount) releases the stick. */
function useReleaseOnInterrupt(refs: StickRefs): void {
  useEffect(() => {
    const end = (): void => endStick(refs);
    const release = (e: globalThis.PointerEvent): void => {
      if (refs.active.current?.id === e.pointerId) end();
    };
    WINDOW_END_EVENTS.forEach((t) => window.addEventListener(t, end));
    WINDOW_RELEASE_EVENTS.forEach((t) => window.addEventListener(t, release));
    document.addEventListener('visibilitychange', end);
    return () => {
      WINDOW_END_EVENTS.forEach((t) => window.removeEventListener(t, end));
      WINDOW_RELEASE_EVENTS.forEach((t) => window.removeEventListener(t, release));
      document.removeEventListener('visibilitychange', end);
      clearStick();
    };
  }, [refs]);
}

/**
 * Capture can drop mid-drag with the button still down (seen with CDP input);
 * keep steering then and let pointerup/pointercancel end the stick.
 */
function stillHeld(e: PointerEvent<HTMLDivElement>): boolean {
  return e.type === 'lostpointercapture' && e.buttons !== 0;
}

function useStickHandlers(refs: StickRefs, onFirstTouch: () => void) {
  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (refs.active.current) return; // first finger only
    e.currentTarget.setPointerCapture(e.pointerId);
    refs.active.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
    showRing(refs.ring.current, e.clientX, e.clientY);
    moveKnob(refs.knob.current, 0, 0);
    onFirstTouch();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const a = refs.active.current;
    if (!a || a.id !== e.pointerId) return;
    const knob = setStickFromDrag(e.clientX - a.ox, e.clientY - a.oy);
    moveKnob(refs.knob.current, knob.x, knob.z);
  };
  const onEnd = (e: PointerEvent<HTMLDivElement>): void => {
    if (refs.active.current?.id === e.pointerId && !stillHeld(e)) endStick(refs);
  };
  return { onPointerDown, onPointerMove, onPointerUp: onEnd, onPointerCancel: onEnd, onLostPointerCapture: onEnd };
}

function StickSurface({ elapsed }: { elapsed: number }) {
  const ring = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const active = useRef<Active | null>(null);
  const [refs] = useState<StickRefs>(() => ({ ring, knob, active }));
  const [touched, setTouched] = useState(false);
  useReleaseOnInterrupt(refs);
  const handlers = useStickHandlers(refs, () => setTouched(true));
  return (
    <div className="touch-layer" onContextMenu={(e) => e.preventDefault()} {...handlers}>
      <div ref={ring} className="stick-ring">
        <div ref={knob} className="stick-knob" />
      </div>
      {!touched && elapsed < HINT_SECONDS && <p className="touch-hint">{hintText()}</p>}
    </div>
  );
}

/** Floating touch stick over the play area; mounted only while a round is playing. */
export function TouchLayer() {
  const hud = useSyncExternalStore(subscribeHud, getHud);
  if (hud.screen !== 'playing') return null;
  return <StickSurface elapsed={hud.elapsed} />;
}
