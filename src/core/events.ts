// Typed global event bus. Systems communicate through events, never direct imports.

export interface GameEvents {
  'player:hit': { amount: number; source: string };
  'player:healed': { amount: number };
  'player:dodge': void;
  'player:levelup': { level: number };
  'player:died': void;
  'enemy:killed': { enemyId: string; x: number; y: number; elite: boolean };
  'boss:killed': { bossId: string };
  'storm:phase': { phase: 'calm' | 'warning' | 'storm' | 'passing' };
  'storm:survivedOpen': void;
  'pylon:charged': { index: number };
  'waygate:opened': void;
  'blessing:applied': { id: string };
  'vow:spoken': { tier: number };
  'lore:found': { id: string };
  'glow:changed': { glow: number; max: number };
  'hp:changed': { hp: number; max: number };
  'stamina:changed': { stamina: number; max: number };
  'shards:changed': { dun: number; lit: number };
  'xp:changed': { xp: number; next: number; level: number };
  'hotbar:used': { slot: number };
  'inventory:changed': void;
  'objective:changed': { text: string };
  'toast': { text: string; color?: number };
}

type Handler<T> = (payload: T) => void;

class EventBus {
  private handlers = new Map<string, Set<Handler<unknown>>>();

  on<K extends keyof GameEvents>(event: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.handlers.get(event as string);
    if (!set) { set = new Set(); this.handlers.set(event as string, set); }
    set.add(fn as Handler<unknown>);
    return () => set!.delete(fn as Handler<unknown>);
  }

  emit<K extends keyof GameEvents>(event: K, ...payload: GameEvents[K] extends void ? [] : [GameEvents[K]]): void {
    const set = this.handlers.get(event as string);
    if (!set) return;
    for (const fn of [...set]) fn(payload[0]);
  }

  /** Remove all handlers — called on scene teardown between runs. */
  clear(): void { this.handlers.clear(); }
}

export const bus = new EventBus();
