// Shared type definitions for STORMSWORN.
// Content data shapes live here so src/data/* stays pure data.

export type OrderId = 'galewarden' | 'emberbinder' | 'verdant' | 'duskweaver';
export type BiomeId = 'shardplains' | 'crysglade' | 'ruins' | 'nullwastes';
export type Rarity = 'common' | 'fine' | 'sworn' | 'aurethian';

// ---------- Stats ----------
export interface StatBlock {
  maxHealth: number;
  maxStamina: number;
  maxGlow: number;
  moveSpeed: number;   // px/sec
  damage: number;      // multiplier, 1 = 100%
  critChance: number;  // 0..1
  critMult: number;
  armor: number;       // flat, reduced via 100/(100+armor)
  pickupRadius: number;
}

export type StatKey = keyof StatBlock;

/** Additive/multiplicative stat modifiers contributed by blessings/talents/equipment. */
export interface StatMods {
  add?: Partial<StatBlock>;
  mult?: Partial<StatBlock>; // 0.15 = +15%
}

// ---------- Items ----------
export type ItemKind = 'consumable' | 'weapon' | 'armor' | 'trinket' | 'material';
export type EquipSlot = 'weapon' | 'armor' | 'trinket1' | 'trinket2';

export interface AffixDef {
  id: string;
  name: string;           // e.g. "of the Gale"
  desc: (v: number) => string;
  slots: ItemKind[];      // which item kinds can roll it
  min: number;
  max: number;
  mods?: (v: number) => StatMods;
  flag?: string;          // special behavior flag consumed by systems (value = rolled v)
}

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  icon: string;           // texture frame key
  desc: string;
  flavor: string;         // one line of worldbuilding
  stack?: number;         // max stack for consumables/materials
  baseMods?: StatMods;    // equipment base stats
  use?: string;           // consumable effect id, handled by systems/inventory
  usePower?: number;
  cooldown?: number;      // ms, hotbar cooldown
  minLevel?: number;      // drop gating
  weight?: number;        // drop table weight
}

export interface RolledAffix {
  id: string;
  value: number;
}

export interface ItemInstance {
  uid: number;
  defId: string;
  qty: number;
  rarity: Rarity;
  affixes: RolledAffix[];
}

// ---------- Blessings (in-run boons) ----------
export type BlessingPool = 'gale' | 'ember' | 'verdant' | 'dusk' | 'aureth';

export interface BlessingDef {
  id: string;
  pool: BlessingPool;
  rarity: Rarity;
  name: string;
  desc: string;
  mods?: StatMods;
  flag?: string;          // behavior flag consumed via Modifiers.flag()
  flagValue?: number;
}

// ---------- Talents (meta) ----------
export interface TalentDef {
  id: string;
  order: OrderId;
  name: string;
  desc: string;
  cost: number;           // echo fragments
  requires?: string;      // talent id prerequisite
  tier: number;           // row in constellation UI (0..4)
  col: number;            // column (0..3)
  mods?: StatMods;
  flag?: string;
  flagValue?: number;
}

// ---------- Enemies ----------
export interface EnemyDef {
  id: string;
  name: string;
  tex: string;
  biomes: BiomeId[];
  hp: number;
  damage: number;
  speed: number;
  aggroRange: number;     // tiles
  attackRange: number;    // px
  windupMs: number;
  recoverMs: number;
  attackKind: 'melee' | 'lunge' | 'projectile' | 'aura';
  projectileTex?: string;
  xp: number;
  scale?: number;
  fleesAt?: number;       // hp fraction
  packMin: number;
  packMax: number;
  weight: number;         // spawn weight
  minLevel: number;
  bestiary: string;       // codex text
}

export interface BossDef {
  id: string;
  name: string;
  title: string;
  tex: string;
  biome: BiomeId;
  hp: number;
  damage: number;
  speed: number;
  xp: number;
  bestiary: string;
}

// ---------- Biomes ----------
export interface BiomePalette {
  ambient: number;        // Light2D ambient color
  floorBase: string; floorAlt: string; floorDeep: string;
  wallBase: string; wallLit: string; wallDark: string;
  chasm: string; chasmEdge: string;
  glow: number;           // accent light color
  particle: number;
  fog: number;
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  levels: [number, number, number];
  palette: BiomePalette;
  chasms: boolean;
  rooms: boolean;         // BSP room blending (ruins)
  crystalLights: boolean;
  nullstorm: boolean;
  slowPatches: boolean;   // snapvine fields
  desc: string;
}

