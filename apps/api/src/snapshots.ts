import type { Db } from './db.js';
import { GEAR_VALUE_SQL } from './prices.js';

/**
 * Daily character snapshots: what a character's numbers were on each UTC day, for charts of progress over time.
 * The characters table only keeps the latest values; this keeps one row per character per day, overwritten by
 * each sync that day so it ends up holding the day's last values.
 */

/**
 * Save today's snapshot of a character from its current row. Only writes when something changed since the
 * previous sync today, so a character synced every few minutes doesn't rewrite the same row each time.
 */
export async function recordSnapshot(db: Db, characterId: string): Promise<void> {
  await db.query(
    `insert into character_snapshots as s
       (character_id, day, level, item_level, achievement_points, gear_value, statistics, character_stats)
     select c.id, (now() at time zone 'utc')::date, c.level, c.item_level, c.achievement_points, ${GEAR_VALUE_SQL},
       c.statistics, c.character_stats
     from characters c where c.id = $1 and c.status = 'ok'
     on conflict (character_id, day) do update set
       level = excluded.level, item_level = excluded.item_level, achievement_points = excluded.achievement_points,
       gear_value = excluded.gear_value, statistics = excluded.statistics,
       character_stats = excluded.character_stats, taken_at = now()
     where (s.level, s.item_level, s.achievement_points, s.gear_value, s.statistics, s.character_stats)
       is distinct from
       (excluded.level, excluded.item_level, excluded.achievement_points, excluded.gear_value, excluded.statistics,
        excluded.character_stats)`,
    [characterId],
  );
}

export interface LevelPoint {
  /** ISO timestamp. */
  at: string;
  level: number;
}

/**
 * Each character's level over time, oldest first, from every source we have: level-up feed posts (which go back
 * further than snapshots), daily snapshots, and the current level. The first point is when the character was
 * added, at the lowest level we know of. Points where the level didn't move are dropped, except the last one
 * before each level-up and the final one ("still this level now").
 */
export async function levelHistory(db: Db, characterIds: string[]): Promise<Map<string, LevelPoint[]>> {
  const result = new Map<string, LevelPoint[]>();
  if (!characterIds.length) return result;
  const rows = await db.query<{ character_id: string; at: Date | string; level: number | null; from_level: number | null }>(
    `select character_id, at, level, from_level from (
       select id as character_id, created_at as at, null::int as level, null::int as from_level, 0 as ord
         from characters where id = any($1::uuid[])
       union all
       select character_id, created_at, (data->>'to')::int, (data->>'from')::int, 1
         from feed_events where kind = 'level_up' and character_id = any($1::uuid[])
       union all
       select character_id, taken_at, level, null, 1
         from character_snapshots where character_id = any($1::uuid[]) and level is not null
       union all
       select id, coalesce(last_synced_at, now()), level, null, 2
         from characters where id = any($1::uuid[]) and level is not null
     ) points
     order by character_id, at, ord`,
    [characterIds],
  );
  const byCharacter = new Map<string, typeof rows>();
  for (const r of rows) {
    const list = byCharacter.get(r.character_id) ?? [];
    list.push(r);
    byCharacter.set(r.character_id, list);
  }
  for (const [id, list] of byCharacter) {
    const known = list.flatMap((r) => [r.from_level, r.level]).filter((l): l is number => l != null);
    if (!known.length) continue;
    // The "added" row has no level: start it at the lowest level on record (levels only go up).
    let level = Math.min(...known);
    const points: LevelPoint[] = [];
    // When we last saw the current level: kept as a point before the next level-up, so the line stays flat
    // until then instead of suggesting they levelled gradually all along.
    let lastSeen: string | null = null;
    for (const r of list) {
      if (r.level != null) level = Math.max(level, r.level);
      const at = new Date(r.at).toISOString();
      const last = points[points.length - 1];
      if (last?.level === level) {
        lastSeen = at;
        continue;
      }
      if (last && lastSeen && lastSeen > last.at) points.push({ at: lastSeen, level: last.level });
      points.push({ at, level });
      lastSeen = null;
    }
    // End at the latest moment we know of, so a line runs up to "now" even if they haven't levelled lately.
    const end = new Date(list[list.length - 1].at).toISOString();
    const last = points[points.length - 1];
    if (last.at < end) points.push({ at: end, level: last.level });
    result.set(id, points);
  }
  return result;
}
