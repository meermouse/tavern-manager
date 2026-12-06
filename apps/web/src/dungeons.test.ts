import { describe, expect, it } from 'vitest';
import type { Character } from './api/client';
import { assignCharactersToDungeons, dungeons, findDungeon } from './dungeons';
import { DUNGEON_QUESTS } from './dungeonQuests';

function character(id: string, level: number | null): Character {
  return {
    id,
    region: 'eu',
    name: id,
    surname: 'Tester',
    ruleset: 'Normal',
    class: 'Warrior',
    race: 'Human',
    level,
    status: level == null ? 'pending' : 'ok',
    syncError: null,
    lastSyncedAt: null,
  };
}

describe('dungeon catalog', () => {
  it('includes all new WoW Forever dungeons and Sunken Temple', () => {
    const expectedNames = [
      'Hall of Thanes',
      'Ruins of Lordaeron',
      'Excavation Site',
      'City of Dalaran',
      'The Drowned City',
      'Krol’dok Stronghold',
      'Alcaz Prison',
      'Blackmaw Hold',
      'Shaper’s Terrace',
      'Sunken Temple',
    ];
    const catalogNames = new Set(dungeons.map((dungeon) => dungeon.name));

    expect(dungeons).toHaveLength(34);
    expect(expectedNames.filter((name) => !catalogNames.has(name))).toEqual([]);
    for (const name of expectedNames.slice(0, 9)) {
      expect(dungeons.find((dungeon) => dungeon.name === name)).toMatchObject({ players: 5, faction: 'Both' });
    }
  });
});

describe('assignCharactersToDungeons', () => {
  it('includes characters in every inclusive matching level range', () => {
    const result = assignCharactersToDungeons([character('OnBoundary', 18)]);
    const matches = result.rows.filter(
      (row) => row.type === 'dungeon' && row.characters.some((c) => c.id === 'OnBoundary'),
    );

    expect(matches.map((row) => row.type === 'dungeon' && row.dungeon.name)).toContain('Ragefire Chasm');
    expect(matches.map((row) => row.type === 'dungeon' && row.dungeon.name)).toContain('The Deadmines');
    expect(result.rows.some((row) => row.type === 'between' && row.characters.some((c) => c.id === 'OnBoundary'))).toBe(false);
  });

  it('places unmatched leveled characters between level bands and pending characters last', () => {
    const result = assignCharactersToDungeons([
      character('BelowRange', 10),
      character('NearRange', 12),
      character('Pending', null),
    ]);
    const gaps = result.rows.filter((row) => row.type === 'between');

    expect(gaps.map((row) => row.type === 'between' && row.characters.map((c) => c.id))).toEqual([
      ['BelowRange', 'NearRange'],
    ]);
    expect(result.pending.map((c) => c.id)).toEqual(['Pending']);
  });
});
describe('dungeon bosses', () => {
  it('only names bosses for listed dungeons, without duplicates', () => {
    expect(findDungeon('Ragefire Chasm')?.bosses).toContain('Taragaman the Hungerer');
    expect(findDungeon('Hall of Thanes')?.bosses).toContain('Faldrim Anvilmar');
    for (const d of dungeons) {
      if (d.bosses) expect(new Set(d.bosses).size).toBe(d.bosses.length);
    }
  });
});

describe('dungeon quests', () => {
  it('only lists quests for dungeons that exist', () => {
    for (const name of Object.keys(DUNGEON_QUESTS)) expect(findDungeon(name), name).toBeDefined();
  });

  it('has an ID and sharing details for every original Classic quest', () => {
    const classic = Object.entries(DUNGEON_QUESTS).filter(([name]) => findDungeon(name)?.wowheadZone).flatMap(([, quests]) => quests);
    expect(classic.length).toBeGreaterThan(100);
    for (const quest of classic) {
      expect(quest.id, quest.name).toBeTypeOf('number');
      expect(quest.shareable, quest.name).toBeTypeOf('boolean');
    }
  });

  it('gives each chain a first and last quest, one of them possibly this one', () => {
    for (const quest of Object.values(DUNGEON_QUESTS).flat()) {
      if (!quest.chain) continue;
      expect(quest.chain.length, quest.name).toBeGreaterThan(1);
      expect(quest.chain.first.id, quest.name).not.toBe(quest.chain.last.id);
    }
  });
});
