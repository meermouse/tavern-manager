import type { Role, TavernCharacter } from './api/client';
import { factionOf, raceName, SKYBORNE, type Faction } from './faction';
import { primaryProfessions } from './components/ProfessionIcons';

/**
 * The tavern census: who the tavern has, by class, race, profession and role, and the gaps worth knowing about
 * ("nobody can heal in the 30s", "no Engineering").
 */

export const CLASSES = ['Warrior', 'Paladin', 'Hunter', 'Rogue', 'Priest', 'Shaman', 'Mage', 'Warlock', 'Druid'];

/** WoW Forever's playable races, by faction. The Skyborne elves come in one variant per side. */
export const RACES: Record<Faction, string[]> = {
  Alliance: ['Human', 'Dwarf', 'Night Elf', 'Gnome', SKYBORNE.Alliance],
  Horde: ['Orc', 'Undead', 'Tauren', 'Troll', SKYBORNE.Horde],
};

/** Classic primary professions; any others a character has trained are added as they turn up. */
export const PROFESSIONS = [
  'Alchemy',
  'Blacksmithing',
  'Enchanting',
  'Engineering',
  'Herbalism',
  'Leatherworking',
  'Mining',
  'Skinning',
  'Tailoring',
];

/** What each class can do in a group, for characters whose owner hasn't picked their roles. */
const CLASS_ROLES: Record<string, Role[]> = {
  warrior: ['tank', 'damage'],
  paladin: ['tank', 'healer', 'damage'],
  hunter: ['damage'],
  rogue: ['damage'],
  priest: ['healer', 'damage'],
  shaman: ['healer', 'damage'],
  mage: ['damage'],
  warlock: ['damage'],
  druid: ['tank', 'healer', 'damage'],
};

export interface Bucket {
  name: string;
  characters: TavernCharacter[];
}

const byLevel = (a: TavernCharacter, b: TavernCharacter) =>
  (b.level ?? 0) - (a.level ?? 0) || a.name.localeCompare(b.name);
const same = (a: string | null | undefined, b: string) => a?.toLowerCase() === b.toLowerCase();

/**
 * Characters grouped under each name in `names` (in that order, empty groups included, so gaps show), plus any
 * other value they have that isn't listed, at the end. Each group is highest level first.
 */
export function groupBy(
  characters: TavernCharacter[],
  names: string[],
  valuesOf: (c: TavernCharacter) => string[],
): Bucket[] {
  const buckets = names.map((name) => ({ name, characters: [] as TavernCharacter[] }));
  for (const c of characters) {
    for (const value of valuesOf(c)) {
      let bucket = buckets.find((b) => same(value, b.name));
      if (!bucket) buckets.push((bucket = { name: value, characters: [] }));
      if (!bucket.characters.includes(c)) bucket.characters.push(c);
    }
  }
  for (const b of buckets) b.characters.sort(byLevel);
  return buckets;
}

export const classBuckets = (characters: TavernCharacter[]) =>
  groupBy(characters, CLASSES, (c) => (c.class ? [c.class] : []));

export const raceBuckets = (characters: TavernCharacter[], faction: Faction) =>
  groupBy(
    characters.filter((c) => factionOf(c) === faction),
    RACES[faction],
    (c) => {
      const race = raceName(c);
      return race ? [race] : [];
    },
  );

export const professionBuckets = (characters: TavernCharacter[]) =>
  groupBy(characters, PROFESSIONS, (c) => primaryProfessions(c.professions).map((p) => p.name));

/** Secondary skills, counted only for characters who've trained them. */
export const secondaryBuckets = (characters: TavernCharacter[]) =>
  groupBy(characters, ['Cooking', 'First Aid', 'Fishing'], (c) =>
    (c.professions ?? []).filter((p) => p.kind === 'secondary' && (p.skill ?? 0) > 0).map((p) => p.name),
  );

/** A character's highest skill in a profession, for "best" labels. */
export function skillIn(c: TavernCharacter, profession: string): number | null {
  return c.professions?.find((p) => same(p.name, profession))?.skill ?? null;
}

/** The roles a character fills: the ones their owner picked, else everything their class can do. */
export function rolesOf(c: TavernCharacter): { roles: Role[]; picked: boolean } {
  if (c.roles?.length) return { roles: c.roles, picked: true };
  return { roles: CLASS_ROLES[c.class?.toLowerCase() ?? ''] ?? [], picked: false };
}

export interface Bracket {
  label: string;
  min: number;
  max: number;
  characters: TavernCharacter[];
  roles: Record<Role, TavernCharacter[]>;
}

/** Ten-level brackets (1–9, 10–19 … 50–59, then 60), each with who could fill each role. */
export function roleBrackets(characters: TavernCharacter[]): Bracket[] {
  const bounds: [number, number][] = [[1, 9], [10, 19], [20, 29], [30, 39], [40, 49], [50, 59], [60, 60]];
  return bounds.map(([min, max]) => {
    const inside = characters.filter((c) => c.level != null && c.level >= min && c.level <= max).sort(byLevel);
    const roles: Record<Role, TavernCharacter[]> = { tank: [], healer: [], damage: [] };
    for (const c of inside) for (const r of rolesOf(c).roles) roles[r].push(c);
    return { label: min === max ? `${min}` : `${min}–${max}`, min, max, characters: inside, roles };
  });
}

/** The gaps worth calling out, most useful first. */
export function censusGaps(characters: TavernCharacter[]): string[] {
  if (!characters.length) return [];
  const gaps: string[] = [];
  for (const b of roleBrackets(characters)) {
    if (!b.characters.length) continue;
    const missing = (['tank', 'healer'] as Role[]).filter((r) => !b.roles[r].length);
    if (missing.length) gaps.push(`No ${missing.join(' or ')} at levels ${b.label}`);
  }
  const missingClasses = classBuckets(characters).filter((b) => CLASSES.includes(b.name) && !b.characters.length);
  if (missingClasses.length) gaps.push(`No ${missingClasses.map((b) => b.name).join(', ')}`);
  // Only once someone's professions have synced; otherwise every profession would look missing.
  if (characters.some((c) => primaryProfessions(c.professions).length)) {
    const missing = professionBuckets(characters).filter((b) => !b.characters.length);
    if (missing.length) gaps.push(`Nobody has ${missing.map((b) => b.name).join(', ')}`);
  }
  return gaps;
}

/** Headline numbers. */
export function censusSummary(characters: TavernCharacter[]) {
  const levels = characters.map((c) => c.level).filter((l): l is number => l != null);
  return {
    characters: characters.length,
    players: new Set(characters.map((c) => c.ownerId)).size,
    averageLevel: levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : null,
    maxLevel: levels.filter((l) => l >= 60).length,
    horde: characters.filter((c) => factionOf(c) === 'Horde').length,
    alliance: characters.filter((c) => factionOf(c) === 'Alliance').length,
  };
}
