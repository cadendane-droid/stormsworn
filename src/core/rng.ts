// Seeded RNG — mulberry32 stream seeded via xmur3 string hash.
// Gameplay code must NEVER call Math.random; always thread an Rng.

export function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

export function mulberry32(a: number): () => number {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  private fn: () => number;

  constructor(seed: string) {
    this.fn = mulberry32(xmur3(seed)());
  }

  /** [0, 1) */
  next(): number { return this.fn(); }

  /** [min, max) float */
  range(min: number, max: number): number { return min + (max - min) * this.fn(); }

  /** [min, max] inclusive int */
  int(min: number, max: number): number { return Math.floor(this.range(min, max + 1)); }

  chance(p: number): boolean { return this.fn() < p; }

  pick<Type>(arr: readonly Type[]): Type { return arr[Math.floor(this.fn() * arr.length)]; }

  /** Weighted pick: items paired with weights. */
  weighted<Type>(items: readonly Type[], weightOf: (t: Type) => number): Type {
    let total = 0;
    for (const it of items) total += weightOf(it);
    let roll = this.fn() * total;
    for (const it of items) {
      roll -= weightOf(it);
      if (roll <= 0) return it;
    }
    return items[items.length - 1];
  }

  shuffle<Type>(arr: Type[]): Type[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.fn() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** Derive an independent child stream (e.g. per level, per system). */
  child(tag: string): Rng {
    return new Rng(`${tag}:${Math.floor(this.fn() * 0xffffffff)}`);
  }
}

const SEED_WORDS = [
  'GALE', 'VOW', 'SHARD', 'ECHO', 'STORM', 'NULL', 'GLOW', 'AURETH',
  'HAVEN', 'CHASM', 'DUSK', 'EMBER', 'BLOOM', 'WARDEN', 'CREST', 'RIFT',
];

/** Human-friendly random seed like "STORM-4821". Uses Math.random by design: only for choosing a seed. */
export function randomSeed(): string {
  const w = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  const n = Math.floor(Math.random() * 9000) + 1000;
  return `${w}-${n}`;
}
