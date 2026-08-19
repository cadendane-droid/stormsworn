import { T } from '../../types';
import { idx } from './cellular';

const WALKABLE = new Set<number>([T.FLOOR, T.BRIDGE_H, T.BRIDGE_V, T.SHELTER, T.SLOW, T.NULLPOOL]);

export function isWalkable(v: number): boolean { return WALKABLE.has(v); }

/** Flood-fill labeled regions of walkable tiles. */
export function regions(grid: Uint8Array, size: number): { labels: Int32Array; sizes: Map<number, number> } {
  const labels = new Int32Array(size * size).fill(-1);
  const sizes = new Map<number, number>();
  let next = 0;
  const stack: number[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (!isWalkable(grid[i]) || labels[i] !== -1) continue;
    const label = next++;
    let count = 0;
    stack.push(i);
    labels[i] = label;
    while (stack.length) {
      const cur = stack.pop()!;
      count++;
      const cx = cur % size, cy = Math.floor(cur / size);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const ni = idx(nx, ny, size);
        if (isWalkable(grid[ni]) && labels[ni] === -1) { labels[ni] = label; stack.push(ni); }
      }
    }
    sizes.set(label, count);
  }
  return { labels, sizes };
}

/** Connect all regions ≥ minKeep to the largest via L-corridors; erase smaller ones. */
export function connect(grid: Uint8Array, size: number, minKeep = 20): void {
  const { labels, sizes } = regions(grid, size);
  if (sizes.size <= 1) return;
  let largest = -1, largestSize = 0;
  for (const [l, s] of sizes) if (s > largestSize) { largest = l; largestSize = s; }

  // representative tile per region
  const rep = new Map<number, { x: number; y: number }>();
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i];
    if (l !== -1 && !rep.has(l)) rep.set(l, { x: i % size, y: Math.floor(i / size) });
  }

  for (const [l, s] of sizes) {
    if (l === largest) continue;
    if (s < minKeep) {
      for (let i = 0; i < labels.length; i++) if (labels[i] === l && grid[i] === T.FLOOR) grid[i] = T.WALL;
      continue;
    }
    const a = rep.get(l)!, b = rep.get(largest)!;
    carveL(grid, size, a.x, a.y, b.x, b.y);
  }
}

function carveL(grid: Uint8Array, size: number, x0: number, y0: number, x1: number, y1: number): void {
  const carve = (x: number, y: number) => {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1) {
          const i = idx(nx, ny, size);
          if (grid[i] === T.WALL) grid[i] = T.FLOOR;
          else if (grid[i] === T.CHASM) grid[i] = Math.abs(x1 - x0) > Math.abs(y1 - y0) ? T.BRIDGE_H : T.BRIDGE_V;
        }
      }
    }
  };
  let x = x0, y = y0;
  while (x !== x1) { carve(x, y); x += Math.sign(x1 - x); }
  while (y !== y1) { carve(x, y); y += Math.sign(y1 - y); }
  carve(x1, y1);
}

/** BFS distance field from a start tile (-1 = unreachable). */
export function distanceField(grid: Uint8Array, size: number, sx: number, sy: number): Int32Array {
  const dist = new Int32Array(size * size).fill(-1);
  const queue: number[] = [idx(sx, sy, size)];
  dist[queue[0]] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % size, cy = Math.floor(cur / size);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const ni = idx(nx, ny, size);
      if (dist[ni] === -1 && isWalkable(grid[ni])) { dist[ni] = dist[cur] + 1; queue.push(ni); }
    }
  }
  return dist;
}
