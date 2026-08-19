import { T, type GeneratedMap } from '../../types';
import { Rng } from '../../core/rng';
import { biomeForLevel, isBossLevel } from '../../data/biomes';
import { cellular, blob, idx } from './cellular';
import { carveChasms } from './chasms';
import { connect } from './connect';
import { stampRooms, type Room } from './rooms';
import { placePois } from './pois';
import { decorate } from './decorate';

/** Map size grows +8 tiles per level, capped at 120. Boss arenas are compact. */
export function mapSizeFor(level: number): number {
  if (isBossLevel(level)) return 44;
  return Math.min(60 + 8 * (level - 1), 120);
}

/** Deterministic level generation: same (seed, level) → same map. */
export function generateMap(seed: string, level: number): GeneratedMap {
  const rng = new Rng(`${seed}-L${level}`);
  const { biome, nullTouched } = biomeForLevel(level);
  const bossLevel = isBossLevel(level);
  const size = mapSizeFor(level);

  let grid: Uint8Array;
  let rooms: Room[] = [];

  if (bossLevel) {
    grid = arena(size, rng);
  } else {
    grid = cellular(size, rng);
    if (biome.rooms) rooms = stampRooms(grid, size, rng);
    if (biome.chasms) carveChasms(grid, size, rng);
    connect(grid, size);
    // second pass: chasm carving can re-split regions
    connect(grid, size);
    if (biome.slowPatches) {
      for (let i = 0; i < Math.floor(size / 18); i++) {
        blob(grid, size, rng.int(6, size - 6), rng.int(6, size - 6), rng.int(3, 6), T.SLOW, rng);
      }
    }
    if (biome.nullstorm || nullTouched) {
      for (let i = 0; i < Math.floor(size / 24) + 1; i++) {
        blob(grid, size, rng.int(6, size - 6), rng.int(6, size - 6), rng.int(2, 4), T.NULLPOOL, rng);
      }
    }
  }

  const { pois, spawn } = placePois(grid, size, rng, {
    bossLevel,
    rooms,
    shrines: rng.int(1, 2),
    loreStones: rng.int(1, 2),
    chests: rng.int(1, 3),
  });

  const decor = bossLevel ? [] : decorate(grid, size, rng, biome);

  return { size, grid, pois, decor, spawn, biome: biome.id, nullTouched };
}

/** Boss arena: open ellipse ringed by wall (behemoth arena rim becomes chasm at runtime). */
function arena(size: number, rng: Rng): Uint8Array {
  const grid = new Uint8Array(size * size).fill(T.WALL);
  const cx = size / 2, cy = size / 2;
  const rx = size * 0.38, ry = size * 0.34;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d < 1) grid[idx(x, y, size)] = T.FLOOR;
    }
  }
  // a few rock pillars for cover
  for (let i = 0; i < 5; i++) {
    const px = cx + rng.range(-rx * 0.6, rx * 0.6);
    const py = cy + rng.range(-ry * 0.6, ry * 0.6);
    blob(grid, size, Math.round(px), Math.round(py), rng.int(1, 2), T.WALL, rng);
  }
  return grid;
}
