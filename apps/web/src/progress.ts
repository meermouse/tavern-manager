import type { LevelPoint } from './api/client';

/** How many characters the Progress chart colours at once: the categorical palette has eight validated slots. */
export const MAX_SERIES = 8;

export type ProgressRange = '7d' | '30d' | 'all';
export const RANGES: [ProgressRange, string][] = [
  ['7d', '7 days'],
  ['30d', '30 days'],
  ['all', 'All time'],
];
const RANGE_DAYS: Record<ProgressRange, number | null> = { '7d': 7, '30d': 30, all: null };

export interface TimedPoint {
  t: number;
  level: number;
}

/** A level line's points as timestamps, oldest first. */
export function toTimed(points: LevelPoint[]): TimedPoint[] {
  return points.map((p) => ({ t: Date.parse(p.at), level: p.level }));
}

/** When a range starts: `days` before `now`, or the earliest point of any line for "all time". */
export function rangeStart(range: ProgressRange, lines: TimedPoint[][], now: number): number {
  const days = RANGE_DAYS[range];
  if (days != null) return now - days * 86_400_000;
  const firsts = lines.filter((l) => l.length).map((l) => l[0].t);
  return firsts.length ? Math.min(...firsts) : now - 7 * 86_400_000;
}

/**
 * A character's level at time `t`, along the line as drawn (straight between points), rounded down to a whole
 * level. `null` before the line starts.
 */
export function levelAt(line: TimedPoint[], t: number): number | null {
  if (!line.length || t < line[0].t) return null;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    if (t <= b.t) {
      if (b.t === a.t) return b.level;
      return Math.floor(a.level + ((b.level - a.level) * (t - a.t)) / (b.t - a.t));
    }
  }
  return line[line.length - 1].level;
}

/**
 * The part of a line from `start` to `end`: it starts at its level at `start` (if it had begun by then) and runs on
 * at its latest level to `end`, so every line reaches "now".
 */
export function clipLine(line: TimedPoint[], start: number, end: number): TimedPoint[] {
  if (!line.length) return [];
  const out: TimedPoint[] = [];
  const atStart = levelAt(line, start);
  if (atStart != null) out.push({ t: start, level: atStart });
  for (const p of line) if (p.t > start && p.t <= end) out.push(p);
  const last = out[out.length - 1];
  if (last && last.t < end) out.push({ t: end, level: last.level });
  return out;
}

/** Levels gained between `start` and `end`, and where they started and ended. */
export function levelsGained(line: TimedPoint[], start: number, end: number) {
  const from = levelAt(line, start) ?? line[0]?.level ?? null;
  const to = levelAt(line, end);
  return { from, to, gained: from != null && to != null ? to - from : 0 };
}

/** Round y-axis ticks for a level range: every 1, 2, 5 or 10 levels, about five ticks in all. */
export function levelTicks(min: number, max: number): { lo: number; hi: number; ticks: number[] } {
  const span = Math.max(1, max - min);
  const step = [1, 2, 5, 10].find((s) => span / s <= 6) ?? 10;
  const lo = Math.max(0, Math.floor(min / step) * step);
  const hi = Math.max(lo + step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  return { lo, hi, ticks };
}

/** Midnight (local) date ticks between `start` and `end`, about `count` of them, at whole-day steps. */
export function dateTicks(start: number, end: number, count = 5): number[] {
  const day = 86_400_000;
  const step = Math.max(1, Math.ceil((end - start) / day / count)) * day;
  const first = new Date(start);
  first.setHours(0, 0, 0, 0);
  const ticks: number[] = [];
  for (let t = first.getTime() + day; t < end; t += step) if (t > start) ticks.push(t);
  return ticks;
}

/**
 * Give newly chosen characters the lowest free colour slot, keeping everyone else's, so a character's colour never
 * changes while it stays on the chart.
 */
export function assignSlots(previous: ReadonlyMap<string, number>, chosen: string[]): Map<string, number> {
  const slots = new Map<string, number>();
  for (const id of chosen) if (previous.has(id)) slots.set(id, previous.get(id)!);
  const used = new Set(slots.values());
  for (const id of chosen) {
    if (slots.has(id)) continue;
    let slot = 0;
    while (used.has(slot)) slot++;
    if (slot >= MAX_SERIES) break;
    slots.set(id, slot);
    used.add(slot);
  }
  return slots;
}

/** Spread end-of-line labels apart vertically so none overlap (`gap` px apart), keeping them near their lines. */
export function spreadLabels(ys: number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const placed = order.map((o) => o.y);
  for (let k = 1; k < placed.length; k++) placed[k] = Math.max(placed[k], placed[k - 1] + gap);
  const overflow = placed.length ? placed[placed.length - 1] - bottom : 0;
  if (overflow > 0) {
    placed[placed.length - 1] -= overflow;
    for (let k = placed.length - 2; k >= 0; k--) placed[k] = Math.min(placed[k], placed[k + 1] - gap);
  }
  const out = new Array<number>(ys.length);
  order.forEach((o, k) => (out[o.i] = Math.max(top, placed[k])));
  return out;
}
