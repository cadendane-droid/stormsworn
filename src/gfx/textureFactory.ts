import Phaser from 'phaser';
import { BIOMES } from '../data/biomes';
import type { BiomeDef } from '../types';
import { Rng } from '../core/rng';
import { css } from './palettes';

// ============================================================================
// All game art is generated here at boot as canvas textures: pixel-art drawn
// on a logical grid (PX-scaled), plus smooth-alpha particle textures for VFX.
// This keeps the repo 100% self-contained and license-clean.
// ============================================================================

const PX = 2; // logical pixel size — characters are drawn on a 16x16 logical grid → 32x32 texture

/** Pixel painter over a canvas context, working in logical pixels. */
class P {
  constructor(private ctx: CanvasRenderingContext2D, private ox = 0, private oy = 0, private s = PX) {}

  at(ox: number, oy: number): P { return new P(this.ctx, this.ox + ox, this.oy + oy, this.s); }

  r(x: number, y: number, w: number, h: number, c: string): void {
    this.ctx.fillStyle = c;
    this.ctx.fillRect((this.ox + x) * this.s, (this.oy + y) * this.s, w * this.s, h * this.s);
  }

  d(x: number, y: number, c: string): void { this.r(x, y, 1, 1, c); }

  /** Horizontal-symmetric dot pair around center cx. */
  mirror(cx: number, dx: number, y: number, c: string): void {
    this.d(cx - dx, y, c); this.d(cx + dx, y, c);
  }

  /** Scatter noise dots inside a rect. */
  noise(x: number, y: number, w: number, h: number, c: string, n: number, rng: Rng): void {
    for (let i = 0; i < n; i++) this.d(x + rng.int(0, w - 1), y + rng.int(0, h - 1), c);
  }

  outlineBottom(x: number, y: number, w: number, c: string): void { this.r(x, y, w, 1, c); }
}

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number): { tex: Phaser.Textures.CanvasTexture; ctx: CanvasRenderingContext2D } {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  return { tex, ctx };
}

