import { describe, expect, it } from 'vitest';
import { assignSlots, clipLine, levelAt, levelsGained, levelTicks, spreadLabels } from './progress';

const day = 86_400_000;
const line = [
  { t: 0, level: 10 },
  { t: 2 * day, level: 10 },
  { t: 4 * day, level: 14 },
  { t: 6 * day, level: 14 },
];

describe('level lines', () => {
  it('reads the level along the line, rounded down, and nothing before it starts', () => {
    expect(levelAt(line, -1)).toBeNull();
    expect(levelAt(line, day)).toBe(10);
    expect(levelAt(line, 3 * day)).toBe(12);
    expect(levelAt(line, 10 * day)).toBe(14);
  });

  it('clips a line to a range, starting at its level then and running on to the end', () => {
    expect(clipLine(line, 3 * day, 8 * day)).toEqual([
      { t: 3 * day, level: 12 },
      { t: 4 * day, level: 14 },
      { t: 6 * day, level: 14 },
      { t: 8 * day, level: 14 },
    ]);
    // A character added after the range began starts where they were added.
    expect(clipLine(line, -5 * day, 6 * day)[0]).toEqual({ t: 0, level: 10 });
  });

  it('counts levels gained in a range', () => {
    expect(levelsGained(line, day, 6 * day)).toEqual({ from: 10, to: 14, gained: 4 });
    expect(levelsGained(line, -day, 6 * day)).toEqual({ from: 10, to: 14, gained: 4 });
  });

  it('picks round level ticks', () => {
    expect(levelTicks(12, 14)).toEqual({ lo: 12, hi: 14, ticks: [12, 13, 14] });
    expect(levelTicks(7, 58).ticks).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });
});

describe('chart colours and labels', () => {
  it('keeps a character’s colour while they stay on the chart, filling the lowest free slot', () => {
    const first = assignSlots(new Map(), ['a', 'b', 'c']);
    expect([...first]).toEqual([['a', 0], ['b', 1], ['c', 2]]);
    const next = assignSlots(first, ['a', 'c', 'd']);
    expect([...next]).toEqual([['a', 0], ['c', 2], ['d', 1]]);
    // Never more than eight.
    expect(assignSlots(new Map(), 'abcdefghij'.split('')).size).toBe(8);
  });

  it('spreads end labels apart without leaving the plot', () => {
    expect(spreadLabels([100, 102, 300], 16, 0, 320)).toEqual([100, 116, 300]);
    expect(spreadLabels([318, 319], 16, 0, 320)).toEqual([304, 320]);
  });
});
