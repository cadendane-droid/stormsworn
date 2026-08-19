import { describe, it, expect } from 'vitest';
import { Rng } from '../src/core/rng';
import { generateMap } from '../src/world/mapgen';
import { T } from '../src/types';
import { idx } from '../src/world/mapgen/cellular';
import { distanceField } from '../src/world/mapgen/connect';

function hashGrid(g: Uint8Array): number {
  let h = 2166136261;
  for (let i = 0; i < g.length; i++) { h ^= g[i]; h = Math.imul(h, 16777619); }
  return h >>> 0;
}

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('STORM-1234'), b = new Rng('STORM-1234');
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('differs across seeds', () => {
    expect(new Rng('A').next()).not.toBe(new Rng('B').next());
  });
});

describe('mapgen', () => {
  it('same seed + level → identical map', () => {
    const m1 = generateMap('VOW-777', 1);
    const m2 = generateMap('VOW-777', 1);
    expect(hashGrid(m1.grid)).toBe(hashGrid(m2.grid));
    expect(m1.pois).toEqual(m2.pois);
    expect(m1.decor.length).toBe(m2.decor.length);
  });

  it('grows with level and caps at 120', () => {
    expect(generateMap('X', 1).size).toBe(60);
    expect(generateMap('X', 2).size).toBe(68);
    expect(generateMap('X', 40).size).toBeLessThanOrEqual(120);
  });

  for (const level of [1, 2, 4, 5, 7, 8, 10, 11, 13, 20]) {
    it(`level ${level}: all POIs reachable from spawn`, () => {
      const m = generateMap('ECHO-42', level);
      const dist = distanceField(m.grid, m.size, m.spawn.x, m.spawn.y);
      for (const poi of m.pois) {
        if (poi.kind === 'door') continue; // doors sit in wall gaps
        const d = dist[idx(poi.x, poi.y, m.size)];
        expect(d, `${poi.kind} at ${poi.x},${poi.y}`).toBeGreaterThanOrEqual(0);
      }
    });
  }

  it('boss levels produce arena maps with a boss poi', () => {
    const m = generateMap('ECHO-42', 3);
    expect(m.pois.some((p) => p.kind === 'boss')).toBe(true);
    expect(m.size).toBe(44);
  });

  it('non-boss levels have 3 pylons and a waygate', () => {
    const m = generateMap('GALE-1', 2);
    expect(m.pois.filter((p) => p.kind === 'pylon').length).toBe(3);
    expect(m.pois.filter((p) => p.kind === 'waygate').length).toBe(1);
    expect(m.grid.some((v) => v === T.SHELTER)).toBe(true);
  });
});
