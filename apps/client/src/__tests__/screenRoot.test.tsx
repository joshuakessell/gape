import { Fragment, type ReactElement, type ReactNode, isValidElement } from 'react';
import { describe, expect, it } from 'vitest';
import { type HudSnapshot, INITIAL_HUD } from '../game/store';
import { Hud } from '../ui/Hud';
import { PauseMenu } from '../ui/PauseMenu';
import { RivalLabels } from '../ui/RivalLabels';
import { ScreenView } from '../ui/ScreenRoot';

// No DOM in this suite, so check what React reconciles on: the root element type and
// the Hud's slot. Same type at the same slot means the Hud is kept, not remounted.
const playing: HudSnapshot = { ...INITIAL_HUD, screen: 'playing', stageSeq: 1 };
const paused: HudSnapshot = { ...playing, screen: 'paused', pauseReason: 'manual' };

function slots(hud: HudSnapshot): { root: ReactElement; children: ReactNode[] } {
  const root = ScreenView({ hud }) as ReactElement<{ children: ReactNode[] }>;
  return { root, children: root.props.children };
}

describe('ScreenView', () => {
  it('keeps the Hud in the same slot of the same root type across pause and resume', () => {
    const a = slots(playing);
    const b = slots(paused);
    expect(a.root.type).toBe(Fragment);
    expect(b.root.type).toBe(a.root.type);
    expect((a.children[0] as ReactElement).type).toBe(Hud);
    expect((b.children[0] as ReactElement).type).toBe(Hud);
  });

  it('shows the pause menu only while paused', () => {
    expect(slots(playing).children[1]).toBe(false);
    const menu = slots(paused).children[1];
    expect(isValidElement(menu) && menu.type).toBe(PauseMenu);
  });

  it('keeps the rival name chip layer third, playing and paused', () => {
    for (const hud of [playing, paused]) {
      const third = slots(hud).children[2];
      expect(isValidElement(third) && third.type).toBe(RivalLabels);
    }
  });
});
