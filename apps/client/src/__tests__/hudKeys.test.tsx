// @vitest-environment happy-dom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type HudSnapshot, INITIAL_HUD } from '../game/store';
import { Hud, Timer } from '../ui/Hud';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
let errors: { mock: { calls: unknown[][] }; mockRestore: () => void };

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  errors.mockRestore();
});

const extended = (extensionSeq: number): HudSnapshot => ({ ...INITIAL_HUD, screen: 'playing', extensionSeq, extensionSeconds: 10 });
const keyWarnings = (): unknown[][] => errors.mock.calls.filter((call) => String(call[0]).includes('same key'));

describe('HUD keys', () => {
  it('give the timer and its extension pop different keys, so a time extension warns about nothing', () => {
    act(() => root.render(<Timer hud={extended(0)} />));
    act(() => root.render(<Timer hud={extended(1)} />));
    act(() => root.render(<Timer hud={extended(2)} />));
    expect(host.querySelector('.hud__extension')?.textContent).toBe('+10s');
    expect(host.querySelectorAll('.hud__timer')).toHaveLength(1);
    expect(keyWarnings()).toEqual([]);
  });

  it('render the whole HUD through several extensions without a duplicate key warning', () => {
    for (const seq of [0, 1, 2, 3]) act(() => root.render(<Hud hud={extended(seq)} />));
    expect(keyWarnings()).toEqual([]);
  });
});
