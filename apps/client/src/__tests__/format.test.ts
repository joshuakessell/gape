import { describe, expect, it } from 'vitest';
import { RIVAL_NAMES } from '../content/rivals';
import { INITIAL_HUD } from '../game/store';
import {
  LOW_TIME_SECONDS,
  captionAria,
  cueKey,
  formatClock,
  isLowTime,
  liveMessage,
  ordinal,
  placeLine,
  statRows,
  swallowToastText,
  pointsShortLine,
  resultsHeading,
  resultsSubline,
  stageAria,
  stageLabel,
  stageName,
  stageUpText,
  swallowedByHeading,
} from '../ui/format';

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
    const goal = { ...INITIAL_HUD, screen: 'playing' as const, lastCue: 'goal' as const };
    expect(liveMessage({ ...goal, extensionSeq: 2, extensionSeconds: 40 })).toBe('Goal reached, plus 40 seconds');
  });
});

describe('results copy', () => {
  const ended = { ...INITIAL_HUD, screen: 'results' as const, endReason: 'timeout' as const };

  it('names the swallower first, whatever the score', () => {
    const eaten = { ...ended, endReason: 'swallowed' as const, swallowedBy: 'Rusty' };
    expect(swallowedByHeading('Gobbler')).toBe('Swallowed by Gobbler!');
    expect(resultsHeading(eaten)).toBe('Swallowed by Rusty!');
    expect(resultsHeading({ ...eaten, score: 42 })).toBe('Swallowed by Rusty!');
    expect(liveMessage(eaten)).toBe('Swallowed by Rusty! Round over');
    expect(liveMessage(ended)).toBe('Round over');
    expect(resultsHeading({ ...ended, score: 42 })).toBe("Time's up!");
  });

  it('says how many points short, singular for one', () => {
    expect(pointsShortLine(50, 51)).toBe('You were 1 point short of 51.');
    expect(pointsShortLine(42, 51)).toBe('You were 9 points short of 51.');
    expect(pointsShortLine(51, 51)).toBe('');
  });

  it('labels the stage reached', () => {
    expect(stageLabel(2)).toBe('Stage 3: Sinkhole');
    expect(stageLabel(0)).toBe('Stage 1: Pothole');
  });

  it('picks the heading by score and end reason', () => {
    expect(resultsHeading({ ...ended, score: 42 })).toBe("Time's up!");
    expect(resultsHeading({ ...ended, endReason: 'cleared', score: 1050 })).toBe('City cleared!');
    expect(resultsHeading({ ...ended, score: 0 })).toBe('Nothing swallowed!');
  });

  it('picks the sub-line by score and end reason', () => {
    expect(resultsSubline({ ...ended, score: 0 })).toBe('Drag onto the small stuff first, then work your way up.');
    expect(resultsSubline({ ...ended, endReason: 'cleared', score: 1050 })).toBe('You ate everything in sight.');
    expect(resultsSubline({ ...ended, score: 42, benchmark: 51 })).toBe('You were 9 points short of 51.');
  });
});

describe('stage-up live text', () => {
  it('builds the stage-up text', () => {
    expect(stageUpText(1)).toBe('Stage up! Manhole');
  });

  it('keeps goal announcements and prefers the stage-up when that was the last cue', () => {
    const playing = { ...INITIAL_HUD, screen: 'playing' as const };
    const goal = { ...playing, lastCue: 'goal' as const, extensionSeq: 2, extensionSeconds: 40 };
    expect(liveMessage(goal)).toBe('Goal reached, plus 40 seconds');
    expect(liveMessage({ ...goal, lastCue: 'stage', stageSeq: 1, tier: 2 })).toBe('Stage up! Sinkhole');
    expect(liveMessage({ ...playing, lastCue: 'stage', stageSeq: 0 })).toBe('');
  });
});

describe('live-region cues as events', () => {
  const goal = { ...INITIAL_HUD, screen: 'playing' as const, lastCue: 'goal' as const, extensionSeconds: 20 };

  it('gives two identical goal messages two different keys, so both are announced', () => {
    const first = { ...goal, extensionSeq: 1 };
    const second = { ...goal, extensionSeq: 2 };
    expect(liveMessage(second)).toBe(liveMessage(first));
    expect(cueKey(second)).not.toBe(cueKey(first));
  });

  it('counts goals and stage-ups on the same key', () => {
    expect(cueKey({ ...goal, extensionSeq: 1, stageSeq: 1 })).toBe(2);
  });

  it('stays silent when the cue was cleared, or while paused', () => {
    expect(liveMessage({ ...goal, extensionSeq: 2, lastCue: null })).toBe('');
    expect(liveMessage({ ...goal, extensionSeq: 2, screen: 'paused' })).toBe('');
  });
});

