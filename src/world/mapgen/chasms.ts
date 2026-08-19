import { T } from '../../types';
import type { Rng } from '../../core/rng';
import { idx } from './cellular';

/** Carve 2–4 drunken-walk canyons across the map, then bridge them. */
export function carveChasms(grid: Uint8Array, size: number, rng: Rng): void {
  const count = rng.int(2, 4);
  for (let c = 0; c < count; c++) {
    const vertical = rng.chance(0.5);
    const walk: { x: number; y: number }[] = [];
    let x = vertical ? rng.int(size * 0.2, size * 0.8) : 2;
    let y = vertical ? 2 : rng.int(size * 0.2, size * 0.8);
    while (x > 1 && x < size - 2 && y > 1 && y < size - 2) {
      walk.push({ x, y });
      const width = rng.int(2, 3);
      for (let dy = -width; dy <= width; dy++) {
        for (let dx = -width; dx <= width; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && Math.hypot(dx, dy) <= width) {
            grid[idx(nx, ny, size)] = T.CHASM;
          }
        }
      }
      if (vertical) { y++; x += rng.int(-1, 1); }
      else { x++; y += rng.int(-1, 1); }
    }
    // 2–3 bridges along the walk
    const bridges = rng.int(2, 3);
    for (let b = 0; b < bridges; b++) {
      const at = walk[rng.int(Math.floor(walk.length * 0.15), Math.floor(walk.length * 0.85))];
      if (!at) continue;
      carveBridge(grid, size, at.x, at.y, vertical);
    }
  }
}

/** Carve a straight bridge perpendicular to the chasm direction through (x,y). */
function carveBridge(grid: Uint8Array, size: number, x: number, y: number, chasmVertical: boolean): void {
  const tile = chasmVertical ? T.BRIDGE_H : T.BRIDGE_V;
  const [dx, dy] = chasmVertical ? [1, 0] : [0, 1];
  // extend both directions until non-chasm (or give up at 14)
  for (const dir of [1, -1]) {
    let cx = x, cy = y, steps = 0;
    while (steps < 14) {
      const v = grid[idx(cx, cy, size)];
      if (v !== T.CHASM && v !== tile && steps > 0) break;
      grid[idx(cx, cy, size)] = tile;
      cx += dx * dir; cy += dy * dir; steps++;
      if (cx <= 0 || cy <= 0 || cx >= size - 1 || cy >= size - 1) break;
    }
  }
  grid[idx(x, y, size)] = tile;
}
