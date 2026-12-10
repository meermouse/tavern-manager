import { describe, expect, it } from 'vitest';
import type { LeaderboardEntry } from './api/client';
import { ordinal, radarPoint, radarScores, rankScore } from './radar';

function entry(id: string, stats: Record<string, number>, extra: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
  return {
    id, region: 'eu', name: id, surname: 'Test', ruleset: 'Normal', class: 'Warrior', race: 'Orc', level: 30,
    status: 'ok', syncError: null, lastSyncedAt: null, ownerId: id, ownerName: 'Player', gearItemLevel: 300,
    gearQualities: null, achievementsEarned: 0, notableItems: 0, cheers: 0, cheersGiven: 0, feedPosts: 0,
    statistics: stats, characterStats: null, statisticsSyncedAt: null, ...extra,
  };
}

describe('radar scores', () => {
  it('turns ranks into 0–100, first at the edge and last in the middle', () => {
    expect(rankScore(1, 5)).toBe(100);
    expect(rankScore(3, 5)).toBe(50);
    expect(rankScore(5, 5)).toBe(0);
    expect(rankScore(1, 1)).toBe(100);
  });

  it('scores a character by rank among their peers, with values and ranks for the table', () => {
    const a = entry('a', { 'Total kills': 500, 'Total deaths': 10, 'Quests completed': 40 }, { gearItemLevel: 400, cheers: 3 });
    const b = entry('b', { 'Total kills': 100, 'Total deaths': 50 }, { gearItemLevel: 300, cheers: 3 });
    const c = entry('c', { 'Total kills': 300, 'Total deaths': 20, 'Quests completed': 90 }, { gearItemLevel: 200, cheers: 0 });
    const scores = Object.fromEntries(radarScores(a, [a, b, c]).map((s) => [s.axis.key, s]));
    expect(scores.gear).toMatchObject({ score: 100, rank: 1, of: 3, display: '400' });
    expect(scores.combat).toMatchObject({ score: 100, display: '500' });
    expect(scores.questing).toMatchObject({ score: 0, rank: 2, of: 2 }); // b has no quest data, so isn't counted.
    expect(scores.social).toMatchObject({ score: 100, rank: 1 }); // Tied first with b.
    // Nobody wins with nothing: c's zero cheers score 0, unranked.
    expect(radarScores(c, [a, b, c]).find((s) => s.axis.key === 'social')).toMatchObject({ score: 0, rank: null, display: '0' });
    expect(radarScores(b, [a, b, c]).find((s) => s.axis.key === 'questing')!.score).toBeNull();
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st',
    ]);
  });

  it('puts the first axis straight up and goes round clockwise', () => {
    const [x0, y0] = radarPoint(0, 4, 100, 10);
    expect([Math.round(x0), Math.round(y0)]).toEqual([0, -10]);
    const [x1, y1] = radarPoint(1, 4, 50, 10);
    expect([Math.round(x1), Math.round(y1)]).toEqual([5, 0]);
  });
});
