import type { Rng } from '../core/rng';
import type { ItemInstance, ItemKind, Rarity } from '../types';
import { AFFIXES } from '../data/affixes';
import { ITEMS, CONSUMABLE_IDS, WEAPON_IDS, ARMOR_IDS, TRINKET_IDS } from '../data/items';
import { G } from '../core/state';

const RARITY_WEIGHTS: [Rarity, number][] = [
  ['common', 58], ['fine', 27], ['sworn', 12], ['aurethian', 3],
];

export function rollRarity(rng: Rng, level: number): Rarity {
  const shifted = RARITY_WEIGHTS.map(([r, w], i) => [r, w + (i > 0 ? level * 1.2 : -level * 1.5)] as [Rarity, number]);
  let total = 0;
  for (const [, w] of shifted) total += Math.max(1, w);
  let roll = rng.next() * total;
  for (const [r, w] of shifted) {
    roll -= Math.max(1, w);
    if (roll <= 0) return r;
  }
  return 'common';
}

const AFFIX_COUNT: Record<Rarity, number> = { common: 0, fine: 1, sworn: 2, aurethian: 2 };

/** Generate a full item instance with rarity + rolled affixes. */
export function generateItem(rng: Rng, level: number, kind?: ItemKind): ItemInstance {
  const k: ItemKind = kind ?? rng.weighted(
    ['consumable', 'weapon', 'armor', 'trinket'] as ItemKind[],
    (x) => (x === 'consumable' ? 5 : x === 'weapon' ? 2 : x === 'armor' ? 2 : 2),
  );
  const pool = k === 'consumable' ? CONSUMABLE_IDS : k === 'weapon' ? WEAPON_IDS : k === 'armor' ? ARMOR_IDS : TRINKET_IDS;
  const eligible = pool.filter((id) => (ITEMS[id].minLevel ?? 1) <= level);
  const defId = rng.weighted(eligible.length ? eligible : pool.slice(0, 1), (id) => ITEMS[id].weight ?? 1);
  const def = ITEMS[defId];

  if (def.kind === 'consumable') {
    return G.makeItem(defId, 'common', [], rng.int(1, 2));
  }

  const rarity = rollRarity(rng, level);
  const nAffixes = AFFIX_COUNT[rarity];
  const eligibleAffixes = AFFIXES.filter((a) => a.slots.includes(def.kind));
  const affixes: ItemInstance['affixes'] = [];
  const used = new Set<string>();
  for (let i = 0; i < nAffixes && eligibleAffixes.length; i++) {
    const a = rng.pick(eligibleAffixes.filter((x) => !used.has(x.id)));
    if (!a) break;
    used.add(a.id);
    const bias = rarity === 'aurethian' ? 0.6 : rarity === 'sworn' ? 0.3 : 0;
    const v = Math.round(a.min + (a.max - a.min) * Math.min(1, rng.next() + bias));
    affixes.push({ id: a.id, value: v });
  }
  return G.makeItem(defId, rarity, affixes);
}

/** Chest contents: 1–2 items, biased toward equipment. */
export function chestLoot(rng: Rng, level: number): ItemInstance[] {
  const out: ItemInstance[] = [generateItem(rng, level, rng.weighted(['weapon', 'armor', 'trinket'] as ItemKind[], () => 1))];
  if (rng.chance(0.5)) out.push(generateItem(rng, level, 'consumable'));
  return out;
}
