import type { ItemDef } from '../types';

export const ITEMS: Record<string, ItemDef> = {
  // ---------------- consumables (hotbar) ----------------
  glowdraught: {
    id: 'glowdraught', name: 'Glowdraught', kind: 'consumable', icon: 'icon-glowdraught',
    desc: 'Restores 40 stormglow.', flavor: 'Bottled breath of the storm. It hums against the cork.',
    stack: 5, use: 'restoreGlow', usePower: 40, cooldown: 1000, weight: 10,
  },
  stormsalve: {
    id: 'stormsalve', name: 'Stormsalve', kind: 'consumable', icon: 'icon-stormsalve',
    desc: 'Heals 35 health.', flavor: 'The Chorus trade it for songs. Smells of rain on hot stone.',
    stack: 5, use: 'heal', usePower: 35, cooldown: 1000, weight: 10,
  },
  stoneskin: {
    id: 'stoneskin', name: 'Stoneskin Tonic', kind: 'consumable', icon: 'icon-tonic',
    desc: '+40 armor for 4 seconds.', flavor: 'Ground stonebloom shell in crem-water. Do not chew.',
    stack: 3, use: 'armor', usePower: 40, cooldown: 6000, weight: 6, minLevel: 2,
  },
  wardcharm: {
    id: 'wardcharm', name: 'Warding Charm', kind: 'consumable', icon: 'icon-charm',
    desc: 'Negates the next hit within 6 seconds.', flavor: 'A dead Sworn’s vow-token. It still keeps one promise.',
    stack: 3, use: 'ward', usePower: 1, cooldown: 8000, weight: 5, minLevel: 3,
  },
  stormjar: {
    id: 'stormjar', name: 'Storm-in-a-Jar', kind: 'consumable', icon: 'icon-stormjar',
    desc: 'Unleashes lightning and knockback around you.', flavor: 'Someone caught this on a dare. Someone else died proving it.',
    stack: 3, use: 'stormburst', usePower: 30, cooldown: 4000, weight: 5, minLevel: 4,
  },
  whistle: {
    id: 'whistle', name: 'Chorus Whistle', kind: 'consumable', icon: 'icon-whistle',
    desc: 'Reveals the level’s waypoints on the minimap for 12 seconds.', flavor: 'Three notes. The land answers with directions.',
    stack: 3, use: 'reveal', usePower: 12, cooldown: 2000, weight: 6,
  },
  // ---------------- weapons ----------------
  'wpn-worn': {
    id: 'wpn-worn', name: 'Worn Vowpiece', kind: 'weapon', icon: 'icon-spear',
    desc: 'A bonded weapon, storm-pitted but honest.', flavor: 'It was someone’s whole oath, once.',
    baseMods: { mult: { damage: 0.05 } }, weight: 8,
  },
  'wpn-tempered': {
    id: 'wpn-tempered', name: 'Tempered Vowpiece', kind: 'weapon', icon: 'icon-blades',
    desc: 'Shardwright work: glowshard dust folded into the metal.', flavor: 'It hums when the storm is near.',
    baseMods: { mult: { damage: 0.12 } }, weight: 5, minLevel: 3,
  },
  'wpn-stormforged': {
    id: 'wpn-stormforged', name: 'Stormforged Vowpiece', kind: 'weapon', icon: 'icon-scythe',
    desc: 'Quenched in a highridge lightning strike.', flavor: 'The Shardwrights forge these once a season and pray.',
    baseMods: { mult: { damage: 0.2 }, add: { critChance: 0.05 } }, weight: 2, minLevel: 6,
  },
  // ---------------- armor ----------------
  'arm-cloak': {
    id: 'arm-cloak', name: 'Stormcloak', kind: 'armor', icon: 'icon-armor-light',
    desc: 'Waxed chullhide, cut to shed rain and worse.', flavor: 'Leeward-stitched. The seams face away from the storm.',
    baseMods: { add: { armor: 6 } }, weight: 8,
  },
  'arm-carapace': {
    id: 'arm-carapace', name: 'Carapace Half-Plate', kind: 'armor', icon: 'icon-armor-heavy',
    desc: 'Behemoth shell, ground and fitted.', flavor: 'The behemoth wore it for a century. It will outlast you too.',
    baseMods: { add: { armor: 14 }, mult: { moveSpeed: -0.05 } }, weight: 4, minLevel: 3,
  },
  'arm-sworn': {
    id: 'arm-sworn', name: 'Sworn Warplate', kind: 'armor', icon: 'icon-armor-heavy',
    desc: 'Relic armor of the old orders, glow-channeled.', flavor: 'The inside of the breastplate is engraved with all five Vows.',
    baseMods: { add: { armor: 18, maxGlow: 20 } }, weight: 2, minLevel: 7,
  },
  // ---------------- trinkets ----------------
  'trk-ring': {
    id: 'trk-ring', name: 'Glowsilt Ring', kind: 'trinket', icon: 'icon-ring',
    desc: 'A band of hardened storm-rain.', flavor: 'Wearing weather. The old fashion.',
    weight: 6,
  },
  'trk-band': {
    id: 'trk-band', name: 'Echo-Touched Band', kind: 'trinket', icon: 'icon-band',
    desc: 'Something living once circled this metal.', flavor: 'It is faintly warm on the side facing your Echo.',
    weight: 5, minLevel: 2,
  },
  'trk-idol': {
    id: 'trk-idol', name: 'Warden Idol', kind: 'trinket', icon: 'icon-idol',
    desc: 'A thumb-worn carving of one of the Nine.', flavor: 'Which Warden? The face wore away before the answer did.',
    weight: 4, minLevel: 4,
  },
  'trk-eye': {
    id: 'trk-eye', name: 'Unlit Eye', kind: 'trinket', icon: 'icon-eye',
    desc: 'A Hollowed’s glass eye. It stares at the Null.', flavor: 'Carrying it feels wrong. Leaving it felt worse.',
    weight: 2, minLevel: 8,
  },
};

export const CONSUMABLE_IDS = ['glowdraught', 'stormsalve', 'stoneskin', 'wardcharm', 'stormjar', 'whistle'];
export const WEAPON_IDS = ['wpn-worn', 'wpn-tempered', 'wpn-stormforged'];
export const ARMOR_IDS = ['arm-cloak', 'arm-carapace', 'arm-sworn'];
export const TRINKET_IDS = ['trk-ring', 'trk-band', 'trk-idol', 'trk-eye'];
