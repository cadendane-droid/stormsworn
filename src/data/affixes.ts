import type { AffixDef } from '../types';

// Rolled affixes on equipment. `flag` values are consumed by systems via Modifiers.flag(id).
export const AFFIXES: AffixDef[] = [
  { id: 'af-swift', name: 'of the Gale', desc: (v) => `+${v}% move speed`, slots: ['weapon', 'armor', 'trinket'], min: 6, max: 14, mods: (v) => ({ mult: { moveSpeed: v / 100 } }) },
  { id: 'af-keen', name: 'of Keen Edges', desc: (v) => `+${v}% critical chance`, slots: ['weapon', 'trinket'], min: 4, max: 10, mods: (v) => ({ add: { critChance: v / 100 } }) },
  { id: 'af-brutal', name: 'of Sundering', desc: (v) => `+${v}% damage`, slots: ['weapon'], min: 6, max: 16, mods: (v) => ({ mult: { damage: v / 100 } }) },
  { id: 'af-stalwart', name: 'of the Bulwark', desc: (v) => `+${v} armor`, slots: ['armor', 'trinket'], min: 4, max: 12, mods: (v) => ({ add: { armor: v } }) },
  { id: 'af-vital', name: 'of Deep Roots', desc: (v) => `+${v} max health`, slots: ['armor', 'trinket'], min: 10, max: 30, mods: (v) => ({ add: { maxHealth: v } }) },
  { id: 'af-glowing', name: 'of the Lit Shard', desc: (v) => `+${v} max stormglow`, slots: ['weapon', 'armor', 'trinket'], min: 15, max: 40, mods: (v) => ({ add: { maxGlow: v } }) },
  { id: 'af-greedy', name: 'of the Gleaner', desc: (v) => `+${v}% pickup radius`, slots: ['trinket', 'armor'], min: 20, max: 60, mods: (v) => ({ mult: { pickupRadius: v / 100 } }) },
  { id: 'af-cruel', name: 'of Ruin', desc: (v) => `+${v}% critical damage`, slots: ['weapon', 'trinket'], min: 15, max: 40, mods: (v) => ({ add: { critMult: v / 100 } }) },
  // behavior flags
  { id: 'af-stormheart', name: 'of the Stormheart', desc: (v) => `${v}% less storm damage`, slots: ['armor', 'trinket'], min: 20, max: 50, flag: 'stormResist' },
  { id: 'af-patient', name: 'of Patience', desc: (v) => `lit shards decay ${v}% slower`, slots: ['trinket'], min: 30, max: 70, flag: 'shardPatience' },
  { id: 'af-thirsty', name: 'of the Drawn Breath', desc: (v) => `drawing glow is ${v}% faster`, slots: ['trinket', 'weapon'], min: 25, max: 60, flag: 'drawSpeed' },
  { id: 'af-echoing', name: 'of Echoes', desc: (v) => `+${v}% stormglow from shards`, slots: ['trinket', 'armor'], min: 15, max: 35, flag: 'glowGain' },
  { id: 'af-vengeful', name: 'of Answered Hurts', desc: (v) => `taking damage restores ${v} stormglow`, slots: ['armor'], min: 3, max: 8, flag: 'hurtGlow' },
  { id: 'af-nimble', name: 'of the Sidestep', desc: (v) => `dodging costs ${v}% less stamina`, slots: ['armor', 'trinket'], min: 20, max: 40, flag: 'dodgeCost' },
];

export function affixById(id: string): AffixDef | undefined {
  return AFFIXES.find((a) => a.id === id);
}
