import { describe, expect, it } from 'vitest';
import { levelHistory } from '../src/snapshots.js';
import { setup } from './helpers.js';

describe('character snapshots and level history', () => {
  it("snapshots each sync into today's row, without rewriting it when nothing changed", async () => {
    const { login, db } = await setup();
    const alice = await login('Alice#1234');
    const judy = (await alice.post('/api/characters', { name: 'Judgement', surname: 'Judy' })).body;
    const [snap] = await db.query<{ level: number; taken_at: Date; statistics: unknown }>(
      'select level, taken_at, statistics from character_snapshots where character_id = $1',
      [judy.id],
    );
    expect(snap.level).toBe(judy.level);
    expect(snap.statistics).toBeTruthy();

    await alice.post(`/api/characters/${judy.id}/refresh`);
    const rows = await db.query<{ taken_at: Date }>('select taken_at from character_snapshots where character_id = $1', [
      judy.id,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].taken_at.getTime()).toBe(snap.taken_at.getTime());
  });

  it('builds level history from level-up posts, older snapshots and the current level', async () => {
    const { login, db } = await setup();
    const alice = await login('Alice#1234');
    const judy = (await alice.post('/api/characters', { name: 'Judgement', surname: 'Judy' })).body;
    const now = judy.level as number;
    await db.query(`update characters set created_at = now() - interval '10 days' where id = $1`, [judy.id]);
    await db.query(
      `insert into character_snapshots (character_id, day, level, taken_at)
       values ($1, current_date - 7, $2, now() - interval '7 days')`,
      [judy.id, now - 3],
    );
    await db.query(
      `insert into feed_events (kind, character_id, data, created_at)
       values ('level_up', $1, $2, now() - interval '3 days')`,
      [judy.id, JSON.stringify({ from: now - 3, to: now - 1 })],
    );
    const points = (await levelHistory(db, [judy.id])).get(judy.id)!;
    expect(points.map((p) => p.level)).toEqual([now - 3, now - 3, now - 1, now, now]);
    // Stays flat until the snapshot that last saw the old level, then climbs.
    expect(Date.now() - new Date(points[1].at).getTime()).toBeGreaterThan(6 * 86_400_000);
    // Starts when the character was added, at the lowest level on record, and only ever goes up in time.
    expect(Date.now() - new Date(points[0].at).getTime()).toBeGreaterThan(9 * 86_400_000);
    const times = points.map((p) => p.at);
    expect([...times].sort()).toEqual(times);
  });

  it('serves a tavern’s level history to members only', async () => {
    const { login } = await setup();
    const alice = await login('Alice#1234');
    const carol = await login('Carol#0001');
    const judy = (await alice.post('/api/characters', { name: 'Judgement', surname: 'Judy' })).body;
    const tavern = (await alice.post('/api/taverns', { name: 'The Prancing Pony' })).body;
    await alice.put(`/api/taverns/${tavern.id}/characters/${judy.id}`);

    const res = await alice.get(`/api/taverns/${tavern.id}/progress`);
    expect(res.status).toBe(200);
    expect(res.body.characters).toEqual([{ id: judy.id, levels: expect.any(Array) }]);
    expect(res.body.characters[0].levels.at(-1).level).toBe(judy.level);
    expect((await carol.get(`/api/taverns/${tavern.id}/progress`)).status).toBe(404);
  });
});
