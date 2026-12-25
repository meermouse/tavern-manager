/**
 * Special posts the tavern's owner can create, in menu order. To add one, add it here and to SPECIAL_POSTS in
 * apps/api/src/images/specials.ts, which has its prompt.
 */
export const SPECIAL_POSTS = [
  { key: 'christmas', icon: '🎄', name: 'Christmas', description: 'Everyone in the tavern gathered round in one festive picture' },
] as const;

export type SpecialKey = (typeof SPECIAL_POSTS)[number]['key'];