describe('RIVAL_NAMES', () => {
  it('has seven unique Title Case names of 4 to 8 letters with no spaces', () => {
    expect(RIVAL_NAMES).toHaveLength(7);
    expect(new Set(RIVAL_NAMES).size).toBe(7);
    for (const name of RIVAL_NAMES) expect(name).toMatch(/^[A-Z][a-z]{3,7}$/);
  });

  it('never repeats a stage name, so "Swallowed by X" cannot read as a hole type', () => {
    const stages = Array.from({ length: 12 }, (_, tier) => stageName(tier)).filter(Boolean);
    expect(stages.length).toBeGreaterThan(0);
    for (const name of RIVAL_NAMES) expect(stages).not.toContain(name);
  });
});

describe('swallow toast and live text', () => {
  const rusty = { name: 'Rusty', color: '#E8573C' };
  const gulp = { name: 'Gulp', color: '#3C9BE8' };
  const chomp = { name: 'Chomp', color: '#8BC34A' };
  const playing = { ...INITIAL_HUD, screen: 'playing' as const };

  it('words the three kinds of event', () => {
    expect(swallowToastText({ kind: 'you', victims: [rusty] })).toBe('You swallowed Rusty!');
    expect(swallowToastText({ kind: 'you', victims: [rusty, gulp] })).toBe('You swallowed 2 rivals!');
    expect(swallowToastText({ kind: 'rival', eater: gulp, victim: chomp })).toBe('Gulp swallowed Chomp');
  });

  it('speaks the toast text for a swallow cue, with stage-up and goal handled by the cue itself', () => {
    const hole = { ...playing, lastCue: 'hole' as const, eventSeq: 1, holeEvent: { kind: 'you' as const, victims: [rusty] } };
    expect(liveMessage(hole)).toBe('You swallowed Rusty!');
    expect(liveMessage({ ...hole, lastCue: 'stage', stageSeq: 1, tier: 2 })).toBe('Stage up! Sinkhole');
    expect(liveMessage({ ...hole, lastCue: 'goal', extensionSeq: 1, extensionSeconds: 20 })).toBe('Goal reached, plus 20 seconds');
    expect(liveMessage({ ...hole, holeEvent: null })).toBe('');
  });

  it('changes the cue key when only eventSeq changes', () => {
    expect(cueKey({ ...playing, eventSeq: 2 })).not.toBe(cueKey({ ...playing, eventSeq: 1 }));
  });
});

describe('ordinal and place', () => {
  it('follows the English ordinal rule', () => {
    const got = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal);
    expect(got).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
  });

  it('writes the place line, tied places reading alike', () => {
    expect(placeLine({ rank: 2, total: 4 })).toBe('2nd of 4');
    expect(placeLine({ rank: 2, total: 4 })).toBe(placeLine({ rank: 2, total: 4 }));
  });
});

describe('statRows', () => {
  const ended = { ...INITIAL_HUD, screen: 'results' as const, tier: 2, elapsed: 75 };
  const placed = { ...ended, rivalCount: 3, place: { rank: 2, total: 4 } };

  it('puts Place first when there were rivals', () => {
    expect(statRows(placed).map((r) => r.label)).toEqual(['Place', 'Stage reached', 'Time survived']);
    expect(statRows(placed)[0]).toEqual({ label: 'Place', value: '2nd of 4' });
  });

  it('gives the Place row to every end reason', () => {
    for (const endReason of ['timeout', 'swallowed', 'cleared'] as const) {
      expect(statRows({ ...placed, endReason })[0]?.label).toBe('Place');
    }
  });

  it('has only the two original rows with no rivals', () => {
    expect(statRows(ended).map((r) => r.label)).toEqual(['Stage reached', 'Time survived']);
    expect(statRows({ ...ended, place: { rank: 1, total: 1 } })).toHaveLength(2);
  });
});
