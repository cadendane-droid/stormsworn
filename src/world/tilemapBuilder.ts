import Phaser from 'phaser';
import { T, type GeneratedMap } from '../types';
import { TILE, TILE_SIZE } from '../gfx/textureFactory';
import { idx } from './mapgen/cellular';
import { isWalkable } from './mapgen/connect';
import { xmur3 } from '../core/rng';

/** Build the Phaser tilemap from a generated grid, with bitmask wall autotiling. */
export function buildTilemap(scene: Phaser.Scene, map: GeneratedMap): Phaser.Tilemaps.TilemapLayer {
  const { size, grid, biome } = map;
  const tilemap = scene.make.tilemap({ tileWidth: TILE_SIZE, tileHeight: TILE_SIZE, width: size, height: size });
  const tiles = tilemap.addTilesetImage(`tiles-${biome}`, `tiles-${biome}`, TILE_SIZE, TILE_SIZE, 0, 0)!;
  const layer = tilemap.createBlankLayer('main', tiles, 0, 0)!;

  const h = xmur3(`variants-${biome}`)();
  const varAt = (x: number, y: number, n: number): number => (((x * 73856093) ^ (y * 19349663) ^ h) >>> 0) % n;

  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= size || y >= size) return T.WALL;
    return grid[idx(x, y, size)];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = at(x, y);
      let index: number;
      switch (v) {
        case T.WALL: {
          // 4-bit mask of walkable cardinal neighbors: N=1 E=2 S=4 W=8
          let mask = 0;
          if (isWalkable(at(x, y - 1)) || at(x, y - 1) === T.CHASM) mask |= 1;
          if (isWalkable(at(x + 1, y))) mask |= 2;
          if (isWalkable(at(x, y + 1))) mask |= 4;
          if (isWalkable(at(x - 1, y))) mask |= 8;
          index = TILE.WALL + mask;
          break;
        }
        case T.FLOOR: {
          const r = varAt(x, y, 100);
          if (biome === 'crysglade' && r < 5) index = TILE.FLOOR_SPARKLE;
          else if (r < 8) index = TILE.FLOOR_DEEP + (r % 4);
          else index = TILE.FLOOR + (r % 4);
          break;
        }
        case T.CHASM:
          index = isWalkable(at(x, y - 1)) || at(x, y - 1) === T.BRIDGE_H || at(x, y - 1) === T.BRIDGE_V
            ? TILE.CHASM_LIP : TILE.CHASM;
          break;
        case T.BRIDGE_H: index = TILE.BRIDGE_H; break;
        case T.BRIDGE_V: index = TILE.BRIDGE_V; break;
        case T.SLOW: index = TILE.SLOW + varAt(x, y, 4); break;
        case T.SHELTER: index = at(x, y - 1) === T.SHELTER ? TILE.SHELTER : TILE.SHELTER_EDGE; break;
        case T.NULLPOOL: index = TILE.NULLPOOL; break;
        default: index = TILE.FLOOR;
      }
      layer.putTileAt(index, x, y);
    }
  }

  // Collisions: all wall variants + chasm tiles
  const colliding: number[] = [TILE.CHASM, TILE.CHASM_LIP];
  for (let m = 0; m < 16; m++) colliding.push(TILE.WALL + m);
  layer.setCollision(colliding);
  layer.setPipeline('Light2D');
  return layer;
}

export function tileToWorld(t: number): number { return t * TILE_SIZE + TILE_SIZE / 2; }
export function worldToTile(w: number): number { return Math.floor(w / TILE_SIZE); }
