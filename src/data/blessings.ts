import type { BlessingDef } from '../types';

// Echo Blessings — in-run boons chosen at level-ups and shrines.
// `flag` behaviors are implemented in systems/combat.ts and entities/Player.ts.
export const BLESSINGS: BlessingDef[] = [
  // ---------------- GALE (mobility, wind, dodging) ----------------
  { id: 'g-swift', pool: 'gale', rarity: 'common', name: 'Tailwind', desc: '+12% move speed.', mods: { mult: { moveSpeed: 0.12 } } },
  { id: 'g-stamina', pool: 'gale', rarity: 'common', name: 'Second Breath', desc: '+1 maximum stamina.', mods: { add: { maxStamina: 1 } } },
  { id: 'g-dodgewave', pool: 'gale', rarity: 'fine', name: 'Parting Gust', desc: 'Dodging releases a wave of wind that damages nearby enemies.', flag: 'dodgeWave', flagValue: 14 },
  { id: 'g-dashdmg', pool: 'gale', rarity: 'fine', name: 'Cutting Wind', desc: 'Galedash and dodge deal +80% damage.', flag: 'dashDamage', flagValue: 0.8 },
  { id: 'g-slipstream', pool: 'gale', rarity: 'fine', name: 'Slipstream', desc: 'After dodging, your next attack is a guaranteed critical.', flag: 'dodgeCrit', flagValue: 1 },
  { id: 'g-cheapdodge', pool: 'gale', rarity: 'common', name: 'Featherstep', desc: 'Dodging costs 35% less stamina.', flag: 'dodgeCost', flagValue: 35 },
  { id: 'g-stormdancer', pool: 'gale', rarity: 'sworn', name: 'Stormdancer', desc: 'During the Worldstorm you take no wind damage and move 25% faster.', flag: 'stormDancer', flagValue: 0.25 },
  { id: 'g-crescent', pool: 'gale', rarity: 'sworn', name: 'The Air Remembers', desc: 'Combo finishers loose a wind crescent projectile.', flag: 'finisherCrescent', flagValue: 14 },
  // ---------------- EMBER (damage, burning, destruction) ----------------
  { id: 'e-sharp', pool: 'ember', rarity: 'common', name: 'Stoked Edge', desc: '+15% damage.', mods: { mult: { damage: 0.15 } } },
  { id: 'e-crit', pool: 'ember', rarity: 'common', name: 'Spitting Sparks', desc: '+8% critical chance.', mods: { add: { critChance: 0.08 } } },
  { id: 'e-burn', pool: 'ember', rarity: 'fine', name: 'Lingering Heat', desc: 'Your hits ignite enemies, burning them for 3 seconds.', flag: 'burnOnHit', flagValue: 4 },
  { id: 'e-emberkill', pool: 'ember', rarity: 'fine', name: 'Ashes to Ashes', desc: 'Slain enemies leave a burning ember on the ground.', flag: 'emberOnKill', flagValue: 10 },
  { id: 'e-chain', pool: 'ember', rarity: 'fine', name: 'Arcing Cinders', desc: 'Critical hits arc fire to a nearby enemy.', flag: 'chainOnCrit', flagValue: 12 },
  { id: 'e-execute', pool: 'ember', rarity: 'sworn', name: 'The Final Coal', desc: 'Enemies below 15% health are consumed instantly.', flag: 'execute', flagValue: 0.15 },
  { id: 'e-bloodied', pool: 'ember', rarity: 'fine', name: 'Painfire', desc: '+30% damage while below half health.', flag: 'lowHpDamage', flagValue: 0.3 },
  { id: 'e-critdmg', pool: 'ember', rarity: 'common', name: 'Deep Scorch', desc: '+35% critical damage.', mods: { add: { critMult: 0.35 } } },
  // ---------------- VERDANT (life, healing, sustain) ----------------
  { id: 'v-vital', pool: 'verdant', rarity: 'common', name: 'Rootstock', desc: '+25 maximum health.', mods: { add: { maxHealth: 25 } } },
  { id: 'v-armor', pool: 'verdant', rarity: 'common', name: 'Barkskin', desc: '+8 armor.', mods: { add: { armor: 8 } } },
  { id: 'v-lifesteal', pool: 'verdant', rarity: 'fine', name: 'The Green Tithe', desc: '6% of damage dealt returns as health.', flag: 'lifesteal', flagValue: 0.06 },
  { id: 'v-pylonheal', pool: 'verdant', rarity: 'common', name: 'Tended Ground', desc: 'Charging a pylon fully restores your health.', flag: 'healOnPylon', flagValue: 1 },
  { id: 'v-thorns', pool: 'verdant', rarity: 'fine', name: 'Thornscoat', desc: 'Attackers take 10 damage in return.', flag: 'thorns', flagValue: 10 },
  { id: 'v-stormheal', pool: 'verdant', rarity: 'fine', name: 'Rain-Fed', desc: 'The Worldstorm heals you instead of the wind cutting you.', flag: 'stormHeal', flagValue: 3 },
  { id: 'v-potion', pool: 'verdant', rarity: 'common', name: 'Deep Draughts', desc: 'Consumables are 50% more potent.', flag: 'potionPower', flagValue: 0.5 },
  { id: 'v-secondwind', pool: 'verdant', rarity: 'sworn', name: 'Springback', desc: 'Once per level, a killing blow leaves you at 1 health instead.', flag: 'secondWind', flagValue: 1 },
  // ---------------- DUSK (crits, projectiles, trickery) ----------------
  { id: 'd-crit', pool: 'dusk', rarity: 'common', name: 'Knife of Moonlight', desc: '+10% critical chance.', mods: { add: { critChance: 0.1 } } },
  { id: 'd-pierce', pool: 'dusk', rarity: 'fine', name: 'Through and Through', desc: 'Your projectiles pierce one additional enemy.', flag: 'pierce', flagValue: 1 },
  { id: 'd-slow', pool: 'dusk', rarity: 'fine', name: 'Clinging Shadow', desc: 'Your hits slow enemies by 30% for 2 seconds.', flag: 'slowOnHit', flagValue: 0.3 },
  { id: 'd-backstab', pool: 'dusk', rarity: 'fine', name: 'Unseen Angle', desc: '+35% damage to enemies not hunting you.', flag: 'umbral', flagValue: 0.35 },
  { id: 'd-freecast', pool: 'dusk', rarity: 'sworn', name: 'Borrowed Dark', desc: '20% chance abilities cost no stormglow.', flag: 'freeCast', flagValue: 0.2 },
  { id: 'd-fork', pool: 'dusk', rarity: 'sworn', name: 'The Splitting Dusk', desc: 'Projectile kills fork a bolt toward another enemy.', flag: 'forkOnKill', flagValue: 10 },
  { id: 'd-glow', pool: 'dusk', rarity: 'common', name: 'Night’s Reservoir', desc: '+30 maximum stormglow.', mods: { add: { maxGlow: 30 } } },
  { id: 'd-vanish', pool: 'dusk', rarity: 'fine', name: 'Smokestep', desc: 'Taking damage grants 1 second of untargetability. 8s cooldown.', flag: 'vanishOnHit', flagValue: 1 },
  // ---------------- AURETH (glow economy, shards, storms) ----------------
  { id: 'a-glowgain', pool: 'aureth', rarity: 'common', name: 'Wide Channels', desc: '+25% stormglow drawn from shards.', flag: 'glowGain', flagValue: 0.25 },
  { id: 'a-patience', pool: 'aureth', rarity: 'common', name: 'Kept Light', desc: 'Lit shards decay 50% slower.', flag: 'shardPatience', flagValue: 50 },
  { id: 'a-magnet', pool: 'aureth', rarity: 'common', name: 'Beckoning', desc: '+60% pickup radius.', mods: { mult: { pickupRadius: 0.6 } } },
  { id: 'a-litkill', pool: 'aureth', rarity: 'fine', name: 'Sparks from the Wound', desc: '25% chance enemies drop a lit shard on death.', flag: 'litOnKill', flagValue: 0.25 },
  { id: 'a-trickle', pool: 'aureth', rarity: 'fine', name: 'The Long Breath', desc: 'Glow-fed healing works from 25% glow instead of 50%.', flag: 'trickleLow', flagValue: 0.25 },
  { id: 'a-hurtglow', pool: 'aureth', rarity: 'fine', name: 'Struck Flint', desc: 'Taking damage restores 6 stormglow.', flag: 'hurtGlow', flagValue: 6 },
  { id: 'a-xp', pool: 'aureth', rarity: 'common', name: 'Witnessed', desc: '+20% experience.', flag: 'xpBonus', flagValue: 0.2 },
  { id: 'a-overflow', pool: 'aureth', rarity: 'sworn', name: 'Brimming Vessel', desc: 'While stormglow is full, +25% damage.', flag: 'fullGlowDamage', flagValue: 0.25 },
  { id: 'a-fragments', pool: 'aureth', rarity: 'sworn', name: 'The God’s Small Change', desc: '+30% Echo Fragments from this run.', flag: 'fragmentBonus', flagValue: 0.3 },
];

export function blessingById(id: string): BlessingDef | undefined {
  return BLESSINGS.find((b) => b.id === id);
}
