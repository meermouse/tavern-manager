import type { LeaderboardEntry } from './api/client';
import { formatMetric, metricByKey, rankBy, type Metric } from './leaderboard';

/**
 * A character's profile radar: six leaderboard stats, each scored 0–100 by where the character ranks among the
 * people they're compared with (their tavern, or everyone on the global leaderboard). Ranks rather than raw values,
 * so one huge number can't flatten everyone else's shape, and axes with very different units share one scale.
 */

export interface RadarAxis {
  key: string;
  label: string;
  /** The leaderboard metric behind it. */
  metric: string;
  /** One line on what it measures. */
  hint: string;
}

export const RADAR_AXES: RadarAxis[] = [
  { key: 'gear', label: 'Gear', metric: 'gear-ilvl', hint: 'Total item level of everything equipped' },
  { key: 'combat', label: 'Combat', metric: 'kills', hint: 'Total kills' },
  { key: 'survival', label: 'Survival', metric: 'kd', hint: 'Kills per death' },
  { key: 'questing', label: 'Questing', metric: 'quests', hint: 'Quests completed' },
  { key: 'wealth', label: 'Wealth', metric: 'gear-value', hint: 'What their gear would fetch at auction' },
  { key: 'social', label: 'Social', metric: 'cheers', hint: 'Cheers received on feed posts' },
];

export interface AxisScore {
  axis: RadarAxis;
  /** 0 (last) to 100 (first); `null` without data for this stat. */
  score: number | null;
  /** The stat itself, formatted, e.g. "1,204" or "53g 20s". */
  display: string | null;
  /** Competition rank among those with data (1 = best; `null` for a zero), and how many that is. */
  rank: number | null;
  of: number;
}

/** Turn a rank into a score: first is 100, last is 0, evenly between. Alone (or everyone tied), you're 100. */
export function rankScore(rank: number, of: number): number {
  return of <= 1 ? 100 : Math.round((100 * (of - rank)) / (of - 1));
}

/** One character's scores on every axis, against `peers` (which should include the character). */
export function radarScores(entry: LeaderboardEntry, peers: LeaderboardEntry[]): AxisScore[] {
  const pool = peers.some((p) => p.id === entry.id) ? peers : [...peers, entry];
  return RADAR_AXES.map((axis) => {
    const metric = metricByKey(axis.metric) as Metric;
    const ranked = rankBy(pool, metric).filter((r) => r.rank != null);
    const mine = ranked.find((r) => r.entry.id === entry.id);
    if (!mine || mine.value == null || mine.rank == null) return { axis, score: null, display: null, rank: null, of: ranked.length };
    const display = formatMetric(mine.value, metric.format);
    // Nobody comes first with nothing (as with titles): a zero sits in the middle, unranked, even if everyone's on 0.
    if (mine.value <= 0) return { axis, score: 0, display, rank: null, of: ranked.length };
    return {
      axis,
      score: rankScore(mine.rank, ranked.length),
      display,
      rank: mine.rank,
      of: ranked.length,
    };
  });
}

/** "1st", "2nd", "3rd", "11th"... */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/**
 * Where a score sits on axis `i` of `count`: the first axis points straight up, the rest go round clockwise.
 * `radius` is the 100 ring; scores are 0–100.
 */
export function radarPoint(i: number, count: number, score: number, radius: number): [number, number] {
  const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
  const r = (Math.max(0, Math.min(100, score)) / 100) * radius;
  return [Math.cos(angle) * r, Math.sin(angle) * r];
}
