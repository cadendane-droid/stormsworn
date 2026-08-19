import { T } from '../../types';
import type { Rng } from '../../core/rng';

export const idx = (x: number, y: number, size: number): number => y * size + x;

/** Cellular-automata base terrain: organic open regions in rock. */
export function cellular(size: number, rng: Rng, fill = 0.45, iterations = 5): Uint8Array {
  let grid = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
      grid[idx(x, y, size)] = edge || rng.chance(fill) ? T.WALL : T.FLOOR;
    }
  }
  for (let it = 0; it < iterations; it++) {
    const next = new Uint8Array(grid);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        let walls = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (grid[idx(x + dx, y + dy, size)] === T.WALL) walls++;
          }
        }
        next[idx(x, y, size)] = walls >= 5 ? T.WALL : walls <= 3 ? T.FLOOR : grid[idx(x, y, size)];
      }
    }
    grid = next;
  }
  return grid;
}

/** Paint an organic blob of `tile` over floor tiles around (cx, cy). */
export function blob(grid: Uint8Array, size: number, cx: number, cy: number, radius: number, tile: number, rng: Rng): void {
  for (let y = Math.max(1, cy - radius); y < Math.min(size - 1, cy + radius); y++) {
    for (let x = Math.max(1, cx - radius); x < Math.min(size - 1, cx + radius); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < radius * rng.range(0.6, 1) && grid[idx(x, y, size)] === T.FLOOR) {
        grid[idx(x, y, size)] = tile;
      }
    }
  }
}