// ---------------------------------------------------------------------------
// Particles & soft VFX (smooth alpha is intentional here)
// ---------------------------------------------------------------------------
function genParticles(scene: Phaser.Scene): void {
  const soft = (key: string, size: number, stops: [number, string][]) => {
    const { tex, ctx } = canvasTex(scene, key, size, size);
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [p, c] of stops) g.addColorStop(p, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  };
  soft('p-soft', 64, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']]);
  soft('p-mote', 16, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  soft('p-core', 32, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.9)'], [0.5, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]);

  { // spark — small diamond
    const { tex, ctx } = canvasTex(scene, 'p-spark', 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(8, 4); ctx.lineTo(4, 8); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    tex.refresh();
  }
  { // rain streak
    const { tex, ctx } = canvasTex(scene, 'p-streak', 4, 28);
    const g = ctx.createLinearGradient(0, 0, 0, 28);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = g; ctx.fillRect(1, 0, 2, 28);
    tex.refresh();
  }
  { // ring
    const { tex, ctx } = canvasTex(scene, 'p-ring', 64, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(32, 32, 28, 0, Math.PI * 2); ctx.stroke();
    tex.refresh();
  }
  { // slash arc (quarter arc swoosh)
    const { tex, ctx } = canvasTex(scene, 'p-slash', 96, 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 4; i++) {
      ctx.lineWidth = 10 - i * 2;
      ctx.globalAlpha = 1 - i * 0.2;
      ctx.beginPath(); ctx.arc(8, 88, 74 - i * 5, -Math.PI / 2.1, -Math.PI / 30); ctx.stroke();
    }
    tex.refresh();
  }
  { // crescent projectile
    const { tex, ctx } = canvasTex(scene, 'p-crescent', 28, 28);
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.beginPath(); ctx.arc(14, 14, 12, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(8, 14, 11, -Math.PI / 2, Math.PI / 2); ctx.fill();
    tex.refresh();
  }
  { // bolt projectile
    const { tex, ctx } = canvasTex(scene, 'p-bolt', 20, 8);
    const g = ctx.createLinearGradient(0, 0, 20, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(10, 4, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
    tex.refresh();
  }
  { // shard projectile — pixel crystal
    const { tex, ctx } = canvasTex(scene, 'p-shardproj', 16, 16);
    const p = new P(ctx, 0, 0, 2);
    p.d(3, 1, '#ffffff'); p.r(2, 2, 3, 3, '#e8e8ff'); p.r(3, 5, 1, 2, '#c8c8ee');
    tex.refresh();
  }
  { // cloud shadow blob
    const { tex, ctx } = canvasTex(scene, 'p-cloud', 256, 256);
    const rng = new Rng('clouds');
    for (let i = 0; i < 10; i++) {
      const x = rng.range(48, 208), y = rng.range(48, 208), r = rng.range(30, 78);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    tex.refresh();
  }
}

// ---------------------------------------------------------------------------
// UI chrome
// ---------------------------------------------------------------------------
function genUI(scene: Phaser.Scene): void {
  { // 9-slice stone panel, 48x48, 12px corners
    const { tex, ctx } = canvasTex(scene, 'ui-panel', 48, 48);
    const p = new P(ctx, 0, 0, 2); // 24x24 logical
    p.r(0, 0, 24, 24, '#151327');
    p.r(0, 0, 24, 1, '#3d3a66'); p.r(0, 23, 24, 1, '#0c0a18');
    p.r(0, 0, 1, 24, '#3d3a66'); p.r(23, 0, 1, 24, '#0c0a18');
    p.r(1, 1, 22, 1, '#232045');
    // teal inlay corners
    for (const [cx, cy] of [[2, 2], [21, 2], [2, 21], [21, 21]] as const) {
      p.d(cx, cy, '#5fd8c8'); p.d(cx + (cx < 12 ? 1 : -1), cy, '#2d6a62'); p.d(cx, cy + (cy < 12 ? 1 : -1), '#2d6a62');
    }
    tex.refresh();
  }
  const slot = (key: string, size: number, edge: string) => {
    const { tex, ctx } = canvasTex(scene, key, size, size);
    const L = size / 2;
    const p = new P(ctx, 0, 0, 2);
    p.r(0, 0, L, L, '#100e1f');
    p.r(0, 0, L, 1, edge); p.r(0, L - 1, L, 1, '#080614');
    p.r(0, 0, 1, L, edge); p.r(L - 1, 0, 1, L, '#080614');
    p.r(1, 1, L - 2, 1, '#1c1936');
    tex.refresh();
  };
  slot('ui-slot', 40, '#3d3a66');
  slot('ui-slot-hot', 44, '#5fd8c8');

  // Order emblems 16x16 (logical 8x8)
  const emblem = (key: string, draw: (p: P) => void) => {
    const { tex, ctx } = canvasTex(scene, key, 16, 16);
    draw(new P(ctx, 0, 0, 2));
    tex.refresh();
  };
  emblem('emblem-galewarden', (p) => { // three gale strokes
    p.r(1, 2, 5, 1, '#5fd8c8'); p.r(2, 4, 5, 1, '#5fd8c8'); p.r(1, 6, 4, 1, '#5fd8c8');
    p.d(6, 2, '#aefcf0'); p.d(7, 4, '#aefcf0');
  });
  emblem('emblem-emberbinder', (p) => { // flame
    p.d(4, 1, '#f28b4e'); p.r(3, 2, 3, 2, '#f28b4e'); p.r(2, 4, 5, 2, '#e25b2e'); p.r(3, 6, 3, 1, '#8a2c14');
  });
  emblem('emblem-verdant', (p) => { // leaf diamond
    p.d(4, 1, '#8fd457'); p.r(3, 2, 3, 1, '#8fd457'); p.r(2, 3, 5, 2, '#6aab3c'); p.r(3, 5, 3, 1, '#4c8228'); p.d(4, 6, '#4c8228');
  });
  emblem('emblem-duskweaver', (p) => { // crescent
    p.r(3, 1, 3, 1, '#b07ee8'); p.r(2, 2, 2, 4, '#b07ee8'); p.r(3, 6, 3, 1, '#b07ee8'); p.d(6, 3, '#5a3a80');
  });
}

// ---------------------------------------------------------------------------
// Biome tilesets — fixed index layout, 8 cols x 6 rows of 32px tiles
// ---------------------------------------------------------------------------
export const TILE = {
  FLOOR: 0,       // 0..3 variants
  FLOOR_DEEP: 4,  // 4..7 cracked variants
  CHASM: 8,
  CHASM_LIP: 9,   // chasm with floor above (lip highlight)
  BRIDGE_H: 10,
  BRIDGE_V: 11,
  SLOW: 12,       // 12..15 snapvine field variants
  WALL: 16,       // 16..31 by 4-bit mask (N=1,E=2,S=4,W=8 of FLOOR neighbors)
  SHELTER: 32,
  NULLPOOL: 33,
  SHELTER_EDGE: 34,
  FLOOR_SPARKLE: 35,
} as const;

export const TILESET_COLS = 8;
export const TILE_SIZE = 32;

function genTileset(scene: Phaser.Scene, biome: BiomeDef): void {
  const cols = TILESET_COLS, rows = 6, ts = TILE_SIZE;
  const { tex, ctx } = canvasTex(scene, `tiles-${biome.id}`, cols * ts, rows * ts);
  const pal = biome.palette;
  const rng = new Rng(`tiles-${biome.id}`);
  const L = ts / PX; // 16 logical px per tile

  const tileAt = (idx: number): P => new P(ctx, (idx % cols) * L, Math.floor(idx / cols) * L);

  // --- floors ---
  for (let v = 0; v < 4; v++) {
    const p = tileAt(TILE.FLOOR + v);
    p.r(0, 0, L, L, pal.floorBase);
    p.noise(0, 0, L, L, pal.floorAlt, 14, rng);
    p.noise(0, 0, L, L, pal.floorDeep, 8, rng);
    if (v === 3) p.noise(0, 0, L, L, pal.wallLit, 3, rng); // pebbly variant
  }
  for (let v = 0; v < 4; v++) { // cracked
    const p = tileAt(TILE.FLOOR_DEEP + v);
    p.r(0, 0, L, L, pal.floorBase);
    p.noise(0, 0, L, L, pal.floorDeep, 18, rng);
    let cx = rng.int(2, L - 3), cy = 0;
    while (cy < L) { p.d(cx, cy, pal.wallDark); cy++; cx += rng.int(-1, 1); cx = Math.max(0, Math.min(L - 1, cx)); }
  }
  { // chasm + lip
    const p = tileAt(TILE.CHASM);
    p.r(0, 0, L, L, pal.chasm);
    p.noise(0, 0, L, L, '#000000', 10, rng);
    const q = tileAt(TILE.CHASM_LIP);
    q.r(0, 0, L, L, pal.chasm);
    q.r(0, 0, L, 2, pal.chasmEdge);
    q.r(0, 2, L, 1, '#000000');
    q.noise(0, 3, L, L - 3, '#000000', 8, rng);
  }
  { // bridges
    const h = tileAt(TILE.BRIDGE_H);
    h.r(0, 0, L, L, pal.chasm);
    h.r(0, 4, L, 8, pal.floorDeep);
    h.r(0, 4, L, 1, pal.wallLit); h.r(0, 11, L, 1, pal.wallDark);
    for (let x = 2; x < L; x += 4) h.r(x, 5, 1, 6, pal.wallDark);
    const v = tileAt(TILE.BRIDGE_V);
    v.r(0, 0, L, L, pal.chasm);
    v.r(4, 0, 8, L, pal.floorDeep);
    v.r(4, 0, 1, L, pal.wallLit); v.r(11, 0, 1, L, pal.wallDark);
    for (let y = 2; y < L; y += 4) v.r(5, y, 6, 1, pal.wallDark);
  }
  for (let v = 0; v < 4; v++) { // slow (vine fields)
    const p = tileAt(TILE.SLOW + v);
    p.r(0, 0, L, L, pal.floorDeep);
    p.noise(0, 0, L, L, '#3c5c34', 16, rng);
    p.noise(0, 0, L, L, '#568a44', 8, rng);
    for (let i = 0; i < 3; i++) { const x = rng.int(1, L - 2), y = rng.int(1, L - 2); p.d(x, y, '#7ab858'); p.d(x, y - 1, '#568a44'); }
  }
  // --- walls by 4-bit floor-neighbor mask (N=1,E=2,S=4,W=8) ---
  // walls read as solid dark rock: much darker than floor, lit rims on exposed edges
  for (let mask = 0; mask < 16; mask++) {
    const p = tileAt(TILE.WALL + mask);
    p.r(0, 0, L, L, pal.wallDark);
    p.noise(0, 0, L, L, pal.wallBase, 16, rng);
    p.noise(0, 0, L, L, '#000000', 8, rng);
    if (mask & 4) { // floor south → visible front face
      p.r(0, L - 6, L, 6, pal.wallBase);
      p.noise(0, L - 6, L, 6, pal.wallDark, 8, rng);
      p.r(0, L - 7, L, 1, pal.wallLit);
      p.r(0, L - 1, L, 1, '#000000');
    }
    if (mask & 1) { p.r(0, 0, L, 1, pal.wallLit); p.r(0, 1, L, 1, pal.wallBase); } // top rim
    if (mask & 2) { p.r(L - 1, 0, 1, L, pal.wallLit); }   // east rim
    if (mask & 8) { p.r(0, 0, 1, L, pal.wallLit); }       // west rim
  }
  { // shelter slab + edge
    const p = tileAt(TILE.SHELTER);
    p.r(0, 0, L, L, pal.floorDeep);
    p.r(1, 1, L - 2, L - 2, pal.wallBase);
    p.r(1, 1, L - 2, 1, pal.wallLit);
    p.noise(2, 2, L - 4, L - 4, pal.wallDark, 6, rng);
    p.mirror(L / 2, 3, L / 2, css(pal.glow));
    const e = tileAt(TILE.SHELTER_EDGE);
    e.r(0, 0, L, L, pal.floorBase);
    e.noise(0, 0, L, L, pal.floorAlt, 12, rng);
    e.r(0, 0, L, 2, pal.wallBase); e.r(0, 2, L, 1, pal.wallLit);
  }
  { // null pool
    const p = tileAt(TILE.NULLPOOL);
    p.r(0, 0, L, L, '#0a0510');
    p.noise(0, 0, L, L, '#1c0f26', 10, rng);
    p.d(rng.int(3, 12), rng.int(3, 12), '#e25555');
  }
  { // sparkle floor (crys)
    const p = tileAt(TILE.FLOOR_SPARKLE);
    p.r(0, 0, L, L, pal.floorBase);
    p.noise(0, 0, L, L, pal.floorAlt, 12, rng);
    for (let i = 0; i < 3; i++) p.d(rng.int(1, L - 2), rng.int(1, L - 2), css(pal.glow));
  }
  tex.refresh();
}

// ---------------------------------------------------------------------------
// Character sprite sheets — 10 cols x 3 rows of 32x32 (down / up / side)
// cols: idle0 idle1 walk0..3 atk0..2 dash
// ---------------------------------------------------------------------------
export const CHAR_FRAMES = { IDLE0: 0, IDLE1: 1, WALK0: 2, ATK0: 6, DASH: 9 } as const;

interface CharLook { cloak: string; cloakDark: string; trim: string; skin: string; weapon: 'spear' | 'blades' | 'scythe' | 'focus' | 'none'; hood?: boolean; }

function drawHumanoid(p: P, dir: 0 | 1 | 2, frame: number, look: CharLook): void {
  // 16x16 logical cell; feet at y=14; dir 0=down 1=up 2=right
  const bobTable = [0, 1, 0, 1, 0, 1, 0, 0, 0, 0];
  const bob = bobTable[frame] ?? 0;
  const y0 = 2 + bob;
  const atk = frame >= 6 && frame <= 8 ? frame - 6 : -1;
  const dash = frame === 9;

  // weapon behind for down-facing windup
  const drawWeapon = (front: boolean) => {
    if (look.weapon === 'none') return;
    const wc = '#cfd6e4', wg = look.trim;
    if (dir === 2) {
      if (atk === 0) { p.r(2, y0 + 3, 4, 1, wc); }
      else if (atk === 1) { p.r(9, y0 + 2, 6, 1, wc); p.d(15, y0 + 2, wg); }
      else if (atk === 2) { p.r(9, y0 + 5, 5, 1, wc); }
      else if (front) { p.r(10, y0 + 4, 1, 7, wc); p.d(10, y0 + 3, wg); }
    } else {
      const side = dir === 0 ? 12 : 3;
      if (atk === 0) { p.r(side, y0 + 1, 1, 4, wc); }
      else if (atk === 1) { p.r(side - 2, y0 + 5, 5, 1, wc); p.d(side + 2, y0 + 5, wg); }
      else if (atk === 2) { p.r(side, y0 + 6, 1, 3, wc); }
      else if (front) { p.r(side, y0 + 3, 1, 7, wc); p.d(side, y0 + 2, wg); }
    }
  };
  if (dir === 1) drawWeapon(true); // weapon behind when facing up? draw first so body overlaps

  // cloak body (trapezoid)
  const bodyTop = y0 + 4;
  p.r(5, bodyTop, 6, 5, look.cloak);
  p.r(4, bodyTop + 3, 8, 5, look.cloak);
  p.r(4, bodyTop + 6, 8, 2, look.cloakDark);
  if (dash) { p.r(3, bodyTop + 2, 10, 5, look.cloak); } // billowed
  // trim
  p.r(4, bodyTop + 8, 8, 1, look.trim);
  // head/hood
  p.r(5, y0, 6, 4, look.hood === false ? look.skin : look.cloak);
  p.r(5, y0, 6, 1, look.cloakDark);
  if (dir === 0) { // face
    p.r(6, y0 + 2, 4, 2, look.skin);
    p.mirror(8, 1, y0 + 3, look.trim); // glowing eyes
  } else if (dir === 2) {
    p.r(8, y0 + 2, 3, 2, look.skin);
    p.d(10, y0 + 3, look.trim);
  }
  // feet
  const stepA = frame >= 2 && frame <= 5 ? frame % 2 : 0;
  if (!dash) {
    p.d(6, 14, stepA ? look.cloakDark : '#20202c');
    p.d(9, 14, stepA ? '#20202c' : look.cloakDark);
  }
  if (dir !== 1) drawWeapon(true);
  // scythe/blades variants adjust
  if (look.weapon === 'blades' && atk === -1 && !dash) {
    const bx = dir === 2 ? 12 : dir === 0 ? 12 : 3;
    p.r(bx, y0 + 6, 1, 3, '#cfd6e4');
  }
}

function genPlayerSheet(scene: Phaser.Scene, key: string, look: CharLook): void {
  const cols = 10, rows = 3, fs = 32;
  const { tex, ctx } = canvasTex(scene, key, cols * fs, rows * fs);
  for (let dir = 0; dir < rows; dir++) {
    for (let f = 0; f < cols; f++) {
      const p = new P(ctx, f * 16, dir * 16);
      drawHumanoid(p, dir as 0 | 1 | 2, f, look);
    }
  }
  tex.refresh();
  for (let dir = 0; dir < rows; dir++) for (let f = 0; f < cols; f++) tex.add(dir * cols + f, 0, f * fs, dir * fs, fs, fs);
}

const ORDER_LOOKS: Record<string, CharLook> = {
  galewarden: { cloak: '#2d5a66', cloakDark: '#1b3a44', trim: '#5fd8c8', skin: '#d8b89a', weapon: 'spear' },
  emberbinder: { cloak: '#66352a', cloakDark: '#40201a', trim: '#f28b4e', skin: '#c8a184', weapon: 'blades' },
  verdant: { cloak: '#3a5c30', cloakDark: '#243c1e', trim: '#8fd457', skin: '#e0c0a0', weapon: 'scythe' },
  duskweaver: { cloak: '#41305e', cloakDark: '#291d3c', trim: '#b07ee8', skin: '#c0a8c8', weapon: 'focus' },
};

// ---------------------------------------------------------------------------
// Enemies — 4 frames each (idle0 idle1 move0 move1), 32x32 (16 logical)
// ---------------------------------------------------------------------------
type EnemyPainter = (p: P, f: number, rng: Rng) => void;

const bob = (f: number) => (f % 2);

const ENEMY_PAINTERS: Record<string, EnemyPainter> = {
  skitterling: (p, f) => {
    const b = bob(f);
    p.r(5, 7 + b, 6, 4, '#7a5c3a'); p.r(6, 6 + b, 4, 1, '#9a7a4c');
    p.r(6, 8 + b, 4, 2, '#5c4228');
    p.mirror(8, 1, 8 + b, '#e8e0c8');
    const legs = f >= 2 ? f % 2 : 0;
    p.d(4, 11 + legs, '#3c2c18'); p.d(11, 12 - legs, '#3c2c18');
    p.d(5, 12 - legs, '#3c2c18'); p.d(10, 11 + legs, '#3c2c18');
  },
  shardlobber: (p, f) => {
    const b = bob(f);
    p.r(4, 8 + b, 8, 4, '#6a6248'); p.r(5, 7 + b, 6, 1, '#8a8060');
    p.r(6, 4 + b, 4, 4, '#5fd8c8'); p.d(7, 3 + b, '#aefcf0'); p.d(8, 5 + b, '#2d8a7e');
    p.d(3, 10 + b, '#4a4432'); p.d(12, 10 + b, '#4a4432');
    p.mirror(8, 2, 9 + b, '#1c1810');
  },
  hollowhusk: (p, f) => {
    const b = bob(f);
    p.r(5, 2 + b, 6, 4, '#4a4452'); // head
    p.mirror(8, 1, 4 + b, '#8a8494'); // unlit glass eyes
    p.r(4, 6 + b, 8, 7, '#3a3542');
    p.r(4, 12 + b, 8, 1, '#241f2c');
    p.d(6, 8 + b, '#16121c'); p.d(9, 10 + b, '#16121c'); p.d(7, 11 + b, '#16121c'); // dark veins
    p.d(5, 14, '#241f2c'); p.d(10, 14, '#241f2c');
  },
  glowwisp: (p, f) => {
    const b = bob(f);
    p.r(6, 5 + b, 4, 4, '#b07ee8'); p.r(7, 4 + b, 2, 1, '#d8b8f8'); p.d(7, 6 + b, '#f0e0ff');
    p.d(5, 7 + b, '#7a4eb0'); p.d(10, 6 + b, '#7a4eb0');
    p.d(6, 10 + b, '#563a80'); p.d(9, 11 - b, '#563a80'); // trailing motes
  },
  snapjaw: (p, f) => {
    const b = bob(f);
    const open = f >= 2 ? 1 : 0;
    p.r(4, 8 + b, 8, 4, '#3c5c34');
    p.r(4, 6 + b - open, 8, 2, '#568a44');
    p.r(4, 8 + b, 8, 1, '#7ab858');
    for (let x = 5; x < 11; x += 2) p.d(x, 7 + b - open, '#e8e8d8'); // teeth
    p.d(3, 11 + b, '#243c1e'); p.d(12, 11 + b, '#243c1e');
  },
  crystallurker: (p, f) => {
    const b = bob(f);
    p.r(6, 6 + b, 4, 4, '#2a2438');
    p.r(7, 4 + b, 2, 2, '#b07ee8'); p.d(7, 4 + b, '#e0c8ff');
    const legs = f >= 2 ? f % 2 : 0;
    p.r(3, 8 + b - legs, 3, 1, '#1c1828'); p.r(10, 8 + b + legs, 3, 1, '#1c1828');
    p.r(3, 11 + b + legs, 3, 1, '#1c1828'); p.r(10, 11 + b - legs, 3, 1, '#1c1828');
    p.mirror(8, 1, 7 + b, '#e25555');
  },
  ruinshade: (p, f) => {
    const b = bob(f);
    p.r(5, 3 + b, 6, 4, '#3a4152'); p.r(4, 6 + b, 8, 6, '#333a4c');
    p.r(4, 11 + b, 8, 1, '#232839');
    p.mirror(8, 1, 5 + b, '#f2c14e');
    p.d(4 + (f % 2), 13 + b, '#232839'); p.d(10 - (f % 2), 13 + b, '#232839'); // trailing wisps
  },
  boneward: (p, f) => {
    const b = bob(f);
    p.r(5, 2 + b, 6, 4, '#c8c4b8'); p.mirror(8, 1, 4 + b, '#f2c14e');
    p.r(4, 6 + b, 8, 6, '#6a7590'); p.r(4, 6 + b, 8, 1, '#8a95b0');
    p.r(7, 7 + b, 2, 4, '#c8c4b8');
    p.r(3, 6 + b, 1, 5, '#4a5163'); p.r(12, 6 + b, 1, 5, '#4a5163');
    p.d(5, 13, '#3a4152'); p.d(10, 13, '#3a4152');
  },
  cryptbat: (p, f) => {
    const flap = f % 2;
    p.r(6, 6, 4, 3, '#4a3c50');
    p.r(2, 5 + flap * 2, 4, 2, '#3a2e40'); p.r(10, 5 + flap * 2, 4, 2, '#3a2e40');
    p.mirror(8, 1, 7, '#f2c14e');
  },
  nullspawn: (p, f) => {
    const b = bob(f);
    p.r(5, 6 + b, 6, 6, '#0f0a16'); p.r(4, 8 + b, 8, 3, '#0f0a16');
    p.r(7, 8 + b, 2, 2, '#e25555'); p.d(7, 8 + b, '#ff9a9a');
    p.d(4, 6 + b, '#241a30'); p.d(11, 7 + b, '#241a30');
  },
  voidmaw: (p, f) => {
    const open = f >= 2 ? 2 : 1;
    p.r(4, 5, 8, 7, '#160e20');
    p.r(5, 7, 6, open + 1, '#e25555');
    p.r(5, 7, 6, 1, '#0a0510');
    for (let x = 5; x < 11; x += 2) p.d(x, 6, '#c8c4b8');
    p.d(3, 8, '#2c2038'); p.d(12, 8, '#2c2038');
  },
  hollowknight: (p, f) => {
    const b = bob(f);
    p.r(5, 2 + b, 6, 4, '#2c2533'); p.mirror(8, 1, 4 + b, '#e25555');
    p.r(4, 6 + b, 8, 7, '#241f2c'); p.r(4, 6 + b, 8, 1, '#5a4e66');
    p.r(12, 3 + b, 1, 8, '#8a8494'); p.d(12, 2 + b, '#e25555'); // corrupted blade
    p.d(5, 14, '#161020'); p.d(10, 14, '#161020');
  },
};

function genEnemies(scene: Phaser.Scene): void {
  const rng = new Rng('enemies');
  for (const [id, painter] of Object.entries(ENEMY_PAINTERS)) {
    const { tex, ctx } = canvasTex(scene, `enemy-${id}`, 4 * 32, 32);
    for (let f = 0; f < 4; f++) painter(new P(ctx, f * 16, 0), f, rng);
    tex.refresh();
    for (let f = 0; f < 4; f++) tex.add(f, 0, f * 32, 0, 32, 32);
  }
}

// ---------------------------------------------------------------------------
// Bosses — 64x64 (32 logical), 4 frames
// ---------------------------------------------------------------------------
const BOSS_PAINTERS: Record<string, EnemyPainter> = {
  behemoth: (p, f) => {
    const b = bob(f);
    p.r(6, 12 + b, 20, 10, '#6a5438'); // carapace mass
    p.r(8, 9 + b, 16, 4, '#8a7048');
    p.r(10, 7 + b, 12, 3, '#9a8258');
    for (let i = 0; i < 4; i++) p.r(8 + i * 4, 8 + b, 1, 12, '#4c3c24'); // plates
    p.r(4, 16 + b, 4, 5, '#5c4a30'); p.r(24, 16 + b, 4, 5, '#5c4a30'); // claws
    p.mirror(16, 3, 11 + b, '#5fd8c8'); // glowing eyes
    p.r(12, 22 + b, 8, 3, '#3c2e1c'); // underbelly hint
    const legs = f % 2;
    p.r(8, 25 + legs, 3, 2, '#3c2e1c'); p.r(21, 27 - legs, 3, 2, '#3c2e1c');
  },
  verdantsorrow: (p, f) => {
    const b = bob(f);
    p.r(10, 8 + b, 12, 16, '#2c4424');
    p.r(8, 12 + b, 16, 8, '#3c5c34');
    p.r(12, 5 + b, 8, 5, '#568a44');
    p.mirror(16, 2, 10 + b, '#e25555'); // corrupted eyes
    for (let i = 0; i < 5; i++) { const x = 6 + i * 5; p.r(x, 22 + ((f + i) % 2), 2, 6, '#243c1e'); } // root legs
    p.d(14, 7 + b, '#8fd457'); p.d(19, 8 + b, '#8fd457');
  },
  wardenshade: (p, f) => {
    const b = bob(f);
    p.r(11, 4 + b, 10, 7, '#333a4c'); // hood
    p.mirror(16, 2, 7 + b, '#f2c14e');
    p.r(9, 10 + b, 14, 12, '#2a3040');
    p.r(8, 20 + b, 16, 3, '#1e2330');
    p.r(24, 6 + b, 2, 16, '#8a95b0'); p.d(24, 5 + b, '#f2c14e'); // greatblade
    p.d(10 + (f % 2) * 2, 25, '#1e2330'); p.d(20 - (f % 2) * 2, 25, '#1e2330');
  },
  nullmaw: (p, f) => {
    const open = f >= 2 ? 3 : 1;
    p.r(6, 6, 20, 20, '#0a0510');
    p.r(9, 10, 14, 4 + open * 2, '#1c0f26');
    p.r(11, 13, 10, open * 2, '#e25555');
    for (let x = 9; x < 23; x += 3) { p.d(x, 11, '#c8c4b8'); p.d(x + 1, 15 + open * 2, '#c8c4b8'); }
    p.d(4, 8, '#241a30'); p.d(27, 12, '#241a30'); p.d(6, 24, '#241a30');
  },
};

function genBosses(scene: Phaser.Scene): void {
  const rng = new Rng('bosses');
  for (const [id, painter] of Object.entries(BOSS_PAINTERS)) {
    const { tex, ctx } = canvasTex(scene, `boss-${id}`, 4 * 64, 64);
    for (let f = 0; f < 4; f++) painter(new P(ctx, f * 32, 0), f, rng);
    tex.refresh();
    for (let f = 0; f < 4; f++) tex.add(f, 0, f * 64, 0, 64, 64);
  }
}

// ---------------------------------------------------------------------------
// Props & pickups
// ---------------------------------------------------------------------------
function genProps(scene: Phaser.Scene): void {
  const sprite = (key: string, lw: number, lh: number, draw: (p: P, rng: Rng) => void) => {
    const { tex, ctx } = canvasTex(scene, key, lw * PX, lh * PX);
    draw(new P(ctx), new Rng(key));
    tex.refresh();
  };

  sprite('shard-dun', 6, 8, (p) => {
    p.r(2, 1, 2, 5, '#6a6478'); p.d(1, 3, '#544e62'); p.d(4, 2, '#7a7488'); p.r(2, 6, 2, 1, '#3c3846');
  });
  sprite('shard-lit', 6, 8, (p) => {
    p.r(2, 1, 2, 5, '#5fd8c8'); p.d(1, 3, '#3aa89a'); p.d(4, 2, '#aefcf0'); p.d(2, 1, '#ffffff'); p.r(2, 6, 2, 1, '#2d8a7e');
  });
  sprite('fragment', 7, 7, (p) => {
    p.d(3, 0, '#f2c14e'); p.r(2, 1, 3, 3, '#f2c14e'); p.r(1, 2, 5, 1, '#ffe8a8'); p.r(2, 4, 3, 2, '#c89a2e'); p.d(3, 6, '#8a6a1e');
  });
  sprite('chest', 10, 8, (p) => {
    p.r(1, 2, 8, 5, '#6a4a2c'); p.r(1, 2, 8, 1, '#8a6a3c'); p.r(1, 4, 8, 1, '#3c2a18');
    p.r(4, 3, 2, 3, '#f2c14e'); p.r(0, 6, 10, 1, '#2c1e10');
  });
  sprite('chest-open', 10, 8, (p) => {
    p.r(1, 3, 8, 4, '#6a4a2c'); p.r(1, 0, 8, 2, '#4c3620'); p.r(2, 3, 6, 2, '#100c08');
    p.d(4, 3, '#5fd8c8'); p.d(6, 4, '#f2c14e'); p.r(0, 6, 10, 1, '#2c1e10');
  });
  sprite('lorestone', 8, 10, (p) => {
    p.r(2, 1, 4, 8, '#4a5163'); p.r(1, 2, 6, 6, '#5a6478'); p.r(3, 3, 2, 1, '#5fd8c8');
    p.d(2, 5, '#5fd8c8'); p.d(5, 5, '#5fd8c8'); p.r(3, 7, 2, 1, '#5fd8c8'); p.r(1, 9, 6, 1, '#2c3040');
  });
  sprite('key', 8, 4, (p) => {
    p.r(0, 1, 5, 2, '#f2c14e'); p.d(1, 1, '#100c08'); p.r(5, 1, 3, 1, '#c89a2e'); p.d(6, 2, '#c89a2e');
  });
  sprite('pylon-off', 12, 24, (p) => {
    p.r(4, 2, 4, 18, '#4a4456'); p.r(3, 4, 6, 3, '#5a5468'); p.r(5, 0, 2, 2, '#6a6478');
    p.r(2, 20, 8, 3, '#38323f'); p.r(1, 22, 10, 2, '#2c2733');
    p.d(5, 8, '#38323f'); p.d(6, 12, '#38323f');
  });
  sprite('pylon-on', 12, 24, (p) => {
    p.r(4, 2, 4, 18, '#4a4456'); p.r(3, 4, 6, 3, '#5a5468'); p.r(5, 0, 2, 2, '#aefcf0');
    p.r(2, 20, 8, 3, '#38323f'); p.r(1, 22, 10, 2, '#2c2733');
    p.r(5, 4, 2, 14, '#5fd8c8'); p.d(5, 6, '#aefcf0'); p.d(6, 10, '#ffffff');
  });
  sprite('waygate-off', 24, 30, (p) => {
    p.r(2, 4, 4, 24, '#4a4456'); p.r(18, 4, 4, 24, '#4a4456');
    p.r(2, 2, 20, 4, '#5a5468'); p.r(4, 0, 16, 3, '#4a4456');
    p.r(3, 27, 18, 3, '#38323f');
    p.r(6, 6, 12, 21, '#171326');
  });
  sprite('waygate-on', 24, 30, (p, rng) => {
    p.r(2, 4, 4, 24, '#5a5468'); p.r(18, 4, 4, 24, '#5a5468');
    p.r(2, 2, 20, 4, '#6a6478'); p.r(4, 0, 16, 3, '#5a5468');
    p.r(3, 27, 18, 3, '#38323f');
    p.r(6, 6, 12, 21, '#1b4a44');
    p.r(8, 8, 8, 17, '#2d8a7e');
    p.r(10, 10, 4, 13, '#5fd8c8');
    p.noise(7, 7, 10, 19, '#aefcf0', 8, rng);
    p.d(2, 3, '#5fd8c8'); p.d(21, 3, '#5fd8c8');
  });
  sprite('shrine', 14, 16, (p) => {
    p.r(5, 2, 4, 10, '#5a5468'); p.r(4, 1, 6, 2, '#6a6478');
    p.r(6, 3, 2, 2, '#b07ee8'); p.d(6, 3, '#e0c8ff');
    p.r(3, 12, 8, 2, '#4a4456'); p.r(2, 14, 10, 2, '#38323f');
  });
  sprite('stonebloom-open', 8, 7, (p) => {
    p.r(2, 3, 4, 3, '#5c5464'); p.r(3, 1, 2, 3, '#8a5ac8'); p.d(2, 2, '#b07ee8'); p.d(5, 2, '#b07ee8'); p.d(3, 0, '#d8b8f8');
    p.r(2, 6, 4, 1, '#3c3844');
  });
  sprite('stonebloom-closed', 8, 7, (p) => {
    p.r(2, 3, 4, 3, '#5c5464'); p.r(3, 2, 2, 2, '#4a4452'); p.r(2, 6, 4, 1, '#3c3844');
  });
  sprite('snapvine', 10, 6, (p) => {
    p.r(1, 3, 8, 2, '#3c5c34'); p.d(2, 2, '#568a44'); p.d(5, 1, '#568a44'); p.d(7, 2, '#7ab858'); p.r(1, 5, 8, 1, '#243c1e');
  });
  for (let v = 0; v < 3; v++) {
    sprite(`crystal-${v}`, 10, 14, (p, rng) => {
      const c = ['#b07ee8', '#5fd8c8', '#8fd457'][v];
      const hi = ['#e0c8ff', '#aefcf0', '#d0f0a8'][v];
      p.r(3, 2 + v, 3, 10 - v, c); p.r(6, 5, 2, 7, c); p.d(3, 2 + v, hi); p.d(6, 5, hi);
      p.noise(3, 3, 5, 8, hi, 3, rng);
      p.r(2, 12, 7, 2, '#3c3844');
    });
  }
  sprite('carapace', 14, 9, (p, rng) => {
    p.r(2, 2, 10, 5, '#8a7355'); p.r(3, 1, 8, 2, '#9a8365'); p.r(2, 6, 10, 1, '#5c4b36');
    for (let i = 0; i < 3; i++) p.r(4 + i * 3, 2, 1, 5, '#6a5a42');
    p.noise(2, 2, 10, 4, '#4c3c28', 4, rng);
  });
  sprite('deposit', 10, 8, (p, rng) => {
    p.r(2, 3, 6, 4, '#4a4456'); p.r(3, 2, 4, 2, '#5a5468');
    p.d(4, 3, '#5fd8c8'); p.d(6, 4, '#5fd8c8'); p.d(3, 5, '#aefcf0');
    p.noise(2, 3, 6, 4, '#38323f', 3, rng);
  });
  for (let v = 0; v < 2; v++) {
    sprite(`rubble-${v}`, 10, 6, (p, rng) => {
      p.r(2, 2, 6, 3, '#4a4456'); p.r(1 + v * 4, 1, 3, 2, '#5a5468');
      p.noise(1, 1, 8, 4, '#38323f', 5, rng);
      p.r(2, 5, 6, 1, '#2c2733');
    });
  }
  sprite('door', 16, 16, (p) => {
    p.r(1, 0, 14, 16, '#3a3142'); p.r(2, 1, 12, 14, '#5a4a34');
    p.r(2, 1, 12, 1, '#7a6a4c'); p.r(7, 1, 2, 14, '#3c2e1c');
    p.r(4, 7, 2, 2, '#f2c14e');
  });
  sprite('behemoth-husk', 20, 12, (p, rng) => {
    p.r(3, 3, 14, 7, '#8a7355'); p.r(5, 1, 10, 3, '#9a8365');
    for (let i = 0; i < 4; i++) p.r(5 + i * 3, 2, 1, 8, '#6a5a42');
    p.r(3, 9, 14, 1, '#4c3c28');
    p.noise(3, 3, 14, 6, '#5c4b36', 8, rng);
  });
  // Haven props
  sprite('statue', 14, 20, (p) => {
    p.r(5, 2, 4, 3, '#6a7590'); p.r(4, 5, 6, 8, '#5a6478'); p.r(3, 6, 2, 6, '#4a5163'); p.r(9, 6, 2, 6, '#4a5163');
    p.r(3, 13, 8, 2, '#4a5163'); p.r(2, 15, 10, 3, '#3a4152'); p.r(1, 18, 12, 2, '#2c3040');
    p.mirror(7, 1, 3, '#5fd8c8');
  });
  sprite('obelisk', 12, 22, (p) => {
    p.r(4, 1, 4, 16, '#3a4152'); p.r(3, 3, 6, 12, '#4a5163');
    p.d(5, 5, '#5fd8c8'); p.d(6, 8, '#5fd8c8'); p.d(5, 11, '#5fd8c8');
    p.r(2, 17, 8, 3, '#2c3040'); p.r(1, 20, 10, 2, '#232839');
  });
  sprite('brazier-off', 8, 10, (p) => {
    p.r(2, 3, 4, 3, '#4a4456'); p.r(1, 2, 6, 2, '#5a5468'); p.r(3, 6, 2, 3, '#38323f'); p.r(2, 9, 4, 1, '#2c2733');
  });
  sprite('brazier-on', 8, 10, (p) => {
    p.r(2, 3, 4, 3, '#4a4456'); p.r(1, 2, 6, 2, '#5a5468'); p.r(3, 6, 2, 3, '#38323f'); p.r(2, 9, 4, 1, '#2c2733');
    p.r(3, 0, 2, 3, '#f28b4e'); p.d(3, 0, '#ffd8a8'); p.d(5, 1, '#e25b2e');
  });
}

// ---------------------------------------------------------------------------
// Item icons — 16x16 logical 8x8 upscaled crisp
// ---------------------------------------------------------------------------
function genIcons(scene: Phaser.Scene): void {
  const icon = (key: string, draw: (p: P) => void) => {
    const { tex, ctx } = canvasTex(scene, key, 24, 24);
    draw(new P(ctx, 0, 0, 2)); // 12x12 logical
    tex.refresh();
  };
  const potion = (key: string, liquid: string, hi: string) => icon(key, (p) => {
    p.r(4, 1, 4, 2, '#8a7a5a'); p.r(5, 0, 2, 1, '#6a5a42');
    p.r(3, 3, 6, 7, '#2c2733'); p.r(2, 4, 8, 5, '#2c2733');
    p.r(3, 5, 6, 4, liquid); p.r(3, 5, 2, 1, hi);
    p.r(3, 10, 6, 1, '#1c1826');
  });
  potion('icon-glowdraught', '#5fd8c8', '#aefcf0');
  potion('icon-stormsalve', '#e25555', '#ff9a9a');
  potion('icon-tonic', '#8a8494', '#c8c4d8');
  icon('icon-charm', (p) => {
    p.r(5, 1, 2, 1, '#c89a2e'); p.d(4, 2, '#c89a2e'); p.d(7, 2, '#c89a2e');
    p.r(3, 3, 6, 6, '#f2c14e'); p.r(4, 4, 4, 4, '#8a6a1e'); p.r(5, 5, 2, 2, '#5fd8c8');
    p.r(3, 9, 6, 1, '#8a6a1e');
  });
  icon('icon-stormjar', (p) => {
    p.r(4, 1, 4, 1, '#6a5a42'); p.r(3, 2, 6, 8, '#38424a');
    p.r(4, 3, 4, 6, '#2c363e'); p.d(5, 4, '#f2ee8a'); p.d(6, 6, '#f2ee8a'); p.d(5, 7, '#5fd8c8');
    p.r(3, 10, 6, 1, '#1c2226');
  });
  icon('icon-whistle', (p) => {
    p.r(2, 5, 7, 3, '#8a95b0'); p.r(8, 4, 2, 2, '#6a7590'); p.d(3, 6, '#2c3040'); p.r(2, 8, 7, 1, '#4a5163');
  });
  // weapons
  icon('icon-spear', (p) => { p.r(2, 9, 1, 1, '#6a5a42'); for (let i = 0; i < 6; i++) p.d(3 + i, 8 - i, '#8a7a5a'); p.r(8, 2, 2, 2, '#cfd6e4'); p.d(9, 1, '#ffffff'); });
  icon('icon-blades', (p) => { p.r(3, 2, 1, 6, '#cfd6e4'); p.r(8, 2, 1, 6, '#cfd6e4'); p.r(2, 8, 3, 1, '#6a5a42'); p.r(7, 8, 3, 1, '#6a5a42'); p.d(3, 1, '#ffffff'); p.d(8, 1, '#ffffff'); });
  icon('icon-scythe', (p) => { p.r(3, 2, 6, 1, '#cfd6e4'); p.d(8, 3, '#cfd6e4'); p.d(9, 4, '#cfd6e4'); p.r(4, 3, 1, 7, '#6a5a42'); p.d(3, 1, '#ffffff'); });
  icon('icon-focus', (p) => { p.r(4, 4, 4, 4, '#41305e'); p.r(5, 5, 2, 2, '#b07ee8'); p.d(5, 5, '#e0c8ff'); p.d(3, 3, '#b07ee8'); p.d(8, 8, '#b07ee8'); });
  // armor
  icon('icon-armor-light', (p) => { p.r(3, 2, 6, 2, '#5a6478'); p.r(2, 4, 8, 4, '#4a5163'); p.r(4, 8, 4, 2, '#3a4152'); p.d(5, 5, '#5fd8c8'); });
  icon('icon-armor-heavy', (p) => { p.r(3, 1, 6, 3, '#6a7590'); p.r(2, 4, 8, 5, '#5a6478'); p.r(3, 9, 6, 1, '#3a4152'); p.r(5, 5, 2, 2, '#f2c14e'); });
  // trinkets
  icon('icon-ring', (p) => { p.r(4, 4, 4, 4, '#f2c14e'); p.r(5, 5, 2, 2, '#100c08'); p.d(5, 3, '#5fd8c8'); });
  icon('icon-band', (p) => { p.r(3, 4, 6, 4, '#8a95b0'); p.r(4, 5, 4, 2, '#100c08'); p.d(5, 4, '#b07ee8'); });
  icon('icon-idol', (p) => { p.r(4, 2, 4, 6, '#6a5a42'); p.r(5, 3, 2, 2, '#8fd457'); p.r(3, 8, 6, 2, '#4c3c28'); });
  icon('icon-eye', (p) => { p.r(3, 4, 6, 4, '#2c2733'); p.r(5, 5, 2, 2, '#e25555'); p.d(5, 5, '#ff9a9a'); });
}

// ---------------------------------------------------------------------------
export function generateAllTextures(scene: Phaser.Scene): void {
  genParticles(scene);
  genUI(scene);
  for (const biome of Object.values(BIOMES)) genTileset(scene, biome);
  genProps(scene);
  genIcons(scene);
  for (const [order, look] of Object.entries(ORDER_LOOKS)) genPlayerSheet(scene, `player-${order}`, look);
  genEnemies(scene);
  genBosses(scene);
  registerAnims(scene);
}

function registerAnims(scene: Phaser.Scene): void {
  const A = scene.anims;
  const mk = (key: string, tex: string, frames: number[], rate: number, repeat = -1) => {
    if (A.exists(key)) return;
    A.create({ key, frames: frames.map((f) => ({ key: tex, frame: f })), frameRate: rate, repeat });
  };
  for (const order of Object.keys(ORDER_LOOKS)) {
    const t = `player-${order}`;
    for (let d = 0; d < 3; d++) {
      const dn = ['down', 'up', 'side'][d];
      const o = d * 10;
      mk(`${t}-idle-${dn}`, t, [o, o + 1], 2.5);
      mk(`${t}-walk-${dn}`, t, [o + 2, o + 3, o + 4, o + 5], 10);
      mk(`${t}-atk-${dn}`, t, [o + 6, o + 7, o + 8], 16, 0);
    }
  }
  for (const id of Object.keys(ENEMY_PAINTERS)) {
    mk(`enemy-${id}-idle`, `enemy-${id}`, [0, 1], 2.5);
    mk(`enemy-${id}-move`, `enemy-${id}`, [2, 3], 7);
  }
  for (const id of Object.keys(BOSS_PAINTERS)) {
    mk(`boss-${id}-idle`, `boss-${id}`, [0, 1], 2.5);
    mk(`boss-${id}-move`, `boss-${id}`, [2, 3], 6);
  }
}
