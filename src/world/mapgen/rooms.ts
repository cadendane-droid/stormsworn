import { T } from '../../types';
import type { Rng } from '../../core/rng';
import { idx } from './cellular';

export interface Room { x: number; y: number; w: number; h: number; locked: boolean; doorX?: number; doorY?: number }

/** Stamp rectangular ruin-rooms into the cave (Sunken Ruins biome). */
export function stampRooms(grid: Uint8Array, size: number, rng: Rng): Room[] {
  const rooms: Room[] = [];
  const count = rng.int(5, 8);
  let lockedPlaced = 0;
  for (let attempt = 0; attempt < count * 6 && rooms.length < count; attempt++) {
    const w = rng.int(7, 12), h = rng.int(6, 10);
    const x = rng.int(3, size - w - 3), y = rng.int(3, size - h - 3);
    if (rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    const locked = lockedPlaced < 2 && rng.chance(0.4);
    if (locked) lockedPlaced++;
    const room: Room = { x, y, w, h, locked };
    rooms.push(room);
    // walls border, floor interior
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        const border = rx === x || ry === y || rx === x + w - 1 || ry === y + h - 1;
        grid[idx(rx, ry, size)] = border ? T.WALL : T.FLOOR;
      }
    }
    // door gap on a random side (center-ish)
    const side = rng.int(0, 3); // 0=N 1=S 2=W 3=E
    const dx = side <= 1 ? x + Math.floor(w / 2) : side === 2 ? x : x + w - 1;
    const doorY = side === 0 ? y : side === 1 ? y + h - 1 : y + Math.floor(h / 2);
    grid[idx(dx, doorY, size)] = T.FLOOR;
    // carve a stub corridor outward so connect() can find it
    const [ox, oy] = side === 0 ? [0, -1] : side === 1 ? [0, 1] : side === 2 ? [-1, 0] : [1, 0];
    for (let s = 1; s <= 3; s++) {
      const cx = dx + ox * s, cy = doorY + oy * s;
      if (cx > 0 && cy > 0 && cx < size - 1 && cy < size - 1 && grid[idx(cx, cy, size)] === T.WALL) {
        grid[idx(cx, cy, size)] = T.FLOOR;
      }
    }
    room.doorX = dx;
    room.doorY = doorY;
  }
  return rooms;
}