// ---------- Vows ----------
export interface VowDef {
  tier: number;
  name: string;
  text: string;           // the oath, shown in VowScene
  atLevel: number;        // in-run player level milestone
  bonus: string;          // human description
}

// ---------- Lore ----------
export type LoreCategory = 'history' | 'echoes' | 'wardens' | 'bestiary' | 'flora' | 'places';

export interface LoreDef {
  id: string;
  category: LoreCategory;
  title: string;
  text: string;
  wardenSet?: number;     // 1..9 — completing a warden's set grants a boon
}

// ---------- Sigils ----------
export interface SigilDef {
  id: string;
  name: string;
  desc: string;
  mult: number;           // fragment multiplier added (0.25 = +25%)
}

// ---------- Orders ----------
export interface AbilityDef {
  id: string;
  name: string;
  desc: string;
  glowCost: number;
  cooldown: number;       // ms
}

export interface OrderDef {
  id: OrderId;
  name: string;
  echoName: string;
  echoTitle: string;
  weapon: string;
  fantasy: string;
  tint: number;           // order accent color
  base: StatBlock;
  combo: { range: number; arc: number; damage: number; speedMs: number }[];
  ability1: AbilityDef;
  ability2: AbilityDef;
  passiveName: string;
  passiveDesc: string;
  vowbladeName: string;
  vowbladeDesc: string;
  unlockDesc: string;
  ranged?: boolean;
  greeting: string;       // haven dialogue
}

// ---------- Persistent state ----------
export interface HavenState {
  forge: boolean; apothecary: boolean; archive: boolean; vowhall: boolean; roost: boolean;
}

export interface MetaStats {
  runs: number;
  deepestLevel: number;
  kills: number;
  bossKills: number;
  pylonsCharged: number;
  stormsSurvivedOpen: number;
  deaths: number;
  fragmentsEarned: number;
  playMs: number;
  deepestPerSigils: Record<string, number>;
}

export interface MetaState {
  fragments: number;
  unlockedOrders: OrderId[];
  talents: Record<string, string[]>;      // orderId -> talent ids
  haven: HavenState;
  codex: string[];                        // lore ids
  bestiary: string[];                     // enemy ids seen/killed
  wardenBoons: number[];                  // completed warden sets
  stats: MetaStats;
  startWeaponTier: number;                // forge upgrade
  settings: { musicVol: number; sfxVol: number; screenShake: boolean };
}

export interface RunState {
  seed: string;
  level: number;
  orderId: OrderId;
  sigils: string[];
  vowTier: number;
  playerLevel: number;
  xp: number;
  blessings: string[];
  inventory: (ItemInstance | null)[];     // 20 slots
  equipment: Partial<Record<EquipSlot, ItemInstance>>;
  hotbar: (ItemInstance | null)[];        // 4 slots
  hp: number;
  glow: number;
  shardsDun: number;
  shardsLit: number;
  kills: number;
  bossesKilled: number;
  firstsThisRun: number;
  startedAt: number;                      // meta.stats.playMs bookkeeping
}

export interface SaveFile {
  version: number;
  meta: MetaState;
  run?: RunState;
}

// ---------- Map generation ----------
export const T = {
  WALL: 0,
  FLOOR: 1,
  CHASM: 2,
  BRIDGE_H: 3,
  SHELTER: 4,   // floor that blocks storm damage
  SLOW: 5,      // snapvine field floor
  NULLPOOL: 6,  // drains glow
  BRIDGE_V: 7,
} as const;

export type TileVal = (typeof T)[keyof typeof T];

export interface Poi {
  kind: 'spawn' | 'waygate' | 'pylon' | 'shrine' | 'lore' | 'chest' | 'key' | 'door' | 'boss';
  x: number; y: number;   // tile coords
}

export interface Decor {
  kind: 'stonebloom' | 'snapvine' | 'crystal' | 'carapace' | 'deposit' | 'rubble';
  x: number; y: number;
  variant: number;
}

export interface GeneratedMap {
  size: number;
  grid: Uint8Array;               // size*size of TileVal
  pois: Poi[];
  decor: Decor[];
  spawn: { x: number; y: number };
  biome: BiomeId;
  nullTouched: boolean;
}
