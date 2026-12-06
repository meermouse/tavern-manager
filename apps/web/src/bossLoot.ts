import { BOSS_LOOT } from './bossLootData';

export interface BossDrop {
  /** The item's ID, for its Wowhead page. */
  id: number;
  name: string;
  /** Item quality in WoW Forever: 0 poor, 1 common, 2 uncommon, 3 rare, 4 epic, 5 legendary. */
  quality: number;
  /**
   * Chance it drops on a kill, in percent (for quest items, while you're on the quest). Missing for drops that are new
   * in WoW Forever, whose odds aren't known yet.
   */
  chance?: number;
  /** What it is, e.g. "Leather Waist", "Two-Hand Sword", "Recipe". */
  kind?: string;
  /** Only drops for someone on a quest that needs it. */
  quest?: boolean;
}

export interface BossLoot {
  name: string;
  /** The boss's NPC ID, for its Wowhead page. */
  npc?: number;
  /** Set for an encounter that isn't one of the dungeon's listed bosses, e.g. "Rare spawn" or "Event". */
  extra?: string;
  /** Notable drops, likeliest first; drops with unknown odds last. */
  loot: BossDrop[];
}

const QUALITIES = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary'];

/** The quality's name, for its `q-…` colour class. */
export function qualityName(quality: number): string {
  return QUALITIES[quality] ?? 'common';
}

/** Every boss and loot-dropping encounter of the dungeon with its loot, in kill order, rare spawns and events last. */
export function dungeonLoot(dungeon: string): BossLoot[] {
  return BOSS_LOOT[dungeon] ?? [];
}

/** A boss's loot, when it's on record. */
export function bossLoot(dungeon: string, boss: string): BossLoot | undefined {
  return dungeonLoot(dungeon).find((b) => b.name === boss);
}

/** A drop chance as a short percentage: "100%", "33.3%", "1.1%"; "?" when it isn't known. */
export function formatChance(chance: number | undefined): string {
  if (chance == null) return '?';
  return `${Number.isInteger(chance) ? chance : chance.toFixed(1)}%`;
}

export function wowheadItemUrl(id: number): string {
  return `https://www.wowhead.com/forever/item=${id}`;
}

export function wowheadNpcUrl(id: number): string {
  return `https://www.wowhead.com/forever/npc=${id}`;
}
