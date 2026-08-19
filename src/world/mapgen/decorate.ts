import { T, type BiomeDef, type Decor } from '../../types';
import type { Rng } from '../../core/rng';
import { idx } from './cellular';

/** Scatter biome decorations over floor tiles with simple spacing rejection. */
export function decorate(grid: Uint8Array, size: number, rng: Rng, biome: BiomeDef): Decor[] {
  const decor: Decor[] = [];
  const placed: { x: number; y: number }[] = [];
  const density = Math.floor(size * size * 0.022);

  const kinds: { kind: Decor['kind']; weight: number; variants: number }[] = [
    { kind: 'stonebloom', weight: biome.id === 'nullwastes' ? 1 : 5, variants: 1 },
    { kind: 'rubble', weight: 4, variants: 2 },
    { kind: 'deposit', weight: 2, variants: 1 },
    { kind: 'crystal', weight: biome.crystalLights ? 8 : 1, variants: 3 },
    { kind: 'snapvine', weight: biome.slowPatches ? 6 : 0, variants: 1 },
    { kind: 'carapace', weight: biome.id === 'shardplains' ? 4 : 0, variants: 1 },
  ];

  for (let i = 0; i < density * 3 && decor.length < density; i++) {
    const x = rng.int(2, size - 3), y = rng.int(2, size - 3);
    if (grid[idx(x, y, size)] !== T.FLOOR) continue;
    if (placed.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 3)) continue;
    const k = rng.weighted(kinds, (c) => c.weight);
    decor.push({ kind: k.kind, x, y, variant: rng.int(0, k.variants - 1) });
    placed.push({ x, y });
  }
  return decor;
}
