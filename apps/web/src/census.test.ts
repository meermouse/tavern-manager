import { describe, expect, it } from 'vitest';
import type { Profession, Role, TavernCharacter } from './api/client';
import { censusGaps, censusSummary, classBuckets, professionBuckets, raceBuckets, roleBrackets } from './census';

let n = 0;
function c(cls: string, race: string, level: number, extra: { roles?: Role[]; professions?: Profession[]; owner?: string } = {}): TavernCharacter {
  n++;
  return {
    id: `c${n}`, region: 'eu', name: `Hero${n}`, surname: 'Test', ruleset: 'Normal', class: cls, race, level,
    status: 'ok', syncError: null, lastSyncedAt: null, ownerId: extra.owner ?? 'u1', ownerName: 'Player',
    roles: extra.roles ?? [], professions: extra.professions ?? null,
  };
}
const prof = (name: string, skill: number): Profession => ({ name, kind: 'primary', skill, maxSkill: 300 });

describe('census', () => {
  it('counts every class, keeping empty ones so gaps show', () => {
    const buckets = classBuckets([c('Warrior', 'Orc', 20), c('warrior', 'Human', 30), c('Mage', 'Gnome', 10)]);
    expect(buckets.map((b) => [b.name, b.characters.length])).toEqual([
      ['Warrior', 2], ['Paladin', 0], ['Hunter', 0], ['Rogue', 0], ['Priest', 0], ['Shaman', 0], ['Mage', 1],
      ['Warlock', 0], ['Druid', 0],
    ]);
    // Highest level first.
    expect(buckets[0].characters.map((x) => x.level)).toEqual([30, 20]);
  });

  it('splits races by faction and adds any race it does not know', () => {
    const chars = [c('Warrior', 'Orc', 20), c('Mage', 'Human', 10), c('Rogue', 'Vulpera', 12)];
    expect(raceBuckets(chars, 'Horde').find((b) => b.name === 'Orc')!.characters).toHaveLength(1);
    expect(raceBuckets(chars, 'Alliance').map((b) => b.name)).not.toContain('Orc');
  });

  it('lists Forever’s races, with each faction’s Skyborne however Blizzard names it', () => {
    const chars = [
      c('Mage', 'Skyborne', 20, {}),
      c('Shaman', 'Windshaper Skyborne', 22),
    ];
    chars[0].faction = 'Alliance';
    const alliance = raceBuckets(chars, 'Alliance');
    expect(alliance.map((b) => b.name)).toEqual(['Human', 'Dwarf', 'Night Elf', 'Gnome', 'High Order Skyborne']);
    expect(alliance.at(-1)!.characters).toEqual([chars[0]]);
    const horde = raceBuckets(chars, 'Horde');
    expect(horde.map((b) => b.name)).toEqual(['Orc', 'Undead', 'Tauren', 'Troll', 'Windshaper Skyborne']);
    expect(horde.at(-1)!.characters).toEqual([chars[1]]);
  });

  it('counts primary professions, adding unlisted ones', () => {
    const buckets = professionBuckets([
      c('Warrior', 'Orc', 20, { professions: [prof('Mining', 100), prof('Blacksmithing', 90)] }),
      c('Mage', 'Human', 10, { professions: [prof('Tailoring', 50), prof('Jewelcrafting', 10)] }),
    ]);
    expect(buckets.find((b) => b.name === 'Mining')!.characters).toHaveLength(1);
    expect(buckets.find((b) => b.name === 'Engineering')!.characters).toHaveLength(0);
    expect(buckets.at(-1)!.name).toBe('Jewelcrafting');
  });

  it('fills roles from the owner’s pick, or else from what the class can do', () => {
    const tank = c('Warrior', 'Orc', 34, { roles: ['tank'] });
    const priest = c('Priest', 'Troll', 38);
    const thirties = roleBrackets([tank, priest]).find((b) => b.label === '30–39')!;
    expect(thirties.roles.tank).toEqual([tank]);
    expect(thirties.roles.healer).toEqual([priest]);
    expect(thirties.roles.damage).toEqual([priest]); // The warrior picked tank only.
    expect(roleBrackets([c('Mage', 'Gnome', 60)]).at(-1)!.label).toBe('60');
  });

  it('calls out missing roles only in brackets someone is in, and missing classes and professions', () => {
    const gaps = censusGaps([
      c('Mage', 'Gnome', 25, { professions: [prof('Tailoring', 100)] }),
      c('Priest', 'Human', 45),
      c('Warrior', 'Human', 47),
    ]);
    expect(gaps).toContain('No tank or healer at levels 20–29');
    expect(gaps.some((g) => g.includes('40–49'))).toBe(false);
    expect(gaps.some((g) => g.includes('50–59'))).toBe(false);
    expect(gaps).toContain('No Paladin, Hunter, Rogue, Shaman, Warlock, Druid');
    expect(gaps.find((g) => g.startsWith('Nobody has'))).toContain('Engineering');
  });

  it('leaves professions out of the gaps until someone has synced theirs', () => {
    expect(censusGaps([c('Mage', 'Gnome', 25)]).some((g) => g.startsWith('Nobody has'))).toBe(false);
  });

  it('sums up the tavern', () => {
    expect(censusSummary([c('Mage', 'Gnome', 60, { owner: 'a' }), c('Warrior', 'Orc', 21, { owner: 'a' }), c('Rogue', 'Orc', 30, { owner: 'b' })])).toEqual({
      characters: 3, players: 2, averageLevel: 37, maxLevel: 1, horde: 2, alliance: 1,
    });
  });
});
