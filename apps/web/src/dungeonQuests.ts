/**
 * Quests that send you into a dungeon, shown as ! markers in the dungeon finder. These tend to carry the best rewards
 * for the level, so they're worth picking up before a run. Class quests are left out, as are quests that start from an
 * item dropped inside. Class quests that send you into a dungeon are listed too, marked with the classes that can take
 * them; the Dire Maul class books (which start from an item) and the dungeon set 2 upgrade quests are left out. The new
 * WoW Forever dungeons' quests come from the mmonster.co dungeon quest list
 * (https://mmonster.co/wow-forever/guides/dungeons/quests); there, quests that start from an item are left out along
 * with their follow-ups, and some givers aren't on record yet.
 *
 * Quest IDs, whether a quest can be shared and the chain it belongs to come from the Questie addon's Classic quest
 * database (https://github.com/Questie/Questie, Database/Classic/classicQuestDB.lua at v9.0.0): shareable is the
 * QUEST_FLAGS_SHARABLE (8) bit of questFlags, and a chain follows the prerequisite links back to its first quest and
 * forward while exactly one quest follows on. The new Forever quests aren't in that database, so they have none of
 * this; they link to their page on Wowhead's WoW Forever database instead, by the ID the mmonster.co list links them to.
 */

/** Which faction can pick the quest up. */
export type QuestFaction = 'Alliance' | 'Horde' | 'Both';

export interface DungeonQuest {
  name: string;
  /** Who hands the quest out; null when it isn't known yet (some of the new Forever quests). */
  giver: string | null;
  /** Where to find them: zone, then the spot within it; null when it isn't known yet. */
  location: string | null;
  faction: QuestFaction;
  /** The quest's ID, for its Wowhead page; missing for the new Forever quests. */
  id?: number;
  /** For the new Forever quests: the quest's ID on Wowhead's WoW Forever database. */
  foreverId?: number;
  /** Whether a party member can share it; unknown (missing) for the new Forever quests. */
  shareable?: boolean;
  /** Set when the quest is one step in a chain: its first and last quests and how many steps there are. */
  chain?: { length: number; first: QuestRef; last: QuestRef };
  /** Set for a class quest: the only classes that can take it. */
  classes?: QuestClass[];
}

export type QuestClass = 'Warrior' | 'Paladin' | 'Hunter' | 'Rogue' | 'Priest' | 'Shaman' | 'Mage' | 'Warlock' | 'Druid';

export interface QuestRef {
  id: number;
  name: string;
}

type QuestDetails = Pick<DungeonQuest, 'id' | 'foreverId' | 'shareable' | 'chain'>;

const q = (
  name: string,
  giver: string | null,
  location: string | null,
  faction: QuestFaction = 'Both',
  details: QuestDetails = {},
): DungeonQuest => ({ name, giver, location, faction, ...details });

/** A class quest: like `q`, for the given classes only. */
const cq = (
  classes: QuestClass[],
  name: string,
  giver: string | null,
  location: string | null,
  faction: QuestFaction = 'Both',
  details: QuestDetails = {},
): DungeonQuest => ({ ...q(name, giver, location, faction, details), classes });

const ch = (length: number, firstId: number, firstName: string, lastId: number, lastName: string) => ({
  length, first: { id: firstId, name: firstName }, last: { id: lastId, name: lastName },
});

// Class quests that take you through more than one dungeon.
const orbOfSoranruk = cq(['Warlock'], 'The Orb of Soran\'ruk', 'Doan Karhan', 'The Barrens', 'Both', { id: 1740, shareable: true });
const testOfRighteousness = cq(['Paladin'], 'The Test of Righteousness', 'Jordan Stilwell', 'Dun Morogh, outside the Ironforge gates', 'Alliance', { id: 1654, shareable: false, chain: ch(7, 1649, 'The Tome of Valor', 1806, 'The Test of Righteousness') });

/** The quest's Wowhead page (its WoW Forever page for the new Forever quests), or a Wowhead search for it when its ID isn't known. */
export function wowheadQuestUrl(quest: { name: string; id?: number; foreverId?: number }): string {
  if (quest.id) return `https://www.wowhead.com/classic/quest=${quest.id}`;
  if (quest.foreverId) return `https://www.wowhead.com/forever/quest=${quest.foreverId}`;
  return `https://www.wowhead.com/classic/search?q=${encodeURIComponent(quest.name)}`;
}

// Kill-the-four-bosses quests that need a trip through several Scarlet Monastery wings.
const scarletLeaders = [
  q('In the Name of the Light', 'Raleigh the Devout', 'Hillsbrad Foothills, Southshore', 'Alliance', { id: 1053, shareable: true, chain: { length: 3, first: { id: 261, name: 'Down the Scarlet Path' }, last: { id: 1053, name: 'In the Name of the Light' } } }),
  q('Into the Scarlet Monastery', 'Varimathras', 'Undercity, Royal Quarter', 'Horde', { id: 1048, shareable: true }),
];

