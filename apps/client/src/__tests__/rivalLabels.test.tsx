// @vitest-environment happy-dom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetHoleEvents } from '../game/holeEvents';
import { clearRivals, makeRival, setRivals } from '../game/holes';
import { RivalLabels } from '../ui/RivalLabels';
import { noteOnScreen, registerChip, resetChipState, wasOnScreen } from '../ui/chipRegistry';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  setRivals([makeRival(0, { x: 0, z: 0 }), makeRival(1, { x: 5, z: 5 })]);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  clearRivals();
  resetChipState();
});

describe('RivalLabels re-renders', () => {
  it('keep the on-screen flag and the chip node (a HUD commit must not drop a toast)', () => {
    act(() => root.render(<RivalLabels />));
    const chip = host.querySelector('.rival-chip');
    noteOnScreen('1', true);
    for (let i = 0; i < 3; i++) act(() => root.render(<RivalLabels />));
    expect(wasOnScreen('1')).toBe(true);
    expect(host.querySelector('.rival-chip')).toBe(chip);
  });

  it('forget the flag when the chips unmount', () => {
    act(() => root.render(<RivalLabels />));
    noteOnScreen('1', true);
    act(() => root.render(null));
    expect(wasOnScreen('1')).toBe(false);
  });
});

describe('registerChip', () => {
  it('keeps the flag when the same node registers again, clears it for a new node or null', () => {
    const a = document.createElement('div');
    registerChip('1', a);
    noteOnScreen('1', true);
    registerChip('1', a);
    expect(wasOnScreen('1')).toBe(true);
    registerChip('1', document.createElement('div'));
    expect(wasOnScreen('1')).toBe(false);
    noteOnScreen('1', true);
    registerChip('1', null);
    expect(wasOnScreen('1')).toBe(false);
  });
});

describe('a round reset', () => {
  it('clears the on-screen flags, which survive re-renders now that chips keep their node', () => {
    act(() => root.render(<RivalLabels />));
    noteOnScreen('1', true);
    resetHoleEvents();
    expect(wasOnScreen('1')).toBe(false);
  });
});
