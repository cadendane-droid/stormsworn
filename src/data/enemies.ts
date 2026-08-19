import type { EnemyDef } from '../types';

export const ENEMIES: Record<string, EnemyDef> = {
  skitterling: {
    id: 'skitterling', name: 'Skitterling', tex: 'enemy-skitterling',
    biomes: ['shardplains'], hp: 22, damage: 8, speed: 120, aggroRange: 9, attackRange: 30,
    windupMs: 380, recoverMs: 500, attackKind: 'melee', xp: 6, packMin: 3, packMax: 5, weight: 10, minLevel: 1,
    bestiary: 'A hand-sized shellback that hunts in skittering packs. Alone it is a nuisance; the plains do not deal in alone.',
  },
  shardlobber: {
    id: 'shardlobber', name: 'Shardlobber', tex: 'enemy-shardlobber',
    biomes: ['shardplains', 'nullwastes'], hp: 30, damage: 10, speed: 70, aggroRange: 11, attackRange: 260,
    windupMs: 700, recoverMs: 900, attackKind: 'projectile', projectileTex: 'p-shardproj', xp: 10, packMin: 1, packMax: 2, weight: 6, minLevel: 1,
    bestiary: 'A crab that farms glowshards on its own back, then throws them at anything that looks hungry. Thrift and violence in one shell.',
  },
  hollowhusk: {
    id: 'hollowhusk', name: 'Hollow Husk', tex: 'enemy-hollowhusk',
    biomes: ['shardplains', 'ruins', 'nullwastes'], hp: 70, damage: 16, speed: 60, aggroRange: 8, attackRange: 40,
    windupMs: 650, recoverMs: 800, attackKind: 'melee', xp: 16, packMin: 1, packMax: 2, weight: 5, minLevel: 1,
    bestiary: 'What remains when the Null finishes with a person. It walks its old roads and waits by its old doors. Its eyes are unlit glass.',
  },
  glowwisp: {
    id: 'glowwisp', name: 'Sour Wisp', tex: 'enemy-glowwisp',
    biomes: ['crysglade'], hp: 18, damage: 9, speed: 140, aggroRange: 12, attackRange: 220,
    windupMs: 500, recoverMs: 600, attackKind: 'projectile', projectileTex: 'p-bolt', xp: 9, packMin: 2, packMax: 4, weight: 8, minLevel: 4,
    bestiary: 'A mote-swarm gone wrong — emotion curdled into appetite. It tastes of the feelings it stole. Mostly fear.',
  },
  snapjaw: {
    id: 'snapjaw', name: 'Snapjaw', tex: 'enemy-snapjaw',
    biomes: ['crysglade'], hp: 45, damage: 14, speed: 95, aggroRange: 7, attackRange: 36,
    windupMs: 450, recoverMs: 550, attackKind: 'melee', xp: 12, packMin: 2, packMax: 3, weight: 8, minLevel: 4,
    bestiary: 'The Crysglade’s groundcover, grown teeth. It lies flat as any vine until warmth passes within reach.',
  },
  crystallurker: {
    id: 'crystallurker', name: 'Crystal Lurker', tex: 'enemy-crystallurker',
    biomes: ['crysglade', 'nullwastes'], hp: 38, damage: 15, speed: 150, aggroRange: 10, attackRange: 140,
    windupMs: 550, recoverMs: 700, attackKind: 'lunge', xp: 14, packMin: 1, packMax: 2, weight: 6, minLevel: 5,
    bestiary: 'A spider that grew its web from crystal and wears the leftovers. It leaps the length of a wagon and lands where you were.',
  },
  ruinshade: {
    id: 'ruinshade', name: 'Ruin Shade', tex: 'enemy-ruinshade',
    biomes: ['ruins'], hp: 34, damage: 13, speed: 110, aggroRange: 10, attackRange: 38,
    windupMs: 500, recoverMs: 600, attackKind: 'melee', xp: 13, packMin: 2, packMax: 3, weight: 8, minLevel: 7,
    bestiary: 'Grief with a shape. The Sunken Ruins are thick with them near the old vowhall, where the last stand was sworn and lost.',
  },
  boneward: {
    id: 'boneward', name: 'Boneward', tex: 'enemy-boneward',
    biomes: ['ruins'], hp: 90, damage: 18, speed: 55, aggroRange: 8, attackRange: 42,
    windupMs: 750, recoverMs: 900, attackKind: 'melee', xp: 20, packMin: 1, packMax: 1, weight: 5, minLevel: 7,
    bestiary: 'A sentry of the old city, still at its post. The armor held better than the man. Both keep working.',
  },
  cryptbat: {
    id: 'cryptbat', name: 'Cryptbat', tex: 'enemy-cryptbat',
    biomes: ['ruins', 'crysglade'], hp: 16, damage: 7, speed: 170, aggroRange: 13, attackRange: 150,
    windupMs: 400, recoverMs: 450, attackKind: 'lunge', xp: 7, packMin: 3, packMax: 5, weight: 7, minLevel: 6,
    bestiary: 'It nests in the ruin-vaults and dislikes lanterns, torches, glowshards, and you.',
  },
  nullspawn: {
    id: 'nullspawn', name: 'Nullspawn', tex: 'enemy-nullspawn',
    biomes: ['nullwastes'], hp: 40, damage: 15, speed: 130, aggroRange: 11, attackRange: 32,
    windupMs: 350, recoverMs: 450, attackKind: 'melee', xp: 15, packMin: 2, packMax: 4, weight: 9, minLevel: 10,
    bestiary: 'Not a creature — a hole shaped like one. Where it walks, the ground forgets what grew there.',
  },
  voidmaw: {
    id: 'voidmaw', name: 'Voidmaw', tex: 'enemy-voidmaw',
    biomes: ['nullwastes'], hp: 55, damage: 17, speed: 60, aggroRange: 12, attackRange: 280,
    windupMs: 800, recoverMs: 1000, attackKind: 'projectile', projectileTex: 'p-bolt', xp: 18, packMin: 1, packMax: 2, weight: 6, minLevel: 10,
    bestiary: 'A mouth with no owner, drifting at head height. What it swallows does not appear to go anywhere. That is the worst part.',
  },
  hollowknight: {
    id: 'hollowknight', name: 'Hollow Knight', tex: 'enemy-hollowknight',
    biomes: ['nullwastes', 'ruins'], hp: 110, damage: 22, speed: 90, aggroRange: 10, attackRange: 48,
    windupMs: 600, recoverMs: 700, attackKind: 'melee', xp: 30, packMin: 1, packMax: 1, weight: 3, minLevel: 9,
    bestiary: 'A Sworn who fell at the Breaking and kept fighting for the other side. The blade-forms are still perfect. That is how you know them.',
  },
};

export const ELITE_AFFIXES = [
  { id: 'stormtouched', name: 'Stormtouched', desc: 'Chain lightning arcs on hit' },
  { id: 'shellbound', name: 'Shellbound', desc: 'Takes 60% less damage from the front' },
  { id: 'hollowing', name: 'Hollowing', desc: 'Aura drains your stormglow' },
  { id: 'splitting', name: 'Splitting', desc: 'Splits in two on death' },
  { id: 'vengeful', name: 'Vengeful', desc: 'Detonates on death — stay clear' },
] as const;
