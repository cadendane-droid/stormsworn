import type { OrderId, TalentDef } from '../types';

// Talent constellations ("the Bond") — permanent, bought with Echo Fragments.
// 12 nodes per order: 4 tiers x 3 columns. A node requires the node above it.

interface NodeSpec {
  tier: number; col: number; cost: number;
  name: string; desc: string;
  mods?: TalentDef['mods']; flag?: string; flagValue?: number;
}

function tree(order: OrderId, nodes: NodeSpec[]): TalentDef[] {
  return nodes.map((n) => ({
    id: `${order}-t${n.tier}c${n.col}`,
    order,
    requires: n.tier > 0 ? `${order}-t${n.tier - 1}c${n.col}` : undefined,
    ...n,
  }));
}

export const TALENTS: TalentDef[] = [
  ...tree('galewarden', [
    { tier: 0, col: 0, cost: 10, name: 'First Steps', desc: '+8% move speed.', mods: { mult: { moveSpeed: 0.08 } } },
    { tier: 0, col: 1, cost: 10, name: 'Spear Drills', desc: '+8% damage.', mods: { mult: { damage: 0.08 } } },
    { tier: 0, col: 2, cost: 10, name: 'Deep Lungs', desc: '+20 max stormglow.', mods: { add: { maxGlow: 20 } } },
    { tier: 1, col: 0, cost: 25, name: 'Fourth Wind', desc: '+1 max stamina.', mods: { add: { maxStamina: 1 } } },
    { tier: 1, col: 1, cost: 25, name: 'Point Control', desc: '+6% critical chance.', mods: { add: { critChance: 0.06 } } },
    { tier: 1, col: 2, cost: 25, name: 'Provisioned', desc: 'Begin each run with a Stormsalve in your hotbar.', flag: 'startPotion', flagValue: 1 },
    { tier: 2, col: 0, cost: 50, name: 'Wind Trail', desc: 'Galedash leaves a slipstream that speeds you when crossed.', flag: 'dashTrail', flagValue: 1 },
    { tier: 2, col: 1, cost: 50, name: 'Long Practice', desc: '+25 max health.', mods: { add: { maxHealth: 25 } } },
    { tier: 2, col: 2, cost: 50, name: 'Storm-Callused', desc: '25% less storm damage.', flag: 'stormResist', flagValue: 25 },
    { tier: 3, col: 0, cost: 90, name: 'The Sky Accepts You', desc: 'Dodge distance +35%.', flag: 'dodgeDist', flagValue: 0.35 },
    { tier: 3, col: 1, cost: 90, name: 'Eye of the Gale', desc: 'Updraft also makes enemies vulnerable (+25% damage taken).', flag: 'updraftVuln', flagValue: 0.25 },
    { tier: 3, col: 2, cost: 90, name: 'Sworn to the Wind', desc: 'Speak the Second Vow one level earlier.', flag: 'earlyVow', flagValue: 1 },
  ]),
  ...tree('emberbinder', [
    { tier: 0, col: 0, cost: 10, name: 'Kindling', desc: '+10% damage.', mods: { mult: { damage: 0.1 } } },
    { tier: 0, col: 1, cost: 10, name: 'Fireproofing', desc: '+15 max health.', mods: { add: { maxHealth: 15 } } },
    { tier: 0, col: 2, cost: 10, name: 'Bellows', desc: '+20 max stormglow.', mods: { add: { maxGlow: 20 } } },
    { tier: 1, col: 0, cost: 25, name: 'White Heat', desc: '+30% critical damage.', mods: { add: { critMult: 0.3 } } },
    { tier: 1, col: 1, cost: 25, name: 'Ashwalker', desc: 'Your own burning ground never harms you and speeds you up.', flag: 'ashwalk', flagValue: 1 },
    { tier: 1, col: 2, cost: 25, name: 'Provisioned', desc: 'Begin each run with a Stormsalve in your hotbar.', flag: 'startPotion', flagValue: 1 },
    { tier: 2, col: 0, cost: 50, name: 'Hungry Flame', desc: 'Emberwake grants 4 empowered strikes instead of 3.', flag: 'emberwakePlus', flagValue: 1 },
    { tier: 2, col: 1, cost: 50, name: 'Slag Armor', desc: '+10 armor.', mods: { add: { armor: 10 } } },
    { tier: 2, col: 2, cost: 50, name: 'Burning Thrift', desc: 'Unmake costs 15 less stormglow.', flag: 'cheapUnmake', flagValue: 15 },
    { tier: 3, col: 0, cost: 90, name: 'Everything Burns', desc: 'Your burns spread to adjacent enemies.', flag: 'burnSpread', flagValue: 1 },
    { tier: 3, col: 1, cost: 90, name: 'Forge-Heart', desc: 'While below half health, +8 armor and +15% damage.', flag: 'forgeHeart', flagValue: 1 },
    { tier: 3, col: 2, cost: 90, name: 'Sworn to the Flame', desc: 'Speak the Second Vow one level earlier.', flag: 'earlyVow', flagValue: 1 },
  ]),
  ...tree('verdant', [
    { tier: 0, col: 0, cost: 10, name: 'Green Thumb', desc: '+20 max health.', mods: { add: { maxHealth: 20 } } },
    { tier: 0, col: 1, cost: 10, name: 'Wide Swings', desc: '+8% damage.', mods: { mult: { damage: 0.08 } } },
    { tier: 0, col: 2, cost: 10, name: 'Water-Wise', desc: '+20 max stormglow.', mods: { add: { maxGlow: 20 } } },
    { tier: 1, col: 0, cost: 25, name: 'Deep Roots', desc: '+8 armor.', mods: { add: { armor: 8 } } },
    { tier: 1, col: 1, cost: 25, name: 'Harvest Rhythm', desc: '+6% critical chance.', mods: { add: { critChance: 0.06 } } },
    { tier: 1, col: 2, cost: 25, name: 'Provisioned', desc: 'Begin each run with a Stormsalve in your hotbar.', flag: 'startPotion', flagValue: 1 },
    { tier: 2, col: 0, cost: 50, name: 'Perennial', desc: 'Glow-fed healing is twice as fast.', flag: 'trickleFast', flagValue: 2 },
    { tier: 2, col: 1, cost: 50, name: 'Long Haft', desc: 'Scythe reach +20%.', flag: 'reach', flagValue: 0.2 },
    { tier: 2, col: 2, cost: 50, name: 'Weatherproof', desc: '25% less storm damage.', flag: 'stormResist', flagValue: 25 },
    { tier: 3, col: 0, cost: 90, name: 'The Garden Defends', desc: 'Bloomtide blooms last twice as long.', flag: 'bloomLong', flagValue: 2 },
    { tier: 3, col: 1, cost: 90, name: 'Pruning', desc: 'Lashvine also rips 10 armor from its target.', flag: 'vineShred', flagValue: 10 },
    { tier: 3, col: 2, cost: 90, name: 'Sworn to the Green', desc: 'Speak the Second Vow one level earlier.', flag: 'earlyVow', flagValue: 1 },
  ]),
  ...tree('duskweaver', [
    { tier: 0, col: 0, cost: 10, name: 'Steady Hand', desc: '+8% damage.', mods: { mult: { damage: 0.08 } } },
    { tier: 0, col: 1, cost: 10, name: 'Dark-Adapted', desc: '+6% critical chance.', mods: { add: { critChance: 0.06 } } },
    { tier: 0, col: 2, cost: 10, name: 'Moonlit Reserves', desc: '+25 max stormglow.', mods: { add: { maxGlow: 25 } } },
    { tier: 1, col: 0, cost: 25, name: 'Fast Bolts', desc: 'Projectiles travel 30% faster.', flag: 'boltSpeed', flagValue: 0.3 },
    { tier: 1, col: 1, cost: 25, name: 'Thin Silhouette', desc: '+12 max health.', mods: { add: { maxHealth: 12 } } },
    { tier: 1, col: 2, cost: 25, name: 'Provisioned', desc: 'Begin each run with a Stormsalve in your hotbar.', flag: 'startPotion', flagValue: 1 },
    { tier: 2, col: 0, cost: 50, name: 'Twin Shadows', desc: 'Duskstep leaves a second decoy.', flag: 'twinDecoy', flagValue: 1 },
    { tier: 2, col: 1, cost: 50, name: 'Patient Knife', desc: '+35% critical damage.', mods: { add: { critMult: 0.35 } } },
    { tier: 2, col: 2, cost: 50, name: 'Night Economy', desc: 'Veil costs 15 less stormglow.', flag: 'cheapVeil', flagValue: 15 },
    { tier: 3, col: 0, cost: 90, name: 'The Dark Between Steps', desc: 'Dodging leaves a decoy behind.', flag: 'dodgeDecoy', flagValue: 1 },
    { tier: 3, col: 1, cost: 90, name: 'Executioner’s Dusk', desc: 'Crits against slowed enemies deal +50% damage.', flag: 'slowExecute', flagValue: 0.5 },
    { tier: 3, col: 2, cost: 90, name: 'Sworn to the Dusk', desc: 'Speak the Second Vow one level earlier.', flag: 'earlyVow', flagValue: 1 },
  ]),
];

export function talentsFor(order: OrderId): TalentDef[] {
  return TALENTS.filter((t) => t.order === order);
}

export function talentById(id: string): TalentDef | undefined {
  return TALENTS.find((t) => t.id === id);
}
