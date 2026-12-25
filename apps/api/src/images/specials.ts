import { ART_STYLE, characterReferences, describeCharacter, type Scene, type SceneCharacter } from './scene.js';

/**
 * Special posts: one-off themed pictures of everyone in the tavern, which only its owner can create. To add one, add
 * it here and to SPECIAL_POSTS in apps/web/src/specialPosts.ts.
 */
export interface SpecialPost {
  key: string;
  /** The post's caption. */
  caption: (tavernName: string) => string;
  /** The prompt's opening lines: where it is, and what everyone's doing. */
  scene: (tavernName: string) => string[];
}

export const SPECIAL_POSTS: readonly SpecialPost[] = [
  {
    key: 'christmas',
    caption: (tavern) => `Merry Christmas from ${tavern}`,
    scene: (tavern) => [
      `Setting: the cosy common room of “${tavern}”, a fantasy tavern in Azeroth, on Christmas night. A towering, ` +
        'glittering Christmas tree with a glowing star, garlands of holly and pine along the wooden beams, stockings ' +
        'over a roaring hearth, candles, strings of warm lights, piles of wrapped presents, and snow falling outside ' +
        'the frosted windows.',
      'Action: everyone in the tavern gathered round together for one big, joyful Christmas group picture, Alliance ' +
        'and Horde side by side as friends, laughing, raising tankards of mulled ale and sharing presents and a feast.',
      'Outfits: everyone keeps their own armour and look, with a festive touch added, such as a red and white Santa ' +
        'hat, a woolly scarf, reindeer antlers, tinsel or a sprig of holly. Vary it between characters, and keep ' +
        'faces visible.',
    ],
  },
];

/** The image API takes at most this many reference images. Anyone beyond that is described in words only. */
export const MAX_SPECIAL_REFERENCES = 16;

/** The prompt for a special post with every one of these characters in it, in the order given. */
export function buildSpecialScene(special: SpecialPost, characters: SceneCharacter[], tavernName: string): Scene {
  const { references, refIndex } = characterReferences(characters, MAX_SPECIAL_REFERENCES);
  const n = characters.length;
  const lines = [
    `A single festive illustration in the ${ART_STYLE}`,
    '',
    ...special.scene(tavernName),
    '',
    `Characters (${n} in total; show every one of them exactly once, and leave nobody out):`,
    ...characters.map((c, i) => {
      const ref = refIndex.get(c.id);
      const look = ref
        ? `Match reference image ${ref}: same face, hair, armour and colours.`
        : `Give them armour typical of a ${c.class ?? 'adventurer'}.`;
      return `${i + 1}. ${describeCharacter(c)}. ${look}`;
    }),
    '',
    'Composition: wide landscape group shot, everyone facing the viewer and clearly visible, arranged in rows if ' +
      'needed (some seated or kneeling in front, others standing behind), with warm, magical lighting. ' +
      'No text, captions, names, logos, user interface or watermarks anywhere in the image.',
  ];
  return {
    prompt: lines.join('\n'),
    references,
    caption: special.caption(tavernName),
    characterIds: characters.map((c) => c.id),
    dungeon: null,
  };
}
