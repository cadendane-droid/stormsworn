import type { ItemInstance, MetaState, OrderId, RunState, StatBlock, StatMods } from '../types';
import { defaultMeta, loadSave, persist } from './save';
import { ORDERS } from '../data/orders';
import { blessingById } from '../data/blessings';
import { talentById } from '../data/talents';
import { affixById } from '../data/affixes';
import { ITEMS } from '../data/items';
import { SIGILS } from '../data/sigils';

/**
 * Global game state: persistent meta + current run + derived modifiers.
 * Scenes read/write through this; save/load is centralized here.
 */
class GameState {
  meta: MetaState = defaultMeta();
  run: RunState | null = null;
  private uidCounter = 1;

  load(): void {
    const file = loadSave();
    this.meta = file.meta;
    this.run = file.run ?? null;
    // uid counter must exceed any saved item uid
    if (this.run) {
      const all = [...this.run.inventory, ...this.run.hotbar, ...Object.values(this.run.equipment)];
      for (const it of all) if (it && it.uid >= this.uidCounter) this.uidCounter = it.uid + 1;
    }
  }

  save(): void {
    persist(this.meta, this.run ?? undefined);
  }

  nextUid(): number { return this.uidCounter++; }

  makeItem(defId: string, rarity: ItemInstance['rarity'] = 'common', affixes: ItemInstance['affixes'] = [], qty = 1): ItemInstance {
    return { uid: this.nextUid(), defId, qty, rarity, affixes };
  }

  newRun(orderId: OrderId, seed: string, sigils: string[]): void {
    this.run = {
      seed, level: 1, orderId, sigils,
      vowTier: 1, playerLevel: 1, xp: 0,
      blessings: [],
      inventory: new Array(20).fill(null),
      equipment: {},
      hotbar: [null, null, null, null],
      hp: -1, // -1 → full at spawn
      glow: 30,
      shardsDun: 0, shardsLit: 0,
      kills: 0, bossesKilled: 0, firstsThisRun: 0,
      startedAt: 0,
    };
    // starting gear from the Forge district
    const weaponTierIds = ['wpn-worn', 'wpn-tempered', 'wpn-stormforged'];
    const wid = weaponTierIds[Math.min(this.meta.startWeaponTier, this.meta.haven.forge ? 1 : 0)];
    this.run.equipment.weapon = this.makeItem(wid);
    this.run.hotbar[0] = this.makeItem('stormsalve', 'common', [], this.meta.haven.apothecary ? 3 : 2);
    this.modifiers.rebuild();
    if (this.modifiers.flag('startPotion') > 0) this.run.hotbar[1] = this.makeItem('glowdraught', 'common', [], 2);
    this.save();
  }

  /** Fragment payout math; called on death. Returns fragments earned. */
  endRun(): number {
    const run = this.run;
    if (!run) return 0;
    const depth = run.level;
    let frags = Math.floor(Math.pow(depth, 1.3) * 3) + run.bossesKilled * 15 + run.firstsThisRun * 5;
    let mult = 1;
    for (const sid of run.sigils) {
      const s = SIGILS.find((x) => x.id === sid);
      if (s) mult += s.mult;
    }
    mult += this.modifiers.flag('fragmentBonus');
    frags = Math.floor(frags * mult);
    this.meta.fragments += frags;
    const st = this.meta.stats;
    st.runs += 1; st.deaths += 1;
    st.fragmentsEarned += frags;
    st.kills += run.kills; st.bossKills += run.bossesKilled;
    if (depth > st.deepestLevel) st.deepestLevel = depth;
    const sigKey = String(run.sigils.length);
    if (depth > (st.deepestPerSigils[sigKey] ?? 0)) st.deepestPerSigils[sigKey] = depth;
    this.run = null;
    this.save();
    return frags;
  }

  // ------------------------------------------------------------------
  // Modifier aggregation: blessings + talents + equipment → stats/flags
  // ------------------------------------------------------------------
  modifiers = new (class Modifiers {
    private modsList: StatMods[] = [];
    private flags = new Map<string, number>();

    constructor(private g: GameState) {}

    rebuild(): void {
      this.modsList = [];
      this.flags.clear();
      const run = this.g.run;
      if (!run) return;
      const push = (mods?: StatMods, flag?: string, flagValue?: number) => {
        if (mods) this.modsList.push(mods);
        if (flag) this.flags.set(flag, (this.flags.get(flag) ?? 0) + (flagValue ?? 1));
      };
      for (const bid of run.blessings) {
        const b = blessingById(bid);
        if (b) push(b.mods, b.flag, b.flagValue);
      }
      for (const tid of this.g.meta.talents[run.orderId] ?? []) {
        const t = talentById(tid);
        if (t) push(t.mods, t.flag, t.flagValue);
      }
      for (const item of Object.values(run.equipment)) {
        if (!item) continue;
        const def = ITEMS[item.defId];
        if (def?.baseMods) this.modsList.push(def.baseMods);
        for (const ra of item.affixes) {
          const af = affixById(ra.id);
          if (!af) continue;
          if (af.mods) this.modsList.push(af.mods(ra.value));
          if (af.flag) this.flags.set(af.flag, (this.flags.get(af.flag) ?? 0) + ra.value);
        }
      }
      // warden boons (small permanent bonuses per collected warden entry)
      const boons = this.g.meta.wardenBoons.length;
      if (boons > 0) {
        this.modsList.push({ mult: { damage: boons * 0.01, maxHealth: boons * 0.01, moveSpeed: boons * 0.005 } });
      }
      // vow tier bonuses
      if (run.vowTier >= 2) this.modsList.push({ add: { maxHealth: 20, maxGlow: 20 } });
      if (run.vowTier >= 3) this.modsList.push({ mult: { damage: 0.4 } });
      if (run.vowTier >= 4) this.modsList.push({ mult: { damage: 0.15 } });
      // frailty sigil
      if (run.sigils.includes('sg-frail')) this.modsList.push({ mult: { maxHealth: -0.3 } });
    }

    stats(): StatBlock {
      const run = this.g.run;
      const base = run ? ORDERS[run.orderId].base : ORDERS.galewarden.base;
      const out: StatBlock = { ...base };
      for (const m of this.modsList) {
        if (m.add) for (const [k, v] of Object.entries(m.add)) (out[k as keyof StatBlock] as number) += v as number;
      }
      const multAcc: Partial<Record<keyof StatBlock, number>> = {};
      for (const m of this.modsList) {
        if (m.mult) for (const [k, v] of Object.entries(m.mult)) multAcc[k as keyof StatBlock] = (multAcc[k as keyof StatBlock] ?? 0) + (v as number);
      }
      for (const [k, v] of Object.entries(multAcc)) (out[k as keyof StatBlock] as number) *= 1 + (v as number);
      out.maxHealth = Math.max(1, Math.round(out.maxHealth));
      out.armor = Math.max(0, out.armor);
      out.critChance = Math.min(1, out.critChance);
      return out;
    }

    flag(id: string): number { return this.flags.get(id) ?? 0; }
    has(id: string): boolean { return this.flags.has(id); }
  })(this);
}

export const G = new GameState();
