import { T, type Poi } from '../../types';
import type { Rng } from '../../core/rng';
import { idx } from './cellular';
import { distanceField, isWalkable } from './connect';
import type { Room } from './rooms';

interface PoiOptions {
  bossLevel: boolean;
  rooms: Room[];
  shrines: number;
  loreStones: number;
  chests: number;
}

/** Place spawn, waygate, pylons, shrines, lore, chests, shelters; guarantees reachability. */
export function placePois(grid: Uint8Array, size: number, rng: Rng, opts: PoiOptions): { pois: Poi[]; spawn: { x: number; y: number } } {
  const pois: Poi[] = [];
  const floors: { x: number; y: number }[] = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[idx(x, y, size)] === T.FLOOR) floors.push({ x, y });
    }
  }

  // spawn near an edge
  const edgeFloors = floors.filter((f) => f.x < size * 0.22 || f.y < size * 0.22 || f.x > size * 0.78 || f.y > size * 0.78);
  const spawn = rng.pick(edgeFloors.length ? edgeFloors : floors);
  pois.push({ kind: 'spawn', x: spawn.x, y: spawn.y });

  const dist = distanceField(grid, size, spawn.x, spawn.y);
  const reachable = floors.filter((f) => dist[idx(f.x, f.y, size)] > 0);
  const far = reachable.filter((f) => dist[idx(f.x, f.y, size)] > size * 0.7);

  // waygate — far from spawn
  const gateAt = rng.pick(far.length ? far : reachable);
  pois.push({ kind: opts.bossLevel ? 'boss' : 'waygate', x: gateAt.x, y: gateAt.y });
  if (opts.bossLevel) pois.push({ kind: 'waygate', x: gateAt.x, y: gateAt.y });

  const taken: { x: number; y: number }[] = [spawn, gateAt];
  const minDistTo = (p: { x: number; y: number }) => Math.min(...taken.map((t) => Math.hypot(t.x - p.x, t.y - p.y)));

  /** best-candidate sampling: pick the reachable floor farthest from everything placed */
  const bestCandidate = (tries: number): { x: number; y: number } | null => {
    let best: { x: number; y: number } | null = null;
    let bestScore = -1;
    for (let i = 0; i < tries; i++) {
      const c = rng.pick(reachable);
      const s = minDistTo(c);
      if (s > bestScore) { bestScore = s; best = c; }
    }
    return best;
  };

  // 3 storm pylons, mutually distant (skip on boss levels)
  if (!opts.bossLevel) {
    for (let p = 0; p < 3; p++) {
      const at = bestCandidate(24);
      if (at) { pois.push({ kind: 'pylon', x: at.x, y: at.y }); taken.push(at); }
    }
  }

  const scatter = (kind: Poi['kind'], count: number, tries = 14) => {
    for (let i = 0; i < count; i++) {
      const at = bestCandidate(tries);
      if (at) { pois.push({ kind, x: at.x, y: at.y }); taken.push(at); }
    }
  };
  if (!opts.bossLevel) {
    scatter('shrine', opts.shrines);
    scatter('lore', opts.loreStones);
    scatter('chest', opts.chests);
  }

  // locked rooms: door + key + guaranteed chest inside
  for (const room of opts.rooms) {
    if (!room.locked || room.doorX === undefined || room.doorY === undefined) continue;
    pois.push({ kind: 'door', x: room.doorX, y: room.doorY });
    const cx = room.x + Math.floor(room.w / 2), cy = room.y + Math.floor(room.h / 2);
    pois.push({ kind: 'chest', x: cx, y: cy });
    const keyAt = bestCandidate(16);
    if (keyAt) { pois.push({ kind: 'key', x: keyAt.x, y: keyAt.y }); taken.push(keyAt); }
  }

  // storm shelters — one per ~40x40 area, stamped as 3x3 SHELTER with edge row
  const shelterCount = Math.max(2, Math.round((size / 40) ** 2) + 1);
  for (let s = 0; s < shelterCount; s++) {
    const at = bestCandidate(16);
    if (!at) continue;
    taken.push(at);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = at.x + dx, ny = at.y + dy;
        if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && isWalkable(grid[idx(nx, ny, size)])) {
          grid[idx(nx, ny, size)] = T.SHELTER;
        }
      }
    }
  }

  return { pois, spawn };
}
