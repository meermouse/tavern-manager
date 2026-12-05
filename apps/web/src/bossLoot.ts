import { BOSS_LOOT } from './bossLootData';

export interface BossDrop {
  /** The item's ID, for its Wowhead page. */
  id: number;
  name: string;
  /** Item quality: 0 poor, 1 common, 2 uncommon, 3 rare, 4 epic, 5 legendary. */
  quality: number;
  /** Chance it drops on a kill, in percent (for quest items, while you're on the quest). */
  chance: number;
  /** What it is, e.g. "Leather Waist", "Two-Hand Sword", "Recipe". */
  kind?: string;
  /** Only drops for someone on a quest that needs it. */
  quest?: boolean;
}

export interface BossLoot {
  /** The boss's NPC ID, for its Wowhead page. */
  npc: number;
  /** Notable drops, likeliest first. */
  loot: BossDrop[];
}

const QUALITIES = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary'];

/** The quality's name, for its `q-…` colour class. */
export function qualityName(quality: number): string {
  return QUALITIES[quality] ?? 'common';
}

/** A boss's loot table, when it's on record (original dungeons only). */
export function bossLoot(dungeon: string, boss: string): BossLoot | undefined {
  return BOSS_LOOT[dungeon]?.[boss];
}

/** A drop chance as a short percentage: "100%", "33.3%", "1.1%". */
export function formatChance(chance: number): string {
  return `${Number.isInteger(chance) ? chance : chance.toFixed(1)}%`;
}

export function wowheadItemUrl(id: number): string {
  return `https://www.wowhead.com/classic/item=${id}`;
}

export function wowheadNpcUrl(id: number): string {
  return `https://www.wowhead.com/classic/npc=${id}`;
}