export const DUNGEON_QUESTS: Record<string, DungeonQuest[]> = {
  'Ragefire Chasm': [
    q('Testing an Enemy\'s Strength', 'Rahauro', 'Thunder Bluff, Elder Rise', 'Horde', { id: 5723, shareable: true }),
    q('Searching for the Lost Satchel', 'Rahauro', 'Thunder Bluff, Elder Rise', 'Horde', { id: 5722, shareable: true, chain: { length: 2, first: { id: 5722, name: 'Searching for the Lost Satchel' }, last: { id: 5724, name: 'Returning the Lost Satchel' } } }),
    q('The Power to Destroy...', 'Varimathras', 'Undercity, Royal Quarter', 'Horde', { id: 5725, shareable: true }),
    q('Hidden Enemies', 'Thrall', 'Orgrimmar, Grommash Hold', 'Horde', { id: 5728, shareable: true, chain: { length: 5, first: { id: 5726, name: 'Hidden Enemies' }, last: { id: 5730, name: 'Hidden Enemies' } } }),
    q('Slaying the Beast', 'Neeru Fireblade', 'Orgrimmar, Cleft of Shadow', 'Horde', { id: 5761, shareable: true }),
  ],
  'The Deadmines': [
    q('The Defias Brotherhood', 'Gryan Stoutmantle', 'Westfall, Sentinel Hill', 'Alliance', { id: 166, shareable: true, chain: { length: 7, first: { id: 65, name: 'The Defias Brotherhood' }, last: { id: 166, name: 'The Defias Brotherhood' } } }),
    q('Red Silk Bandanas', 'Scout Riell', 'Westfall, Sentinel Hill tower', 'Alliance', { id: 214, shareable: true, chain: { length: 7, first: { id: 65, name: 'The Defias Brotherhood' }, last: { id: 214, name: 'Red Silk Bandanas' } } }),
    q('Collecting Memories', 'Wilder Thistlenettle', 'Stormwind, Dwarven District', 'Alliance', { id: 168, shareable: true }),
    q('Oh Brother. . .', 'Wilder Thistlenettle', 'Stormwind, Dwarven District', 'Alliance', { id: 167, shareable: true }),
    q('Underground Assault', 'Shoni the Shilent', 'Stormwind, Dwarven District', 'Alliance', { id: 2040, shareable: true }),
    testOfRighteousness,
  ],
  'Wailing Caverns': [
    q('Deviate Hides', 'Nalpak', 'The Barrens, cave above the Wailing Caverns entrance', 'Both', { id: 1486, shareable: true }),
    q('Deviate Eradication', 'Ebru', 'The Barrens, cave above the Wailing Caverns entrance', 'Both', { id: 1487, shareable: true }),
    q('Trouble at the Docks', 'Crane Operator Bigglefuzz', 'The Barrens, Ratchet', 'Both', { id: 959, shareable: true }),
    q('Smart Drinks', 'Mebok Mizzyrix', 'The Barrens, Ratchet', 'Both', { id: 1491, shareable: true, chain: { length: 2, first: { id: 865, name: 'Raptor Horns' }, last: { id: 1491, name: 'Smart Drinks' } } }),
    q('Leaders of the Fang', 'Nara Wildmane', 'Thunder Bluff, Elder Rise', 'Horde', { id: 914, shareable: true, chain: { length: 6, first: { id: 870, name: 'The Forgotten Pools' }, last: { id: 914, name: 'Leaders of the Fang' } } }),
    q('Serpentbloom', 'Apothecary Zamah', 'Thunder Bluff, Spirit Rise', 'Horde', { id: 962, shareable: true }),
  ],
  'Shadowfang Keep': [
    q('Deathstalkers in Shadowfang', 'High Executor Hadrec', 'Silverpine Forest, The Sepulcher', 'Horde', { id: 1098, shareable: true }),
    q('Arugal Must Die', 'Dalar Dawnweaver', 'Silverpine Forest, The Sepulcher', 'Horde', { id: 1014, shareable: true }),
    q('The Book of Ur', 'Keeper Bel\'dugur', 'Undercity, The Apothecarium', 'Horde', { id: 1013, shareable: true }),
    testOfRighteousness,
    orbOfSoranruk,
  ],
  'The Stockade': [
    q('Quell The Uprising', 'Warden Thelwater', 'Stormwind, outside The Stockade', 'Alliance', { id: 387, shareable: true }),
    q('The Stockade Riots', 'Warden Thelwater', 'Stormwind, outside The Stockade', 'Alliance', { id: 391, shareable: true, chain: { length: 12, first: { id: 373, name: 'The Unsent Letter' }, last: { id: 396, name: 'An Audience with the King' } } }),
    q('The Color of Blood', 'Nikova Raskol', 'Stormwind, Old Town', 'Alliance', { id: 388, shareable: true }),
    q('Crime and Punishment', 'Councilman Millstipe', 'Duskwood, Darkshire', 'Alliance', { id: 377, shareable: true }),
    q('What Comes Around...', 'Guard Berton', 'Redridge Mountains, Lakeshire', 'Alliance', { id: 386, shareable: true }),
    q('The Fury Runs Deep', 'Motley Garmason', 'Wetlands, Dun Modr', 'Alliance', { id: 378, shareable: true, chain: { length: 2, first: { id: 303, name: 'The Dark Iron War' }, last: { id: 378, name: 'The Fury Runs Deep' } } }),
  ],
  'Blackfathom Deeps': [
    q('Knowledge in the Deeps', 'Gerrig Bonegrip', 'Ironforge, The Forlorn Cavern', 'Alliance', { id: 971, shareable: true }),
    q('Researching the Corruption', 'Gershala Nightwhisper', 'Darkshore, Auberdine', 'Alliance', { id: 1275, shareable: true, chain: { length: 2, first: { id: 3765, name: 'The Corruption Abroad' }, last: { id: 1275, name: 'Researching the Corruption' } } }),
    q('In Search of Thaelrid', 'Dawnwatcher Shaedlass', 'Darnassus, Craftsmen\'s Terrace', 'Alliance', { id: 1198, shareable: true, chain: { length: 2, first: { id: 1198, name: 'In Search of Thaelrid' }, last: { id: 1200, name: 'Blackfathom Villainy' } } }),
    q('Twilight Falls', 'Argent Guard Manados', 'Darnassus, Craftsmen\'s Terrace', 'Alliance', { id: 1199, shareable: true }),
    q('Blackfathom Villainy', 'Argent Guard Thaelrid', 'Inside Blackfathom Deeps', 'Alliance', { id: 1200, shareable: true, chain: { length: 2, first: { id: 1198, name: 'In Search of Thaelrid' }, last: { id: 1200, name: 'Blackfathom Villainy' } } }),
    q('Blackfathom Villainy', 'Bashana Runetotem', 'Thunder Bluff, Elder Rise', 'Horde', { id: 6561, shareable: true }),
    q('The Essence of Aku\'Mai', 'Je\'neu Sancrea', 'Ashenvale, Zoram\'gar Outpost', 'Horde', { id: 6563, shareable: true, chain: { length: 2, first: { id: 6562, name: 'Trouble in the Deeps' }, last: { id: 6563, name: 'The Essence of Aku\'Mai' } } }),
    q('Amongst the Ruins', 'Je\'neu Sancrea', 'Ashenvale, Zoram\'gar Outpost', 'Horde', { id: 6921, shareable: true }),
    cq(['Paladin'], 'Seeking the Kor Gem', 'Thundris Windweaver', 'Darkshore, Auberdine', 'Alliance', { id: 1442, shareable: true, chain: ch(6, 1649, 'The Tome of Valor', 1442, 'Seeking the Kor Gem') }),
    orbOfSoranruk,
  ],
  'Scarlet Monastery: Graveyard': [
    q('Vorrel\'s Revenge', 'Vorrel Sengutz', 'Inside the Scarlet Monastery Graveyard', 'Both', { id: 1051, shareable: true }),
  ],
  Gnomeregan: [
    q('Save Techbot\'s Brain!', 'Tinkmaster Overspark', 'Ironforge, Tinker Town', 'Alliance', { id: 2922, shareable: true, chain: { length: 2, first: { id: 2923, name: 'Tinkmaster Overspark' }, last: { id: 2922, name: 'Save Techbot\'s Brain!' } } }),
    q('Gnogaine', 'Ozzie Togglevolt', 'Dun Morogh, Kharanos', 'Alliance', { id: 2926, shareable: false, chain: { length: 3, first: { id: 2927, name: 'The Day After' }, last: { id: 2962, name: 'The Only Cure is More Green Glow' } } }),
    q('The Only Cure is More Green Glow', 'Ozzie Togglevolt', 'Dun Morogh, Kharanos', 'Alliance', { id: 2962, shareable: false, chain: { length: 3, first: { id: 2927, name: 'The Day After' }, last: { id: 2962, name: 'The Only Cure is More Green Glow' } } }),
    q('Essential Artificials', 'Klockmort Spannerspan', 'Ironforge, Tinker Town', 'Alliance', { id: 2924, shareable: true }),
    q('Data Rescue', 'Master Mechanic Castpipe', 'Ironforge, Tinker Town', 'Alliance', { id: 2930, shareable: true }),
    q('Gyrodrillmatic Excavationators', 'Shoni the Shilent', 'Stormwind, Dwarven District', 'Alliance', { id: 2928, shareable: true }),
    q('Rig Wars', 'Nogg', 'Orgrimmar, Valley of Honor', 'Horde', { id: 2841, shareable: false }),
    q('A Fine Mess', 'Kernobee', 'Inside Gnomeregan, Clean Zone', 'Both', { id: 2904, shareable: false }),
  ],
  'Scarlet Monastery: Library': [
    q('Mythology of the Titans', 'Librarian Mae Paledust', 'Ironforge, Hall of Explorers', 'Alliance', { id: 1050, shareable: true }),
    q('Compendium of the Fallen', 'Sage Truthseeker', 'Thunder Bluff, Elder Rise', 'Horde', { id: 1049, shareable: true }),
    q('Hearts of Zeal', 'Master Apothecary Faranell', 'Undercity, The Apothecarium', 'Horde', { id: 1113, shareable: true, chain: { length: 2, first: { id: 1109, name: 'Going, Going, Guano!' }, last: { id: 1113, name: 'Hearts of Zeal' } } }),
    ...scarletLeaders,
    cq(['Mage'], 'Rituals of Power', 'Magus Tirth', 'Thousand Needles, Shimmering Flats', 'Both', { id: 1951, shareable: true, chain: ch(5, 1947, 'Journey to the Marsh', 1952, 'Mage\'s Wand') }),
  ],
  'Razorfen Kraul': [
    q('Blueleaf Tubers', 'Mebok Mizzyrix', 'The Barrens, Ratchet', 'Both', { id: 1221, shareable: false }),
    q('Willix the Importer', 'Willix the Importer', 'Inside Razorfen Kraul', 'Both', { id: 1144, shareable: false }),
    q('Mortality Wanes', 'Treshala Fallowbrook', 'Darnassus, Tradesmen\'s Terrace', 'Alliance', { id: 1142, shareable: true }),
    q('The Crone of the Kraul', 'Falfindel Waywarder', 'Feralas, Thalanaar', 'Alliance', { id: 1101, shareable: true, chain: { length: 2, first: { id: 1100, name: 'Lonebrow\'s Journal' }, last: { id: 1101, name: 'The Crone of the Kraul' } } }),
    q('Going, Going, Guano!', 'Master Apothecary Faranell', 'Undercity, The Apothecarium', 'Horde', { id: 1109, shareable: true, chain: { length: 2, first: { id: 1109, name: 'Going, Going, Guano!' }, last: { id: 1113, name: 'Hearts of Zeal' } } }),
    q('A Vengeful Fate', 'Auld Stonespire', 'Thunder Bluff, Elder Rise', 'Horde', { id: 1102, shareable: true }),
    cq(['Warrior'], 'Fire Hardened Mail', 'Furen Longbeard', 'Stormwind, Dwarven District', 'Alliance', { id: 1701, shareable: false, chain: ch(4, 1698, 'Yorus Barleybrew', 1701, 'Fire Hardened Mail') }),
    cq(['Warrior'], 'Brutal Armor', 'Thun\'grim Firegaze', 'The Barrens', 'Horde', { id: 1838, shareable: false, chain: ch(4, 1823, 'Speak with Ruga', 1838, 'Brutal Armor') }),
  ],
  'Scarlet Monastery: Armory': [...scarletLeaders],
  'Scarlet Monastery: Cathedral': [...scarletLeaders],
  'Razorfen Downs': [
    q('Scourge of the Downs', 'Belnistrasz', 'Inside Razorfen Downs', 'Both', { id: 3523, shareable: false, chain: { length: 2, first: { id: 3523, name: 'Scourge of the Downs' }, last: { id: 3525, name: 'Extinguishing the Idol' } } }),
    q('Extinguishing the Idol', 'Belnistrasz', 'Inside Razorfen Downs', 'Both', { id: 3525, shareable: false, chain: { length: 2, first: { id: 3523, name: 'Scourge of the Downs' }, last: { id: 3525, name: 'Extinguishing the Idol' } } }),
    q('Bring the Light', 'Archbishop Benedictus', 'Stormwind, Cathedral of Light', 'Alliance', { id: 3636, shareable: false }),
    q('A Host of Evil', 'Myriam Moonsinger', 'The Barrens, outside Razorfen Downs', 'Horde', { id: 6626, shareable: true }),
    q('Bring the End', 'Andrew Brownell', 'Undercity, Magic Quarter', 'Horde', { id: 3341, shareable: true }),
  ],
  Uldaman: [
    q('Power Stones', 'Rigglefuzz', 'Badlands, near the Uldaman dig site', 'Both', { id: 2418, shareable: true }),
    q('Solution to Doom', 'Theldurin the Lost', 'Badlands, Uldaman approach', 'Both', { id: 709, shareable: true }),
    q('The Platinum Discs', 'Discs of Norgannon', 'Inside Uldaman, Hall of the Crafters', 'Both', { id: 2278, shareable: false }),
    q('The Lost Dwarves', 'Prospector Stormpike', 'Ironforge, Hall of Explorers', 'Alliance', { id: 2398, shareable: true, chain: { length: 2, first: { id: 2398, name: 'The Lost Dwarves' }, last: { id: 2240, name: 'The Hidden Chamber' } } }),
    q('Reclaimed Treasures', 'Krom Stoutarm', 'Ironforge, Hall of Explorers', 'Alliance', { id: 1360, shareable: true }),
    q('Back to Uldaman', 'Talvash del Kissel', 'Ironforge, The Mystic Ward', 'Alliance', { id: 2200, shareable: false, chain: { length: 6, first: { id: 2198, name: 'The Shattered Necklace' }, last: { id: 2361, name: 'Restoring the Necklace' } } }),
    q('Uldaman Reagent Run', 'Jarkal Mossmeld', 'Badlands, Kargath', 'Horde', { id: 2202, shareable: true, chain: { length: 3, first: { id: 2258, name: 'Badlands Reagent Run' }, last: { id: 2203, name: 'Badlands Reagent Run II' } } }),
    cq(['Mage'], 'Power in Uldaman', 'Tabetha', 'Dustwallow Marsh, Tabetha\'s Farm', 'Both', { id: 1956, shareable: true, chain: ch(6, 1953, 'Return to the Marsh', 1958, 'Celestial Power') }),
  ],
  'Zul\'Farrak': [
    q('Divino-matic Rod', 'Chief Engineer Bilgewhizzle', 'Tanaris, Gadgetzan', 'Both', { id: 2768, shareable: true }),
    q('Scarab Shells', 'Tran\'rek', 'Tanaris, Gadgetzan', 'Both', { id: 2865, shareable: true, chain: { length: 2, first: { id: 2864, name: 'Tran\'rek' }, last: { id: 2865, name: 'Scarab Shells' } } }),
    q('Troll Temper', 'Trenton Lighthammer', 'Tanaris, Gadgetzan', 'Both', { id: 3042, shareable: true }),
    q('The Prophecy of Mosh\'aru', 'Yeh\'kinya', 'Tanaris, Steamwheedle Port', 'Both', { id: 3527, shareable: true, chain: { length: 8, first: { id: 3520, name: 'Screecher Spirits' }, last: { id: 8182, name: 'The Hand of Rastakhan' } } }),
    q('Gahz\'rilla', 'Wizzle Brassbolts', 'Thousand Needles, Mirage Raceway', 'Both', { id: 2770, shareable: true }),
    q('Tiara of the Deep', 'Tabetha', 'Dustwallow Marsh, Tabetha\'s Farm', 'Both', { id: 2846, shareable: true }),
    q('Nekrum\'s Medallion', 'Thadius Grimshade', 'Blasted Lands, Nethergarde Keep', 'Both', { id: 2991, shareable: true, chain: { length: 7, first: { id: 2988, name: 'Witherbark Cages' }, last: { id: 2994, name: 'Saving Sharpbeak' } } }),
  ],
  Maraudon: [
    q('Legends of Maraudon', 'Cavindra', 'Desolace, Maraudon (orange crystal entrance)', 'Both', { id: 7044, shareable: true, chain: { length: 2, first: { id: 7044, name: 'Legends of Maraudon' }, last: { id: 7046, name: 'The Scepter of Celebras' } } }),
    q('Corruption of Earth and Seed', 'Keeper Marandis', 'Desolace, Nijel\'s Point', 'Alliance', { id: 7065, shareable: true }),
    q('Corruption of Earth and Seed', 'Selendra', 'Desolace, Shadowprey Village', 'Horde', { id: 7064, shareable: true }),
    q('The Pariah\'s Instructions', 'Centaur Pariah', 'Desolace, southern plains', 'Both', { id: 7067, shareable: false }),
    q('Twisted Evils', 'Willow', 'Desolace, near the Valley of Spears', 'Both', { id: 7028, shareable: true }),
    q('Shadowshard Fragments', 'Archmage Tervosh', 'Dustwallow Marsh, Theramore', 'Alliance', { id: 7070, shareable: true }),
    q('Shadowshard Fragments', 'Uthel\'nay', 'Orgrimmar, Valley of Spirits', 'Horde', { id: 7068, shareable: true }),
    q('Vyletongue Corruption', 'Talendria', 'Desolace, Nijel\'s Point', 'Alliance', { id: 7041, shareable: false }),
    q('Vyletongue Corruption', 'Vark Battlescar', 'Desolace, Shadowprey Village', 'Horde', { id: 7029, shareable: false }),
  ],
  'Sunken Temple': [
    q('The God Hakkar', 'Yeh\'kinya', 'Tanaris, Steamwheedle Port', 'Both', { id: 3528, shareable: false, chain: { length: 8, first: { id: 3520, name: 'Screecher Spirits' }, last: { id: 8182, name: 'The Hand of Rastakhan' } } }),
    q('Haze of Evil', 'Muigin', 'Un\'Goro Crater, Marshal\'s Refuge', 'Both', { id: 4143, shareable: true, chain: { length: 4, first: { id: 4141, name: 'Muigin and Larion' }, last: { id: 4144, name: 'Bloodpetal Sprouts' } } }),
    q('Into The Temple of Atal\'Hakkar', 'Brohann Caskbelly', 'Stormwind, Dwarven District', 'Alliance', { id: 1475, shareable: true, chain: { length: 7, first: { id: 1448, name: 'In Search of The Temple' }, last: { id: 1475, name: 'Into The Temple of Atal\'Hakkar' } } }),
    q('Jammal\'an the Prophet', 'Atal\'ai Exile', 'The Hinterlands, Shadra\'Alor', 'Alliance', { id: 1446, shareable: true }),
    q('The Temple of Atal\'Hakkar', 'Fel\'Zerul', 'Swamp of Sorrows, Stonard', 'Horde', { id: 1445, shareable: true, chain: { length: 4, first: { id: 1424, name: 'Pool of Tears' }, last: { id: 1445, name: 'The Temple of Atal\'Hakkar' } } }),
    cq(['Druid'], 'A Better Ingredient', 'Torwa Pathfinder', 'Un\'Goro Crater', 'Both', { id: 9053, shareable: false, chain: ch(4, 9063, 'Torwa Pathfinder', 9053, 'A Better Ingredient') }),
    cq(['Hunter'], 'The Green Drake', 'Ogtinc', 'Azshara, cliffs northeast of the Ruins of Eldarath', 'Both', { id: 8232, shareable: false, chain: ch(4, 8151, 'The Hunter\'s Charm', 8232, 'The Green Drake') }),
    cq(['Mage'], 'Destroy Morphaz', 'Archmage Xylem', 'Azshara, Forlorn Ridge', 'Both', { id: 8253, shareable: false, chain: ch(4, 8250, 'Magecraft', 8253, 'Destroy Morphaz') }),
    cq(['Paladin'], 'Forging the Mightstone', 'Commander Ashlam Valorfist', 'Western Plaguelands, Chillwind Camp', 'Alliance', { id: 8418, shareable: true, chain: ch(4, 8415, 'Chillwind Point', 8418, 'Forging the Mightstone') }),
    cq(['Priest'], 'Blood of Morphaz', 'Ogtinc', 'Azshara, cliffs northeast of the Ruins of Eldarath', 'Both', { id: 8257, shareable: false, chain: ch(4, 8254, 'Cenarion Aid', 8257, 'Blood of Morphaz') }),
    cq(['Rogue'], 'The Azure Key', 'Archmage Xylem', 'Azshara, Forlorn Ridge', 'Both', { id: 8236, shareable: false, chain: ch(4, 8233, 'A Simple Request', 8236, 'The Azure Key') }),
    cq(['Shaman'], 'Da Voodoo', 'Bath\'rah the Windwatcher', 'Alterac Mountains', 'Horde', { id: 8413, shareable: false, chain: ch(3, 8410, 'Elemental Mastery', 8413, 'Da Voodoo') }),
    cq(['Warlock'], 'Trolls of a Feather', 'Impsy', 'Felwood', 'Both', { id: 8422, shareable: false, chain: ch(2, 8421, 'The Wrong Stuff', 8422, 'Trolls of a Feather') }),
    cq(['Warrior'], 'Voodoo Feathers', 'Fallen Hero of the Horde', 'Swamp of Sorrows, by the Blasted Lands entrance', 'Both', { id: 8425, shareable: false, chain: ch(3, 8423, 'Warrior Kinship', 8425, 'Voodoo Feathers') }),
  ],
  'Blackrock Depths': [
    q('Dark Iron Legacy', 'Franclorn Forgewright', 'Blackrock Mountain, by the Molten Bridge', 'Both', { id: 3802, shareable: true, chain: { length: 2, first: { id: 3801, name: 'Dark Iron Legacy' }, last: { id: 3802, name: 'Dark Iron Legacy' } } }),
    q('Attunement to the Core', 'Lothos Riftwaker', 'Blackrock Mountain, by the Molten Core portal', 'Both', { id: 7848, shareable: false }),
    q('Ribbly Screwspigot', 'Yuka Screwspigot', 'Burning Steppes, Flame Crest', 'Both', { id: 4136, shareable: true, chain: { length: 2, first: { id: 4324, name: 'Yuka Screwspigot' }, last: { id: 4136, name: 'Ribbly Screwspigot' } } }),
    q('The Heart of the Mountain', 'Maxwort Uberglint', 'Burning Steppes, Flame Crest', 'Both', { id: 4123, shareable: true }),
    q('A Taste of Flame', 'Cyrus Therepentous', 'Burning Steppes, southern ridge', 'Both', { id: 4024, shareable: false, chain: { length: 11, first: { id: 3441, name: 'Divine Retribution' }, last: { id: 4024, name: 'A Taste of Flame' } } }),
    q('The Rise of the Machines', 'Lotwil Veriatus', 'Badlands, near Kargath', 'Both', { id: 4063, shareable: true, chain: { length: 3, first: { id: 4061, name: 'The Rise of the Machines' }, last: { id: 4063, name: 'The Rise of the Machines' } } }),
    q('The Fate of the Kingdom', 'King Magni Bronzebeard', 'Ironforge, The High Seat', 'Alliance', { id: 4362, shareable: true, chain: { length: 6, first: { id: 3702, name: 'The Smoldering Ruins of Thaurissan' }, last: { id: 4363, name: 'The Princess\'s Surprise' } } }),
    q('Hurley Blackbreath', 'Ragnar Thunderbrew', 'Dun Morogh, Kharanos', 'Alliance', { id: 4126, shareable: true, chain: { length: 2, first: { id: 4128, name: 'Ragnar Thunderbrew' }, last: { id: 4126, name: 'Hurley Blackbreath' } } }),
    q('The Good Stuff', 'Oralius', 'Burning Steppes, Morgan\'s Vigil', 'Alliance', { id: 4286, shareable: true }),
    q('Marshal Windsor', 'Marshal Maxwell', 'Burning Steppes, Morgan\'s Vigil', 'Alliance', { id: 4241, shareable: true, chain: { length: 16, first: { id: 4182, name: 'Dragonkin Menace' }, last: { id: 6502, name: 'Drakefire Amulet' } } }),
    q('Incendius!', 'Jalinda Sprig', 'Burning Steppes, Morgan\'s Vigil', 'Alliance', { id: 4263, shareable: true, chain: { length: 2, first: { id: 4262, name: 'Overmaster Pyron' }, last: { id: 4263, name: 'Incendius!' } } }),
    q('Disharmony of Fire', 'Thunderheart', 'Badlands, Kargath', 'Horde', { id: 3907, shareable: true, chain: { length: 2, first: { id: 3906, name: 'Disharmony of Flame' }, last: { id: 3907, name: 'Disharmony of Fire' } } }),
    q('Commander Gor\'shak', 'Galamav the Marksman', 'Badlands, Kargath', 'Horde', { id: 3981, shareable: true, chain: { length: 2, first: { id: 3906, name: 'Disharmony of Flame' }, last: { id: 3981, name: 'Commander Gor\'shak' } } }),
    q('Lost Thunderbrew Recipe', 'Shadowmage Vivian Lagrave', 'Badlands, Kargath', 'Horde', { id: 4134, shareable: true, chain: { length: 2, first: { id: 4133, name: 'Vivian Lagrave' }, last: { id: 4134, name: 'Lost Thunderbrew Recipe' } } }),
    q('The Last Element', 'Shadowmage Vivian Lagrave', 'Badlands, Kargath', 'Horde', { id: 7201, shareable: true }),
  ],
  'Dire Maul: East': [
    q('Pusillin and the Elder Azj\'Tordin', 'Azj\'Tordin', 'Feralas, Lariss Pavilion', 'Both', { id: 7441, shareable: true }),
    q('Shards of the Felvine', 'Rabine Saturna', 'Moonglade, Nighthaven', 'Both', { id: 5526, shareable: false, chain: { length: 2, first: { id: 5527, name: 'A Reliquary of Purity' }, last: { id: 5526, name: 'Shards of the Felvine' } } }),
    q('Lethtendris\'s Web', 'Latronicus Moonspear', 'Feralas, Feathermoon Stronghold', 'Alliance', { id: 7488, shareable: true, chain: { length: 2, first: { id: 7494, name: 'Feathermoon Stronghold' }, last: { id: 7488, name: 'Lethtendris\'s Web' } } }),
    q('Lethtendris\'s Web', 'Talo Thornhoof', 'Feralas, Camp Mojache', 'Horde', { id: 7489, shareable: true, chain: { length: 2, first: { id: 7492, name: 'Camp Mojache' }, last: { id: 7489, name: 'Lethtendris\'s Web' } } }),
    cq(['Mage'], 'Arcane Refreshment', 'Lorekeeper Lydros', 'Inside Dire Maul, the Athenaeum', 'Both', { id: 7463, shareable: true }),
    cq(['Warlock'], 'The Prison\'s Bindings', 'Daio the Decrepit', 'Blasted Lands, The Tainted Scar', 'Both', { id: 7581, shareable: true, chain: ch(2, 7581, 'The Prison\'s Bindings', 7583, 'Suppression') }),
  ],
  'Lower Blackrock Spire': [
    q('Seal of Ascension', 'Vaelan', 'Inside Lower Blackrock Spire, near the entrance', 'Both', { id: 4742, shareable: true, chain: { length: 2, first: { id: 4742, name: 'Seal of Ascension' }, last: { id: 4743, name: 'Seal of Ascension' } } }),
    q('Kibler\'s Exotic Pets', 'Kibler', 'Burning Steppes, Flame Crest', 'Both', { id: 4729, shareable: false }),
    q('En-Ay-Es-Tee-Why', 'Kibler', 'Burning Steppes, Flame Crest', 'Both', { id: 4862, shareable: true }),
    q('Mother\'s Milk', 'Ragged John', 'Burning Steppes, north of Flame Crest', 'Both', { id: 4866, shareable: true }),
    q('Maxwell\'s Mission', 'Marshal Maxwell', 'Burning Steppes, Morgan\'s Vigil', 'Alliance', { id: 5081, shareable: true, chain: { length: 3, first: { id: 5001, name: 'Bijou\'s Belongings' }, last: { id: 5081, name: 'Maxwell\'s Mission' } } }),
    q('Warlord\'s Command', 'Warlord Goretooth', 'Badlands, Kargath', 'Horde', { id: 4903, shareable: false, chain: { length: 8, first: { id: 4903, name: 'Warlord\'s Command' }, last: { id: 6570, name: 'Emberstrife' } } }),
  ],
  'Dire Maul: West': [
    q('The Madness Within', 'Shen\'dralar Ancient', 'Inside Dire Maul, the Athenaeum', 'Both', { id: 7461, shareable: true }),
    cq(['Warlock'], 'Dreadsteed of Xoroth', 'Mor\'zul Bloodbringer', 'Burning Steppes', 'Both', { id: 7631, shareable: false }),
  ],
  'Dire Maul: North': [
    q('Free Knot!', 'Knot Thimblejack', 'Inside Dire Maul North', 'Both', { id: 5525, shareable: true }),
    q('Unfinished Gordok Business', 'Captain Kromcrush', 'Inside Dire Maul North', 'Both', { id: 7703, shareable: false }),
  ],
  Scholomance: [
    q('Kirtonos the Herald', 'Eva Sarkhoff', 'Western Plaguelands, Caer Darrow', 'Both', { id: 5384, shareable: false, chain: { length: 9, first: { id: 5382, name: 'Doctor Theolen Krastinov, the Butcher' }, last: { id: 5466, name: 'The Lich, Ras Frostwhisper' } } }),
    q('Doctor Theolen Krastinov, the Butcher', 'Eva Sarkhoff', 'Western Plaguelands, Caer Darrow', 'Both', { id: 5382, shareable: true, chain: { length: 9, first: { id: 5382, name: 'Doctor Theolen Krastinov, the Butcher' }, last: { id: 5466, name: 'The Lich, Ras Frostwhisper' } } }),
    q('Krastinov\'s Bag of Horrors', 'Eva Sarkhoff', 'Western Plaguelands, Caer Darrow', 'Both', { id: 5515, shareable: true, chain: { length: 9, first: { id: 5382, name: 'Doctor Theolen Krastinov, the Butcher' }, last: { id: 5466, name: 'The Lich, Ras Frostwhisper' } } }),
    q('Dawn\'s Gambit', 'Betina Bigglezink', 'Eastern Plaguelands, Light\'s Hope Chapel', 'Both', { id: 4771, shareable: false, chain: { length: 9, first: { id: 4726, name: 'Broodling Essence' }, last: { id: 4771, name: 'Dawn\'s Gambit' } } }),
    q('Plagued Hatchlings', 'Alchemist Arbington', 'Western Plaguelands, Chillwind Camp', 'Alliance', { id: 5529, shareable: true }),
    q('Plagued Hatchlings', 'Apothecary Dithers', 'Tirisfal Glades, The Bulwark', 'Horde', { id: 5529, shareable: true }),
    q('Barov Family Fortune', 'Weldon Barov', 'Western Plaguelands, Chillwind Camp', 'Alliance', { id: 5343, shareable: true, chain: { length: 2, first: { id: 5343, name: 'Barov Family Fortune' }, last: { id: 5344, name: 'The Last Barov' } } }),
    q('Barov Family Fortune', 'Alexi Barov', 'Tirisfal Glades, The Bulwark', 'Horde', { id: 5341, shareable: true, chain: { length: 2, first: { id: 5341, name: 'Barov Family Fortune' }, last: { id: 5342, name: 'The Last Barov' } } }),
    cq(['Paladin'], 'Judgment and Redemption', 'Lord Grayson Shadowbreaker', 'Stormwind, Cathedral of Light', 'Alliance', { id: 7647, shareable: false, chain: ch(11, 7638, 'Lord Grayson Shadowbreaker', 7666, 'Again Into the Great Ossuary') }),
    cq(['Shaman'], 'The Darkreaver Menace', 'Sagorne Creststrider', 'Orgrimmar, Valley of Wisdom', 'Horde', { id: 8258, shareable: false, chain: ch(2, 7667, 'Material Assistance', 8258, 'The Darkreaver Menace') }),
    cq(['Warlock'], 'Imp Delivery', 'Gorzeeki Wildeyes', 'Burning Steppes', 'Both', { id: 7629, shareable: false, chain: ch(2, 7629, 'Imp Delivery', 7631, 'Dreadsteed of Xoroth') }),
  ],
  Stratholme: [
    q('The Archivist', 'Duke Nicholas Zverenhoff', 'Eastern Plaguelands, Light\'s Hope Chapel', 'Both', { id: 5251, shareable: true, chain: { length: 5, first: { id: 5251, name: 'The Archivist' }, last: { id: 5265, name: 'The Argent Hold' } } }),
    q('Houses of the Holy', 'Leonid Barthalomew the Revered', 'Eastern Plaguelands, Light\'s Hope Chapel', 'Both', { id: 5243, shareable: true }),
    q('The Great Fras Siabi', 'Smokey LaRue', 'Eastern Plaguelands, Light\'s Hope Chapel', 'Both', { id: 5214, shareable: true }),
    q('The Flesh Does Not Lie', 'Betina Bigglezink', 'Eastern Plaguelands, Light\'s Hope Chapel', 'Both', { id: 5212, shareable: true, chain: { length: 2, first: { id: 5212, name: 'The Flesh Does Not Lie' }, last: { id: 5213, name: 'The Active Agent' } } }),
    q('The Active Agent', 'Betina Bigglezink', 'Eastern Plaguelands, Light\'s Hope Chapel', 'Both', { id: 5213, shareable: true, chain: { length: 2, first: { id: 5212, name: 'The Flesh Does Not Lie' }, last: { id: 5213, name: 'The Active Agent' } } }),
    q('Dead Man\'s Plea', 'Anthion Harmon', 'Eastern Plaguelands, outside Stratholme', 'Both', { id: 8945, shareable: true, chain: { length: 8, first: { id: 8929, name: 'In Search of Anthion' }, last: { id: 9015, name: 'The Challenge' } } }),
    q('Aurius\' Reckoning', 'Aurius', 'Inside Stratholme', 'Both', { id: 5125, shareable: true }),
    q('Ramstein', 'Nathanos Blightcaller', 'Eastern Plaguelands, Marris Stead', 'Horde', { id: 6163, shareable: true, chain: { length: 3, first: { id: 6133, name: 'The Ranger Lord\'s Behest' }, last: { id: 6163, name: 'Ramstein' } } }),
    cq(['Paladin'], 'Collection of Goods', 'Grimand Elmore', 'Stormwind, Dwarven District', 'Alliance', { id: 7642, shareable: false, chain: ch(6, 7638, 'Lord Grayson Shadowbreaker', 7642, 'Collection of Goods') }),
  ],
  'Upper Blackrock Spire': [
    q('The Matron Protectorate', 'Haleh', 'Winterspring, Mazthoril', 'Both', { id: 5160, shareable: false, chain: { length: 4, first: { id: 5160, name: 'The Matron Protectorate' }, last: { id: 5164, name: 'Catalogue of the Wayward' } } }),
    q('General Drakkisath\'s Demise', 'Marshal Maxwell', 'Burning Steppes, Morgan\'s Vigil', 'Alliance', { id: 5102, shareable: true, chain: { length: 2, first: { id: 5089, name: 'General Drakkisath\'s Command' }, last: { id: 5102, name: 'General Drakkisath\'s Demise' } } }),
    q('For The Horde!', 'Thrall', 'Orgrimmar, Grommash Hold', 'Horde', { id: 4974, shareable: true, chain: { length: 8, first: { id: 4903, name: 'Warlord\'s Command' }, last: { id: 6570, name: 'Emberstrife' } } }),
  ],

  // New WoW Forever dungeons.
  'Hall of Thanes': [
    q('A Visitor to Dun Morogh', 'Beldin Steelgrill', 'Dun Morogh', 'Alliance', { foreverId: 96408 }),
    q('Farsen\'s Watch', 'Earthseer Farsen', 'Dun Morogh', 'Alliance', { foreverId: 96392 }),
    q('Nip \'Em in the Bud', 'Earthseer Farsen', 'Dun Morogh', 'Alliance', { foreverId: 96390 }),
    q('An Ancient Grudge', 'Ghostly Attendant', 'Inside Hall of Thanes', 'Both', { foreverId: 96395 }),
    q('Important Heirlooms', 'Thom Filch', 'Ironforge', 'Both', { foreverId: 96403 }),
    q('The Restless Dead', 'Afadra Dunwall', 'Ironforge', 'Alliance', { foreverId: 96394 }),
  ],
  'Ruins of Lordaeron': [
    q('Abominable Creatures', 'Captain Truman', 'Inside Ruins of Lordaeron', 'Alliance', { foreverId: 95250 }),
    q('A Frightened Request', 'Tabitha Heartweaver', 'Silverpine Forest', 'Horde', { foreverId: 92401 }),
    q('Light\'s Justice', 'Morbin Lightbane', 'Undercity', 'Horde', { foreverId: 92421 }),
    q('The Wrath of Rath\'mael', 'Deathguard Kristof', 'Tirisfal Glades', 'Horde', { foreverId: 92422 }),
    q('The New Plague', 'Theodore Griffs', 'Undercity', 'Horde', { foreverId: 95216 }),
  ],
  'Excavation Site': [
    q('Highland Hides', 'James Halloran', 'Wetlands', 'Alliance', { foreverId: 98815 }),
    q('Changing Tastes', 'Borstan', 'Orgrimmar', 'Horde', { foreverId: 95697 }),
    q('Dragonmaw Rumors', 'Zaruk', 'Arathi Highlands', 'Horde', { foreverId: 95663 }),
    q('Fallen in the Fen', 'Daewyn Songblade', 'Inside Excavation Site', 'Alliance', { foreverId: 95795 }),
    q('Heartwoven', 'Ardin Grassman', 'Inside Excavation Site', 'Alliance', { foreverId: 95809 }),
    q('Horrors in the Highland', 'Rethiel the Greenwarden', 'Wetlands', 'Alliance', { foreverId: 95646 }),
    q('Lost in the Thicket Things', 'Caitlin Grassman', 'Wetlands', 'Alliance', { foreverId: 95647 }),
    q('Open the Maw', 'Deathstalker Agent', 'Wetlands', 'Horde', { foreverId: 95682 }),
    q('Seeking Caitlin', 'Llana', 'Ashenvale', 'Alliance', { foreverId: 95737 }),
    q('Songblade Search', 'Dorin Songblade', 'Redridge Mountains', 'Alliance', { foreverId: 95772 }),
  ],
  'City of Dalaran': [
    q('Prison Break In', 'Magus Wordeen Voidglare', 'Hillsbrad Foothills', 'Horde', { foreverId: 544 }),
    q('A Green Sample', 'Shylamiir', 'Stormwind City', 'Alliance', { foreverId: 92456 }),
    q('Friend of the Kirin Tor', 'Image of Archmage Modera', 'Silverpine Forest', 'Alliance', { foreverId: 92459 }),
    q('Heart of Disruption', 'Image of Archmage Modera', 'Silverpine Forest', 'Alliance', { foreverId: 92458 }),
    q('Heart of Disruption', 'Image of Archmage Modera', 'Silverpine Forest', 'Horde', { foreverId: 96984 }),
    q('Opportunistic Education', 'Rexxie Copperclutch', null, 'Horde', { foreverId: 96987 }),
    q('Power Overwhelming', 'High Sorcerer Andromath', 'Stormwind City', 'Alliance', { foreverId: 92489 }),
    q('Shrewd Negotiations', 'Magus Wordeen Voidglare', 'Hillsbrad Foothills', 'Horde', { foreverId: 97287 }),
    q('Source of Power', 'Doctor Martin Felben', 'Undercity', 'Horde', { foreverId: 96988 }),
    q('Starving Arcane', 'Image of Archmage Modera', 'Silverpine Forest', 'Alliance', { foreverId: 92457 }),
    q('The Grave Knight', 'Melisara', 'Hillsbrad Foothills', 'Horde', { foreverId: 96986 }),
    q('An Alarming Request', 'Emissary Jacques', 'Hillsbrad Foothills', 'Alliance', { foreverId: 92432 }),
    q('Key to the City', 'Magus Wordeen Voidglare', 'Hillsbrad Foothills', 'Horde', { foreverId: 93680 }),
    q('Blood in the Streets', 'Magus Wordeen Voidglare', 'Hillsbrad Foothills', 'Horde', { foreverId: 92434 }),
  ],
  'The Drowned City': [
    q('The Only Good Brinescale...', null, null, 'Horde', { foreverId: 95776 }),
    q('Ancient Gurubashi Idol', 'Mazu\'kon', 'Mulgore', 'Horde', { foreverId: 96774 }),
    q('Magics of the Drowned City', null, null, 'Alliance', { foreverId: 95788 }),
    q('Take Two With Water', 'Loremaster Dibbs', 'Hillsbrad Foothills', 'Alliance', { foreverId: 95787 }),
    q('The Drowned City', null, null, 'Horde', { foreverId: 95775 }),
    q('Ancient Gurubashi Secrets', null, null, 'Alliance', { foreverId: 97130 }),
    q('Shady Saltseers', null, null, 'Both', { foreverId: 95789 }),
    q('The Saltseer Captain', null, null, 'Both', { foreverId: 95791 }),
  ],
  'Krol’dok Stronghold': [
    q('Key Ingredients', null, null, 'Horde', { foreverId: 94974 }),
    q('Key Ingredients', 'Alphonse Dumas', null, 'Alliance', { foreverId: 94981 }),
    q('Krol\'dok Moulding', null, null, 'Horde', { foreverId: 94973 }),
    q('Krol\'dok Moulding', null, null, 'Alliance', { foreverId: 94980 }),
    q('A Token of Vengeance', null, null, 'Horde', { foreverId: 94975 }),
    q('Curios of Curiosity', null, null, 'Alliance', { foreverId: 94998 }),
    q('Twilight Mementos', null, null, 'Alliance', { foreverId: 94983 }),
    q('Tome of Twilight', null, null, 'Horde', { foreverId: 94972 }),
    q('Tome of Twilight', null, null, 'Alliance', { foreverId: 94984 }),
    q('Eye of Mugg', null, null, 'Horde', { foreverId: 94968 }),
    q('Eye of Mugg', null, null, 'Alliance', { foreverId: 94982 }),
    q('Vengeance of the Highborne', null, null, 'Alliance', { foreverId: 96771 }),
  ],
  'Alcaz Prison': [
    q('The Dragon\'s Journal', null, null, 'Alliance', { foreverId: 96772 }),
  ],
  'Blackmaw Hold': [
    q('Get to the Roots of It', null, null, 'Horde', { foreverId: 92343 }),
    q('Get to the Roots of It', null, null, 'Alliance', { foreverId: 92344 }),
    q('Claws That Rend, Tusks that Gore', null, null, 'Both', { foreverId: 92069 }),
    q('Blackmaw Magic', null, null, 'Alliance', { foreverId: 97173 }),
    q('Blackmaw Magic', null, null, 'Horde', { foreverId: 97198 }),
  ],
  'Shaper’s Terrace': [
    q('Crystalline Elements', null, null, 'Horde', { foreverId: 95928 }),
  ],
};

/** The quests for this dungeon that a group of the given faction can pick up (all of them when it's null). */
export function questsFor(dungeon: string, faction: 'Alliance' | 'Horde' | null = null): DungeonQuest[] {
  const quests = DUNGEON_QUESTS[dungeon] ?? [];
  return faction ? quests.filter((quest) => quest.faction === 'Both' || quest.faction === faction) : quests;
}
