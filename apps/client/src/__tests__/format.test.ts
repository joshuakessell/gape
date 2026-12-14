import { describe, expect, it } from 'vitest';
import { INITIAL_HUD } from '../game/store';
import { LOW_TIME_SECONDS, captionAria, formatClock, isLowTime, liveMessage, stageAria, stageName } from '../ui/format';

describe('formatClock', () => {
  it('floors and zero-pads M:SS', () => {
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(9)).toBe('0:09');
    expect(formatClock(60)).toBe('1:00');
    expect(formatClock(600)).toBe('10:00');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(59.9)).toBe('0:59');
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('stage labels', () => {
  it('title-cases stage names and is empty out of range', () => {
    expect(stageName(0)).toBe('Pothole');
    expect(stageName(2)).toBe('Sinkhole');
    expect(stageName(4)).toBe('Abyss');
    expect(stageName(99)).toBe('');
  });

  it('builds screen-reader labels', () => {
    expect(stageAria(1)).toBe('Stage 2, manhole');
    expect(captionAria(42, 51)).toBe('Score 42 of 51 for the next goal');
  });
});

describe('isLowTime', () => {
  it('starts at exactly 10 seconds', () => {
    expect(LOW_TIME_SECONDS).toBe(10);
    expect(isLowTime(11)).toBe(false);
    expect(isLowTime(10)).toBe(true);
    expect(isLowTime(1)).toBe(true);
  });
});

describe('liveMessage', () => {
  it('announces round end and goals, nothing otherwise', () => {
    expect(liveMessage({ ...INITIAL_HUD, screen: 'results' })).toBe('Round over');
    expect(liveMessage({ ...INITIAL_HUD, screen: 'playing' })).toBe('');
    expect(liveMessage({ ...INITIAL_HUD, screen: 'playing', extensionSeq: 2, extensionSeconds: 40 })).toBe(
      'Goal reached, plus 40 seconds',
    );
  });
});
