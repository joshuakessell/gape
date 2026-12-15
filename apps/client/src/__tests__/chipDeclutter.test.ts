import { describe, expect, it } from 'vitest';
import { type ClutterItem, declutterChips } from '../scene/chipDeclutter';

const chip = (x: number, y: number, dist: number): ClutterItem => ({ visible: true, x, y, width: 100, height: 30, dist });
const run = (items: ClutterItem[]): boolean[] => {
  declutterChips(items, items.length);
  return items.map((i) => i.visible);
};

describe('declutterChips', () => {
  it('leaves chips that do not overlap alone', () => {
    expect(run([chip(100, 100, 5), chip(300, 100, 9), chip(100, 200, 1)])).toEqual([true, true, true]);
  });

  it('hides the chip of the rival farther from the player, whatever the order', () => {
    expect(run([chip(100, 100, 9), chip(120, 110, 3)])).toEqual([false, true]);
    expect(run([chip(100, 100, 3), chip(120, 110, 9)])).toEqual([true, false]);
  });

  it('counts touching edges as clear', () => {
    expect(run([chip(100, 100, 1), chip(200, 100, 2), chip(100, 130, 3)])).toEqual([true, true, true]);
  });

  it('keeps the nearer chip on an exact distance tie by lower index', () => {
    expect(run([chip(100, 100, 4), chip(110, 100, 4)])).toEqual([true, false]);
  });

  it('never lets a hidden chip hide a third: the middle chip goes, the far one stays', () => {
    // a overlaps b, b overlaps c, a and c are clear. a is nearest, so b hides and c survives.
    expect(run([chip(100, 100, 1), chip(180, 100, 2), chip(260, 100, 3)])).toEqual([true, false, true]);
  });

  it('ignores chips that are already hidden and items past the count', () => {
    const items = [{ ...chip(100, 100, 1), visible: false }, chip(110, 100, 5), chip(110, 100, 0)];
    declutterChips(items, 2);
    expect(items.map((i) => i.visible)).toEqual([false, true, true]);
  });
});
