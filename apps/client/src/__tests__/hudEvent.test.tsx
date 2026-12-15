import { type ReactElement, type ReactNode, isValidElement } from 'react';
import { describe, expect, it } from 'vitest';
import type { HoleEvent } from '../game/holeEvents';
import { type HudSnapshot, INITIAL_HUD } from '../game/store';
import { EventToast, Hud } from '../ui/Hud';

const rusty = { name: 'Rusty', color: '#E8573C' };
const gulp = { name: 'Gulp', color: '#3C9BE8' };
const chomp = { name: 'Chomp', color: '#8BC34A' };

const withEvent = (holeEvent: HoleEvent | null, eventSeq = 1): HudSnapshot => ({
  ...INITIAL_HUD,
  screen: 'playing',
  eventSeq,
  holeEvent,
});

// Flatten a rendered element tree: call function components, keep host elements.
function walk(node: ReactNode, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) node.forEach((n) => walk(n, out));
  else if (isValidElement(node)) {
    const el = node as ReactElement<{ children?: ReactNode }>;
    if (typeof el.type === 'function') return walk((el.type as (p: unknown) => ReactNode)(el.props), out);
    out.push(el);
    walk(el.props.children, out);
  }
  return out;
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (!isValidElement(node)) return '';
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (typeof el.type === 'function') return textOf((el.type as (p: unknown) => ReactNode)(el.props));
  return textOf(el.props.children);
}

const props = (el: ReactElement) => el.props as { className?: string; 'aria-hidden'?: string };
const swatches = (el: ReactElement) => walk(el).filter((n) => props(n).className === 'hud__event-swatch');

describe('EventToast', () => {
  it('shows a "you" toast with one swatch, and the name in strong', () => {
    const toast = EventToast({ hud: withEvent({ kind: 'you', victims: [rusty] }) }) as ReactElement;
    expect(props(toast).className).toBe('hud__event hud__event--you');
    expect(props(toast)['aria-hidden']).toBe('true');
    expect(textOf(toast)).toBe('You swallowed  Rusty!');
    expect(swatches(toast)).toHaveLength(1);
    expect(walk(toast).some((n) => n.type === 'strong')).toBe(true);
  });

  it('shows a plural "you" toast with no swatch', () => {
    const toast = EventToast({ hud: withEvent({ kind: 'you', victims: [rusty, gulp] }) }) as ReactElement;
    expect(textOf(toast)).toBe('You swallowed 2 rivals!');
    expect(swatches(toast)).toHaveLength(0);
  });

  it('shows a rival toast with both names and two swatches', () => {
    const toast = EventToast({ hud: withEvent({ kind: 'rival', eater: gulp, victim: chomp }) }) as ReactElement;
    expect(props(toast).className).toBe('hud__event hud__event--rival');
    expect(textOf(toast)).toBe(' Gulp swallowed  Chomp');
    expect(swatches(toast)).toHaveLength(2);
  });

  it('is keyed on eventSeq so a newer event replays it', () => {
    const a = EventToast({ hud: withEvent({ kind: 'you', victims: [rusty] }, 1) }) as ReactElement;
    const b = EventToast({ hud: withEvent({ kind: 'you', victims: [rusty] }, 2) }) as ReactElement;
    expect([a.key, b.key]).toEqual(['1', '2']);
  });

  it('renders nothing before the first event', () => {
    expect(EventToast({ hud: withEvent(null, 0) })).toBeNull();
    expect(EventToast({ hud: withEvent({ kind: 'you', victims: [rusty] }, 0) })).toBeNull();
  });
});

describe('Hud', () => {
  it('puts the toast last, after the stage banner', () => {
    const hud = { ...withEvent({ kind: 'you', victims: [rusty] }), stageSeq: 1 };
    const root = Hud({ hud }) as ReactElement<{ children: ReactNode[] }>;
    const last = root.props.children[root.props.children.length - 1] as ReactElement;
    expect(last.type).toBe(EventToast);
  });
});
