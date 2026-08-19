import Phaser from 'phaser';
import { T, type EnemyDef, type ItemInstance, type Poi, type StatBlock, type GeneratedMap } from '../types';
import { G } from '../core/state';
import { bus } from '../core/events';
import { Rng } from '../core/rng';
import { InputMap } from '../core/input';
import { generateMap } from '../world/mapgen';
import { idx } from '../world/mapgen/cellular';
import { buildTilemap, tileToWorld, worldToTile } from '../world/tilemapBuilder';
import { TILE, TILE_SIZE } from '../gfx/textureFactory';
import { StormSystem } from '../world/storm';
import { Vfx } from '../systems/vfx';
import { Combat } from '../systems/combat';
import { chestLoot, generateItem } from '../systems/loot';
import { Player } from '../entities/Player';
import { Enemy, type EliteAffix } from '../entities/Enemy';
import { Boss } from '../entities/Boss';
import { Projectile } from '../entities/Projectile';
import { Pickup } from '../entities/Pickup';
import { ENEMIES } from '../data/enemies';
import { BOSSES } from '../data/bosses';
import { BIOMES, biomeForLevel, isBossLevel, bossForLevel } from '../data/biomes';
import { STONE_LORE_IDS, loreById } from '../data/lore';
import { VOWS } from '../data/vows';
import { ITEMS } from '../data/items';
import { sound } from '../audio/sound';

interface Interactable {
  kind: Poi['kind'] | 'bloomsteal';
  x: number; y: number;
  sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  used: boolean;
  data?: unknown;
}

interface Zone { x: number; y: number; r: number; until: number; kind: 'ember' | 'bloom' | 'slip'; power: number; x2?: number; y2?: number }

export class GameScene extends Phaser.Scene {
  player!: Player;
  enemies!: Phaser.Physics.Arcade.Group;
  friendlyProjectiles!: Phaser.Physics.Arcade.Group;
  hostileProjectiles!: Phaser.Physics.Arcade.Group;
  pickups!: Phaser.GameObjects.Group;
  combat!: Combat;
  vfx!: Vfx;
  rng!: Rng;
  inputMap!: InputMap;
  storm!: StormSystem;
  sound2 = sound;
  map!: GeneratedMap;

  private layer!: Phaser.Tilemaps.TilemapLayer;
  private interactables: Interactable[] = [];
  private zones: Zone[] = [];
  private zoneGfx!: Phaser.GameObjects.Graphics;
  private pylonsCharged = 0;
  private keysHeld = 0;
  private waygateOpen = false;
  private waygate?: Interactable;
  private boss: Boss | null = null;
  private hotbarCdUntil = [0, 0, 0, 0];
  private revealUntil = 0;
  private promptText!: Phaser.GameObjects.Text;
  private rainEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private windEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private ambientEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private cloudLayer?: Phaser.GameObjects.TileSprite;
  private lightningTimer = 0;
  private autosaveTimer = 0;
  private baseAmbient = 0xffffff;
  private transitioning = false;
  private statsDirty = true;
  private statsCache!: StatBlock;
  private minimap?: Phaser.GameObjects.Graphics;
  private minimapVisible = true;
  private died = false;

  constructor() { super('Game'); }

  cycleTier(): number { return Math.floor(((G.run?.level ?? 1) - 1) / 12); }

  playerStats(): StatBlock {
    if (this.statsDirty) { this.statsCache = G.modifiers.stats(); this.statsDirty = false; }
    return this.statsCache;
  }
  invalidateStats(): void { this.statsDirty = true; G.modifiers.rebuild(); }

  create(): void {
    const run = G.run!;
    this.transitioning = false;
    this.died = false;
    this.interactables = [];
    this.zones = [];
    this.bloomSprites = [];
    this.pylonsCharged = 0;
    this.keysHeld = 0;
    this.waygateOpen = false;
    this.boss = null;
    this.rng = new Rng(`${run.seed}-live-L${run.level}`);
    G.modifiers.rebuild();
    this.statsDirty = true;

    // --- world ---
    this.map = generateMap(run.seed, run.level);
    const biome = BIOMES[this.map.biome];
    this.layer = buildTilemap(this, this.map);
    const wpx = this.map.size * TILE_SIZE;
    this.physics.world.setBounds(0, 0, wpx, wpx);
    this.cameras.main.setBounds(0, 0, wpx, wpx);

    // --- lighting ---
    this.lights.enable();
    const nullish = this.map.nullTouched || biome.nullstorm;
    this.baseAmbient = nullish ? 0x8a7a98 : biome.palette.ambient;
    this.lights.setAmbientColor(this.baseAmbient);

    // --- groups ---
    this.enemies = this.physics.add.group({ classType: Enemy, maxSize: 60, runChildUpdate: false });
    this.friendlyProjectiles = this.physics.add.group({ classType: Projectile, maxSize: 80 });
    this.hostileProjectiles = this.physics.add.group({ classType: Projectile, maxSize: 80 });
    this.pickups = this.physics.add.group({ classType: Pickup, maxSize: 240 });

    // --- systems ---
    this.vfx = new Vfx(this);
    this.combat = new Combat(this);
    this.inputMap = new InputMap(this);
    this.storm = new StormSystem(run.level, biome.nullstorm || this.map.nullTouched, this.cycleTier());

    // --- player ---
    const sp = this.map.spawn;
    this.player = new Player(this, tileToWorld(sp.x), tileToWorld(sp.y), `player-${run.orderId}`);
    this.add.existing(this.player);
    this.physics.add.existing(this.player);
    this.player.init();

    // --- colliders ---
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.collider(this.enemies, this.layer);
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.overlap(this.friendlyProjectiles, this.enemies, (p, e) => this.onFriendlyProjHit(p as Projectile, e as Enemy));
    this.physics.add.overlap(this.hostileProjectiles, this.player, (pl, p) => this.onHostileProjHit(p as Projectile));

    // --- camera ---
    const cam = this.cameras.main;
    cam.startFollow(this.player, true, 0.09, 0.09);
    cam.setZoom(2);
    cam.fadeIn(500, 7, 6, 13);
    try {
      cam.postFX.addVignette(0.5, 0.5, 0.9, 0.35);
      cam.postFX.addBloom(0xffffff, 1, 1, 0.7, 1.1);
    } catch { /* no WebGL FX */ }

    // deep-cycle mutator: the Null watches — a hunter finds you on a timer
    if (this.cycleTier() >= 1) {
      this.time.addEvent({
        delay: 75_000, loop: true,
        callback: () => {
          if (this.player.dead || this.enemies.countActive(true) >= 40) return;
          const a = this.rng.range(0, Math.PI * 2);
          const hx = this.player.x + Math.cos(a) * 340, hy = this.player.y + Math.sin(a) * 340;
          if (!this.isBlockedAt(hx, hy)) {
            this.spawnEnemy(ENEMIES.hollowknight, hx, hy, { id: 'stormtouched', name: 'Stormtouched' });
            bus.emit('toast', { text: 'The Null has noticed you.', color: 0xe25555 });
          }
        },
      });
    }

    // --- populate ---
    this.placePoiObjects();
    this.spawnEnemyPacks();
    this.buildWeather(biome.palette.particle);
    this.buildDecorSprites();
    this.zoneGfx = this.add.graphics().setDepth(26);

    // --- HUD prompt ---
    this.promptText = this.add.text(0, 0, '', {
      fontFamily: 'monospace', fontSize: '11px', color: '#e8e4f0',
      backgroundColor: '#151327cc', padding: { x: 6, y: 3 },
    }).setDepth(950).setOrigin(0.5).setVisible(false);

    this.buildMinimap();

    // --- UI scene on top ---
    this.scene.launch('UI');
    this.time.delayedCall(50, () => {
      bus.emit('objective:changed', { text: this.objectiveText() });
      this.player.emitAll();
      bus.emit('xp:changed', { xp: run.xp, next: this.xpNeeded(run.playerLevel), level: run.playerLevel });
      bus.emit('shards:changed', { dun: Math.floor(run.shardsDun), lit: Math.floor(run.shardsLit) });
    });

    // dev/test hook
    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as { __game: GameScene }).__game = this;
    }

    // music per biome
    const roots: Record<string, number> = { shardplains: 110, crysglade: 98, ruins: 87, nullwastes: 73.4 };
    sound.startMusic(roots[this.map.biome] ?? 110, true);
    sound.setStormWind(0);

    // inventory / pause hooks
    this.input.keyboard!.on('keydown-TAB', (ev: KeyboardEvent) => { ev.preventDefault(); this.openInventory(); });
    this.input.keyboard!.on('keydown-I', () => this.openInventory());
    this.input.keyboard!.on('keydown-ESC', () => this.openPause());
    this.input.keyboard!.on('keydown-M', () => { this.minimapVisible = !this.minimapVisible; });

    this.events.once('shutdown', () => {
      this.player?.destroyExtras(this);
      sound.setStormWind(0);
      this.input.keyboard?.removeAllListeners();
    });
  }

  private openInventory(): void {
    if (this.died || this.transitioning || this.scene.isPaused()) return;
    this.scene.launch('Inventory');
    this.scene.pause();
  }

  private openPause(): void {
    if (this.died || this.transitioning || this.scene.isPaused()) return;
    this.scene.launch('Pause');
    this.scene.pause();
  }

  // ==================================================================
  // POPULATION
  // ==================================================================
  private placePoiObjects(): void {
    const run = G.run!;
    for (const poi of this.map.pois) {
      const wx = tileToWorld(poi.x), wy = tileToWorld(poi.y);
      switch (poi.kind) {
        case 'spawn': break;
        case 'waygate': {
          const img = this.add.sprite(wx, wy - 12, 'waygate-off').setDepth(wy).setPipeline('Light2D');
          this.waygate = { kind: 'waygate', x: wx, y: wy, sprite: img, used: false };
          this.interactables.push(this.waygate);
          break;
        }
        case 'pylon': {
          const img = this.add.sprite(wx, wy - 10, 'pylon-off').setDepth(wy).setPipeline('Light2D');
          this.interactables.push({ kind: 'pylon', x: wx, y: wy, sprite: img, used: false });
          break;
        }
        case 'shrine': {
          const img = this.add.sprite(wx, wy - 6, 'shrine').setDepth(wy).setPipeline('Light2D');
          this.interactables.push({ kind: 'shrine', x: wx, y: wy, sprite: img, used: false });
          this.lights.addLight(wx, wy - 8, 100, 0xb07ee8, 0.8);
          this.add.particles(wx, wy - 10, 'p-mote', {
            lifespan: 2200, quantity: 1, frequency: 400, speedY: { min: -18, max: -6 },
            speedX: { min: -6, max: 6 }, scale: { start: 0.5, end: 0 }, alpha: { start: 0.8, end: 0 },
            tint: 0xf2c14e, blendMode: Phaser.BlendModes.ADD,
          }).setDepth(wy + 1);
          break;
        }
        case 'lore': {
          const img = this.add.sprite(wx, wy - 4, 'lorestone').setDepth(wy).setPipeline('Light2D');
          this.interactables.push({ kind: 'lore', x: wx, y: wy, sprite: img, used: false });
          this.lights.addLight(wx, wy, 70, 0x5fd8c8, 0.5);
          break;
        }
        case 'chest': {
          const img = this.add.sprite(wx, wy, 'chest').setDepth(wy).setPipeline('Light2D');
          this.interactables.push({ kind: 'chest', x: wx, y: wy, sprite: img, used: false });
          break;
        }
        case 'key': {
          const p = this.pickups.get() as Pickup | null;
          p?.place('key', wx, wy);
          break;
        }
        case 'door': {
          const img = this.add.sprite(wx, wy, 'door').setDepth(wy).setPipeline('Light2D');
          const body = this.physics.add.existing(img, true);
          void body;
          this.physics.add.collider(this.player, img);
          this.interactables.push({ kind: 'door', x: wx, y: wy, sprite: img as unknown as Phaser.GameObjects.Sprite, used: false });
          break;
        }
        case 'boss': {
          const b = new Boss(this, wx, wy, 'boss-behemoth');
          this.add.existing(b);
          this.physics.add.existing(b);
          this.enemies.add(b);
          b.spawnBoss(BOSSES[bossForLevel(run.level)], wx, wy, run.level);
          this.boss = b;
          break;
        }
      }
    }
    // pylon count adjustments for boss levels handled by objectiveText/waygate logic
  }

  private spawnEnemyPacks(): void {
    const run = G.run!;
    if (isBossLevel(run.level) && this.boss) return; // boss arena: boss + its summons only
    const biome = BIOMES[this.map.biome];
    let pool = Object.values(ENEMIES).filter((e) => e.biomes.includes(biome.id));
    if (this.map.nullTouched) {
      pool = [...pool, ENEMIES.nullspawn, ENEMIES.hollowknight];
    }
    const target = Math.min(38, Math.floor(this.map.size * this.map.size * 0.0045));
    let spawned = 0;
    const sp = this.map.spawn;
    let guard = 0;
    const packMult = (run.sigils.includes('sg-horde') ? 1.5 : 1) * (1 + this.cycleTier() * 0.15);
    while (spawned < target && guard++ < 400) {
      const tx = this.rng.int(2, this.map.size - 3), ty = this.rng.int(2, this.map.size - 3);
      if (Math.hypot(tx - sp.x, ty - sp.y) < 14) continue;
      const v = this.map.grid[idx(tx, ty, this.map.size)];
      if (v !== T.FLOOR && v !== T.SLOW) continue;
      const def = this.rng.weighted(pool, (e) => e.weight);
      const packSize = Math.round(this.rng.int(def.packMin, def.packMax) * packMult);
      const elite = this.combat.rollElite(run.level);
      for (let i = 0; i < packSize && spawned < target; i++) {
        const ox = this.rng.range(-40, 40), oy = this.rng.range(-40, 40);
        this.spawnEnemy(def, tileToWorld(tx) + ox, tileToWorld(ty) + oy, i === 0 ? elite : null);
        spawned++;
      }
    }
  }

  spawnEnemy(def: EnemyDef, x: number, y: number, elite: EliteAffix | null, mini = false): void {
    if (this.isBlockedAt(x, y)) { x = x - (x % TILE_SIZE) + TILE_SIZE / 2; y = y - (y % TILE_SIZE) + TILE_SIZE / 2; }
    const e = this.enemies.get(x, y, def.tex) as Enemy | null;
    if (!e) return;
    e.spawn(def, x, y, G.run!.level, elite, mini);
  }

  private buildDecorSprites(): void {
    for (const d of this.map.decor) {
      const wx = tileToWorld(d.x), wy = tileToWorld(d.y);
      let tex = '';
      switch (d.kind) {
        case 'stonebloom': tex = 'stonebloom-open'; break;
        case 'snapvine': tex = 'snapvine'; break;
        case 'crystal': tex = `crystal-${d.variant}`; break;
        case 'carapace': tex = 'carapace'; break;
        case 'deposit': tex = 'deposit'; break;
        case 'rubble': tex = `rubble-${d.variant}`; break;
      }
      const s = this.add.sprite(wx, wy, tex).setDepth(wy).setPipeline('Light2D');
      if (d.kind === 'stonebloom') {
        this.bloomSprites.push(s);
      } else if (d.kind === 'crystal') {
        this.lights.addLight(wx, wy - 6, 90, [0xb07ee8, 0x5fd8c8, 0x8fd457][d.variant], 0.7);
      } else if (d.kind === 'deposit') {
        s.setData('deposit', true);
        this.lights.addLight(wx, wy, 60, 0x5fd8c8, 0.5);
      }
      s.setData('decor', d.kind);
    }
  }

  private buildWeather(tint: number): void {
    const cam = this.cameras.main;
    // ambient drifting motes around the camera
    this.ambientEmitter = this.add.particles(0, 0, 'p-mote', {
      lifespan: 6000, quantity: 1, frequency: 500,
      scale: { min: 0.2, max: 0.6 }, alpha: { start: 0, end: 0.5 },
      speedY: { min: -8, max: -2 }, speedX: { min: -5, max: 5 },
      tint, blendMode: Phaser.BlendModes.ADD,
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-400, -260, 800, 520) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
      follow: this.player,
    }).setDepth(700);

    // cloud shadows drifting over the ground
    this.cloudLayer = this.add.tileSprite(0, 0, this.map.size * TILE_SIZE, this.map.size * TILE_SIZE, 'p-cloud')
      .setOrigin(0).setAlpha(0.5).setDepth(690).setTint(0x000000);
    void cam;
  }

  // ==================================================================
  // QUERIES used by entities/systems
  // ==================================================================
  isBlockedAt(x: number, y: number): boolean {
    const t = this.layer.getTileAtWorldXY(x, y);
    return !t || t.collides;
  }

  private isWallTile(x: number, y: number): boolean {
    const t = this.layer.getTileAtWorldXY(x, y);
    return !t || (t.index >= TILE.WALL && t.index < TILE.WALL + 16);
  }

  hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(d / 14);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isWallTile(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  }

  terrainSpeedMult(x: number, y: number): number {
    const t = this.layer.getTileAtWorldXY(x, y);
    if (!t) return 1;
    if (t.index >= TILE.SLOW && t.index < TILE.SLOW + 4) return 0.55;
    return 1;
  }

  playerSheltered(): boolean {
    const t = this.layer.getTileAtWorldXY(this.player.x, this.player.y);
    return !!t && (t.index === TILE.SHELTER || t.index === TILE.SHELTER_EDGE);
  }

  playerInOwnEmber(): boolean {
    for (const z of this.zones) {
      if (z.kind === 'ember' && Phaser.Math.Distance.Between(this.player.x, this.player.y, z.x, z.y) < z.r) return true;
    }
    return false;
  }

  nearInteractable(): boolean {
    return this.interactables.some((i) => !i.used && Phaser.Math.Distance.Between(this.player.x, this.player.y, i.x, i.y) < 44);
  }

  iconFor(item: ItemInstance): string { return ITEMS[item.defId]?.icon ?? 'icon-glowdraught'; }

  // ==================================================================
  // PROJECTILES / PICKUPS / ZONES
  // ==================================================================
  spawnFriendlyProjectile(x: number, y: number, angle: number, tex: string, dmg: number, speed: number,
    opts?: { pierce?: number; tint?: number; fromStealth?: boolean; aimNearest?: boolean }): void {
    let a = angle;
    if (opts?.aimNearest) {
      let best: Enemy | null = null; let bd = 260;
      for (const obj of this.enemies.getChildren()) {
        const e = obj as Enemy;
        if (!e.active) continue;
        const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) return;
      a = Math.atan2(best.y - y, best.x - x);
    }
    const p = this.friendlyProjectiles.get(x, y, tex) as Projectile | null;
    p?.fire(x, y, a, tex, dmg, speed, true, opts);
  }

  spawnHostileProjectile(x: number, y: number, angle: number, tex: string, dmg: number, speed: number): void {
    const p = this.hostileProjectiles.get(x, y, tex) as Projectile | null;
    p?.fire(x, y, angle, tex, dmg, speed, false, { tint: 0xe25555 });
  }

  private onFriendlyProjHit(p: Projectile, e: Enemy): void {
    if (!p.active || !e.active || e.aiState === 'dead' || p.hitSet.has(e)) return;
    p.hitSet.add(e);
    this.combat.damageEnemy(e, p.dmg, { fromProjectile: true, forcedCrit: p.fromStealth ? true : undefined, sourceX: p.x, sourceY: p.y, knockback: 60 });
    if (p.pierceLeft > 0) p.pierceLeft--;
    else p.kill();
  }

  private onHostileProjHit(p: Projectile): void {
    if (!p.active || this.player.dead) return;
    p.kill();
    this.combat.hitPlayer(p.dmg, 'a projectile');
  }

  dropShard(x: number, y: number, lit: boolean): void {
    const run = G.run!;
    const forceDun = run.sigils.includes('sg-dun');
    const isLit = lit && !forceDun;
    const p = this.pickups.get() as Pickup | null;
    if (!p) return;
    const patience = 1 + G.modifiers.flag('shardPatience') / 100;
    p.place(isLit ? 'shard-lit' : 'shard-dun', x + this.rng.range(-10, 10), y + this.rng.range(-10, 10), { litMs: 90_000 * patience });
  }

  dropLoot(e: Enemy): void {
    const n = this.rng.int(1, 3) + (e.elite ? 2 : 0);
    for (let i = 0; i < n; i++) this.dropShard(e.x, e.y, this.rng.chance(this.storm.isStorming() ? 0.9 : 0.25));
    const itemChance = e.elite ? 0.45 : e.isBoss ? 1 : 0.06;
    if (this.rng.chance(itemChance)) {
      const item = generateItem(this.rng, G.run!.level);
      const p = this.pickups.get() as Pickup | null;
      p?.place('item', e.x + this.rng.range(-14, 14), e.y + this.rng.range(-14, 14), { item });
    }
    if (this.rng.chance(e.isBoss ? 1 : 0.015)) {
      const p = this.pickups.get() as Pickup | null;
      p?.place('fragment', e.x, e.y - 8, { amount: e.isBoss ? 5 : 1 });
    }
  }

  collectPickup(p: Pickup): void {
    const run = G.run!;
    switch (p.kind) {
      case 'shard-dun': run.shardsDun += p.amount; sound.pickup(); break;
      case 'shard-lit': run.shardsLit += p.amount; sound.shard(); break;
      case 'fragment':
        G.meta.fragments += p.amount;
        G.meta.stats.fragmentsEarned += p.amount;
        sound.chest();
        bus.emit('toast', { text: `Echo Fragment${p.amount > 1 ? 's' : ''} +${p.amount}`, color: 0xf2c14e });
        break;
      case 'key':
        this.keysHeld++;
        sound.chest();
        bus.emit('toast', { text: 'A key of the Sunken City.', color: 0xf2c14e });
        break;
      case 'item': {
        if (p.item && this.addToInventory(p.item)) {
          sound.pickup();
          bus.emit('toast', { text: `${ITEMS[p.item.defId].name}`, color: 0x5fd8c8 });
        } else {
          bus.emit('toast', { text: 'Inventory full.', color: 0xe25555 });
          return; // don't consume — leave on ground
        }
        break;
      }
    }
    bus.emit('shards:changed', { dun: Math.floor(run.shardsDun), lit: Math.floor(run.shardsLit) });
  }

  addToInventory(item: ItemInstance): boolean {
    const run = G.run!;
    const def = ITEMS[item.defId];
    // stack consumables into hotbar & inventory first
    if (def.stack) {
      for (const arr of [run.hotbar, run.inventory]) {
        for (const slot of arr) {
          if (slot && slot.defId === item.defId && slot.qty < def.stack) {
            const take = Math.min(def.stack - slot.qty, item.qty);
            slot.qty += take; item.qty -= take;
            if (item.qty <= 0) { bus.emit('inventory:changed'); return true; }
          }
        }
      }
    }
    const free = run.inventory.findIndex((s) => s === null);
    if (free === -1) return false;
    run.inventory[free] = item;
    bus.emit('inventory:changed');
    return true;
  }

  addEmberZone(x: number, y: number, r: number, dps: number, ms: number): void {
    this.zones.push({ x, y, r, until: this.time.now + ms, kind: 'ember', power: dps });
  }

  addBloomZone(x: number, y: number, r: number, ms: number): void {
    this.zones.push({ x, y, r, until: this.time.now + ms, kind: 'bloom', power: 8 });
    this.vfx.ring(x, y, 0x8fd457, 1.8, 400);
  }

  addSlipstream(x1: number, y1: number, x2: number, y2: number): void {
    this.zones.push({ x: x1, y: y1, x2, y2, r: 24, until: this.time.now + 4000, kind: 'slip', power: 0 });
  }

  addStealableBloom(x: number, y: number, boss: Boss): void {
    if (this.isBlockedAt(x, y)) return;
    const img = this.add.sprite(x, y, 'stonebloom-open').setDepth(y).setScale(1.4).setTint(0xa8f88a).setPipeline('Light2D');
    this.interactables.push({ kind: 'bloomsteal', x, y, sprite: img, used: false, data: boss });
    this.time.delayedCall(6000, () => {
      const it = this.interactables.find((i) => i.sprite === img);
      if (it && !it.used) {
        it.used = true;
        img.destroy();
        if (boss.active && boss.aiState !== 'dead') {
          boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.06);
          this.vfx.softPuff(boss.x, boss.y, 0x8fd457, 8);
        }
      }
    });
  }

  destroyWalls(wx: number, wy: number, radius: number): void {
    const tx = worldToTile(wx), ty = worldToTile(wy);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const t = this.layer.getTileAt(tx + dx, ty + dy);
        if (t && t.index >= TILE.WALL && t.index < TILE.WALL + 16 && tx + dx > 0 && ty + dy > 0
          && tx + dx < this.map.size - 1 && ty + dy < this.map.size - 1) {
          this.layer.putTileAt(TILE.FLOOR_DEEP, tx + dx, ty + dy);
          this.map.grid[idx(tx + dx, ty + dy, this.map.size)] = T.FLOOR;
          this.vfx.burst(tileToWorld(tx + dx), tileToWorld(ty + dy), 0x8a7355, 8, 90);
        }
      }
    }
  }

  crackTile(wx: number, wy: number): void {
    const tx = worldToTile(wx), ty = worldToTile(wy);
    const t = this.layer.getTileAt(tx, ty);
    if (!t || t.collides) return;
    if (Phaser.Math.Distance.Between(wx, wy, this.player.x, this.player.y) < 40) return;
    this.layer.putTileAt(TILE.CHASM, tx, ty);
    this.map.grid[idx(tx, ty, this.map.size)] = T.CHASM;
    this.layer.setCollision(TILE.CHASM);
    this.vfx.burst(tileToWorld(tx), tileToWorld(ty), 0x3a2f24, 10, 100);
  }

  shrinkArena(step: number): void {
    // convert the outermost still-open ring to chasm
    const s = this.map.size;
    const margin = 2 + step;
    for (let y = 1; y < s - 1; y++) {
      for (let x = 1; x < s - 1; x++) {
        const edgeDist = Math.min(x, y, s - 1 - x, s - 1 - y);
        if (edgeDist === margin) {
          const t = this.layer.getTileAt(x, y);
          if (t && !t.collides) this.crackTile(tileToWorld(x), tileToWorld(y));
        }
      }
    }
  }

  // ==================================================================
  // XP / VOWS / OBJECTIVE
  // ==================================================================
  xpNeeded(level: number): number { return Math.round(40 * Math.pow(level, 1.35)); }

  gainXp(n: number): void {
    const run = G.run!;
    run.xp += n;
    const need = this.xpNeeded(run.playerLevel);
    if (run.xp >= need) {
      run.xp -= need;
      run.playerLevel++;
      sound.levelup();
      this.vfx.ring(this.player.x, this.player.y, 0xb07ee8, 2.6, 500);
      bus.emit('player:levelup', { level: run.playerLevel });
      // vow milestone check first, then blessing choice
      const earlyVow = G.modifiers.flag('earlyVow');
      const nextVow = VOWS.find((v) => v.tier === run.vowTier + 1);
      if (nextVow && nextVow.tier <= 4 && run.playerLevel >= nextVow.atLevel - earlyVow) {
        this.scene.launch('Vow', { tier: nextVow.tier });
        this.scene.pause();
      } else {
        this.scene.launch('LevelUp', { shrine: false });
        this.scene.pause();
      }
    }
    bus.emit('xp:changed', { xp: run.xp, next: this.xpNeeded(run.playerLevel), level: run.playerLevel });
  }

  objectiveText(): string {
    if (this.boss && this.boss.aiState !== 'dead') return `Slay ${this.boss.bossDef.name}`;
    if (!this.waygateOpen) return `Charge the storm pylons  ${this.pylonsCharged} / 3`;
    return 'The Waygate stands open. Descend.';
  }

  // ==================================================================
  // INTERACTION
  // ==================================================================
  private tryInteract(): void {
    const p = this.player;
    let best: Interactable | null = null; let bd = 46;
    for (const i of this.interactables) {
      if (i.used) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, i.x, i.y);
      if (d < bd) { bd = d; best = i; }
    }
    if (!best) return;
    const run = G.run!;
    switch (best.kind) {
      case 'pylon': {
        if (run.shardsLit >= 3) {
          run.shardsLit -= 3;
          best.used = true;
          (best.sprite as Phaser.GameObjects.Sprite).setTexture('pylon-on');
          this.lights.addLight(best.x, best.y - 14, 160, 0x5fd8c8, 1.2);
          this.pylonsCharged++;
          G.meta.stats.pylonsCharged++;
          sound.pylon();
          this.vfx.ring(best.x, best.y - 10, 0x5fd8c8, 2.4, 600);
          bus.emit('pylon:charged', { index: this.pylonsCharged });
          bus.emit('shards:changed', { dun: Math.floor(run.shardsDun), lit: Math.floor(run.shardsLit) });
          if (G.modifiers.has('healOnPylon')) this.player.heal(9999);
          if (this.pylonsCharged >= 3) this.openWaygate();
          this.checkOrderUnlocks();
        } else {
          bus.emit('toast', { text: 'The pylon needs 3 lit shards.', color: 0xe25555 });
          sound.deny();
        }
        break;
      }
      case 'shrine': {
        best.used = true;
        best.sprite.setAlpha(0.5);
        sound.cast();
        this.scene.launch('LevelUp', { shrine: true });
        this.scene.pause();
        break;
      }
      case 'lore': {
        best.used = true;
        best.sprite.setAlpha(0.4);
        const unowned = STONE_LORE_IDS.filter((id) => !G.meta.codex.includes(id));
        if (unowned.length) {
          const id = this.rng.pick(unowned);
          G.meta.codex.push(id);
          const lore = loreById(id)!;
          if (lore.wardenSet && !G.meta.wardenBoons.includes(lore.wardenSet)) {
            G.meta.wardenBoons.push(lore.wardenSet);
            bus.emit('toast', { text: `${lore.title} — a Warden's boon settles on you`, color: 0xf2c14e });
            this.invalidateStats();
          } else {
            bus.emit('toast', { text: `Codex — ${lore.title}`, color: 0xb07ee8 });
          }
          G.run!.firstsThisRun++;
          bus.emit('lore:found', { id });
        } else {
          G.meta.fragments += 2;
          bus.emit('toast', { text: 'The stone sings a song you know. +2 fragments', color: 0xf2c14e });
        }
        sound.chest();
        G.save();
        break;
      }
      case 'chest': {
        best.used = true;
        (best.sprite as Phaser.GameObjects.Sprite).setTexture('chest-open');
        sound.chest();
        for (const item of chestLoot(this.rng, run.level)) {
          const pk = this.pickups.get() as Pickup | null;
          pk?.place('item', best.x + this.rng.range(-16, 16), best.y + 14 + this.rng.range(-4, 8), { item });
        }
        if (this.rng.chance(0.35)) {
          const pk = this.pickups.get() as Pickup | null;
          pk?.place('fragment', best.x, best.y + 12, { amount: this.rng.int(1, 2) });
        }
        break;
      }
      case 'door': {
        if (this.keysHeld > 0) {
          this.keysHeld--;
          best.used = true;
          this.vfx.burst(best.x, best.y, 0xf2c14e, 12, 100);
          sound.chest();
          (best.sprite as Phaser.GameObjects.Sprite).destroy();
        } else {
          bus.emit('toast', { text: 'Locked. The key lies elsewhere in the ruin.', color: 0xe25555 });
          sound.deny();
        }
        break;
      }
      case 'bloomsteal': {
        best.used = true;
        best.sprite.destroy();
        this.player.heal(30);
        bus.emit('toast', { text: 'You steal the Sorrow\'s bloom.', color: 0x8fd457 });
        break;
      }
      case 'waygate': {
        if (this.waygateOpen) this.descend();
        else bus.emit('toast', { text: this.boss && this.boss.aiState !== 'dead' ? 'The guardian bars the way.' : 'The gate is dark. Charge the pylons.', color: 0x9a94b8 });
        break;
      }
    }
    bus.emit('objective:changed', { text: this.objectiveText() });
  }

  private openWaygate(): void {
    this.waygateOpen = true;
    if (this.waygate) {
      (this.waygate.sprite as Phaser.GameObjects.Sprite).setTexture('waygate-on');
      this.lights.addLight(this.waygate.x, this.waygate.y - 16, 240, 0x5fd8c8, 1.5);
      this.add.particles(this.waygate.x, this.waygate.y - 12, 'p-mote', {
        lifespan: 1600, frequency: 90, speedY: { min: -30, max: -10 }, speedX: { min: -10, max: 10 },
        scale: { start: 0.7, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: 0x5fd8c8, blendMode: Phaser.BlendModes.ADD,
      }).setDepth(this.waygate.y + 1);
    }
    sound.gate();
    bus.emit('waygate:opened');
    bus.emit('toast', { text: 'The Waygate stands open.', color: 0x5fd8c8 });
    bus.emit('objective:changed', { text: this.objectiveText() });
  }

  private checkOrderUnlocks(): void {
    const m = G.meta;
    const unlock = (id: 'emberbinder' | 'verdant' | 'duskweaver', msg: string) => {
      if (!m.unlockedOrders.includes(id)) {
        m.unlockedOrders.push(id);
        bus.emit('toast', { text: msg, color: 0xf2c14e });
        sound.vow();
        G.save();
      }
    };
    if ((G.run?.level ?? 0) >= 4) unlock('emberbinder', 'Something fiery has taken notice. A new Echo waits at the Haven.');
    if (m.stats.pylonsCharged >= 15) unlock('verdant', 'The green remembers your tending. A new Echo waits at the Haven.');
    if (m.stats.stormsSurvivedOpen >= 5) unlock('duskweaver', 'The dark inside the storm has seen you. A new Echo waits at the Haven.');
  }

  private descend(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    const run = G.run!;
    run.level++;
    run.hp = this.player.hp;
    run.glow = this.player.glow;
    if (run.level > G.meta.stats.deepestLevel) G.meta.stats.deepestLevel = run.level;
    this.checkOrderUnlocks();
    G.save();
    sound.gate();
    this.cameras.main.fadeOut(700, 7, 6, 13);
    this.time.delayedCall(750, () => {
      this.scene.stop('UI');
      this.scene.restart();
    });
  }

  onPlayerDied(source: string): void {
    if (this.died) return;
    this.died = true;
    sound.death();
    sound.stopMusic();
    sound.setStormWind(0);
    this.vfx.shake(0.01, 300);
    const cam = this.cameras.main;
    this.tweens.add({ targets: cam, zoom: 2.4, duration: 1200, ease: 'Sine.easeInOut' });
    this.time.delayedCall(1300, () => {
      this.scene.launch('Death', { source });
      this.scene.pause();
    });
  }

  // ==================================================================
  // HOTBAR
  // ==================================================================
  private tryHotbar(slot: number): void {
    const run = G.run!;
    const item = run.hotbar[slot];
    if (!item || this.time.now < this.hotbarCdUntil[slot]) return;
    const def = ITEMS[item.defId];
    if (!def.use) return;
    const power = (def.usePower ?? 0) * (1 + G.modifiers.flag('potionPower'));
    let consumed = true;
    switch (def.use) {
      case 'heal':
        if (this.player.hp >= this.playerStats().maxHealth) { consumed = false; break; }
        this.player.heal(power);
        break;
      case 'restoreGlow': this.player.gainGlow(power); break;
      case 'armor': this.player.applyArmorBuff(power, 4000); this.vfx.ring(this.player.x, this.player.y, 0x8a8494, 1.4, 300); break;
      case 'ward': this.player.wardCharges++; this.vfx.ring(this.player.x, this.player.y, 0xf2c14e, 1.4, 300); break;
      case 'stormburst': {
        this.vfx.lightning(this.player.x, this.player.y);
        this.vfx.shake(0.008, 200);
        sound.thunder();
        this.combat.meleeSweep(this.player.x, this.player.y, 0, 130, Math.PI * 2.2, power, { knockback: 320 });
        break;
      }
      case 'reveal': this.revealUntil = this.time.now + power * 1000; bus.emit('toast', { text: 'The land answers with directions.', color: 0x5fd8c8 }); break;
    }
    if (!consumed) { sound.deny(); return; }
    sound.pickup();
    this.hotbarCdUntil[slot] = this.time.now + (def.cooldown ?? 1000);
    item.qty--;
    if (item.qty <= 0) run.hotbar[slot] = null;
    bus.emit('inventory:changed');
    bus.emit('hotbar:used', { slot });
  }

  // ==================================================================
  // MINIMAP
  // ==================================================================
  private minimapBase?: Phaser.GameObjects.Image;
  private minimapScale = 1;
  private minimapOx = 0;
  private minimapOy = 0;

  /** Terrain is baked once into a canvas texture; only markers redraw per frame. */
  private buildMinimap(): void {
    const s = this.map.size;
    const scale = Math.min(120 / s, 2);
    this.minimapScale = scale;
    const w = Math.ceil(s * scale);
    const key = 'minimap-live';
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.createCanvas(key, w + 6, w + 6)!;
    const ctx = tex.getContext();
    ctx.fillStyle = 'rgba(7,6,13,0.7)';
    ctx.fillRect(0, 0, w + 6, w + 6);
    ctx.strokeStyle = '#3d3a66';
    ctx.strokeRect(0.5, 0.5, w + 5, w + 5);
    ctx.fillStyle = 'rgba(74,68,86,0.95)';
    for (let y = 0; y < s; y += 2) {
      for (let x = 0; x < s; x += 2) {
        const v = this.map.grid[idx(x, y, s)];
        if (v === T.FLOOR || v === T.SLOW || v === T.SHELTER || v === T.BRIDGE_H || v === T.BRIDGE_V) {
          ctx.fillRect(3 + x * scale, 3 + y * scale, scale * 2, scale * 2);
        }
      }
    }
    tex.refresh();
    const camW = this.scale.width / this.cameras.main.zoom;
    this.minimapOx = camW - w - 15;
    this.minimapOy = 12;
    this.minimapBase = this.add.image(this.minimapOx, this.minimapOy, key)
      .setOrigin(0).setScrollFactor(0).setDepth(979);
    this.minimap = this.add.graphics().setScrollFactor(0).setDepth(980);
  }

  private drawMinimap(): void {
    const g = this.minimap!;
    g.clear();
    this.minimapBase?.setVisible(this.minimapVisible);
    if (!this.minimapVisible) return;
    const scale = this.minimapScale;
    const ox = this.minimapOx + 3, oy = this.minimapOy + 3;
    const reveal = this.time.now < this.revealUntil;
    for (const i of this.interactables) {
      if (i.used) continue;
      const px = ox + (i.x / TILE_SIZE) * scale, py = oy + (i.y / TILE_SIZE) * scale;
      if (i.kind === 'waygate') { g.fillStyle(this.waygateOpen ? 0x5fd8c8 : 0x9a94b8, 1); g.fillRect(px - 2, py - 2, 4, 4); }
      else if (i.kind === 'pylon') { g.fillStyle(0x5fd8c8, 1); g.fillRect(px - 1.5, py - 1.5, 3, 3); }
      else if (reveal && (i.kind === 'shrine' || i.kind === 'chest' || i.kind === 'lore')) {
        g.fillStyle(0xf2c14e, 1); g.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
    }
    g.fillStyle(0xffffff, 1);
    g.fillRect(ox + (this.player.x / TILE_SIZE) * scale - 1.5, oy + (this.player.y / TILE_SIZE) * scale - 1.5, 3, 3);
  }

  // ==================================================================
  // UPDATE LOOP
  // ==================================================================
  update(time: number, delta: number): void {
    if (this.transitioning || !G.run) return;
    const dt = delta / 1000;

    this.player.update(time, delta);
    if (this.inputMap.justDown('interact')) this.tryInteract();
    for (let i = 0; i < 4; i++) if (this.inputMap.justDown(`hotbar${i + 1}` as 'hotbar1')) this.tryHotbar(i);

    // storm
    const sheltered = this.playerSheltered();
    const prevPhase = this.storm.phase;
    this.storm.update(delta, sheltered);
    if (this.storm.phase !== prevPhase) this.onStormPhaseChanged();
    this.updateStormEffects(dt, sheltered, time);

    // zones
    this.updateZones(time, dt);

    // decor reactivity: stoneblooms snap shut near the player or in storm warning
    if ((time | 0) % 6 === 0) this.updateDecorReactivity();

    // null pools drain glow
    const tileHere = this.layer.getTileAtWorldXY(this.player.x, this.player.y);
    if (tileHere?.index === TILE.NULLPOOL) {
      this.player.drainGlow(6 * dt);
      if (Math.random() < dt * 4) this.vfx.softPuff(this.player.x, this.player.y, 0xe25555, 1);
    }

    // boss death check → open gate
    if (this.boss && this.boss.aiState === 'dead' && !this.waygateOpen) {
      G.run.bossesKilled++;
      G.meta.stats.bossKills++;
      bus.emit('boss:killed', { bossId: this.boss.bossDef.id });
      if (!G.meta.bestiary.includes(this.boss.bossDef.id)) {
        G.meta.bestiary.push(this.boss.bossDef.id);
        G.run.firstsThisRun++;
      }
      // guaranteed rare reward
      const item = generateItem(this.rng, G.run.level + 2);
      const pk = this.pickups.get() as Pickup | null;
      pk?.place('item', this.boss.x, this.boss.y, { item });
      this.boss = null;
      this.openWaygate();
    }

    this.drawMinimap();

    // cloud drift
    if (this.cloudLayer) {
      this.cloudLayer.tilePositionX += dt * (6 + this.storm.intensity * 60);
      this.cloudLayer.tilePositionY += dt * 2;
    }

    // autosave vitals every 10s
    this.autosaveTimer += delta;
    if (this.autosaveTimer > 10_000) {
      this.autosaveTimer = 0;
      G.run.hp = this.player.hp;
      G.run.glow = this.player.glow;
      G.save();
    }
    G.meta.stats.playMs += delta;
  }

  private bloomSprites: Phaser.GameObjects.Sprite[] = [];

  private updateDecorReactivity(): void {
    for (const s of this.bloomSprites) {
      if (!s.active) continue;
      const near = Phaser.Math.Distance.Between(s.x, s.y, this.player.x, this.player.y) < 42;
      const closed = near || this.storm.phase !== 'calm';
      const want = closed ? 'stonebloom-closed' : 'stonebloom-open';
      if (s.texture.key !== want) s.setTexture(want);
    }
  }

  private onStormPhaseChanged(): void {
    const phase = this.storm.phase;
    if (phase === 'warning') {
      bus.emit('toast', { text: this.storm.isNull ? 'The light is going out of the air.' : 'The horizon darkens. The Worldstorm comes.', color: 0xf2c14e });
      sound.setStormWind(0.4);
      this.windEmitter = this.add.particles(0, 0, 'p-streak', {
        lifespan: 900, quantity: 2, frequency: 70,
        speedX: { min: -420, max: -300 }, speedY: { min: 30, max: 80 },
        alpha: { start: 0.25, end: 0 }, rotate: 78,
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-500, -400, 1300, 800) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
        follow: this.player,
        tint: this.storm.isNull ? 0x554a60 : 0x8aa8c8,
      }).setDepth(710);
    } else if (phase === 'storm') {
      sound.setStormWind(this.storm.isNull ? 0.5 : 1);
      sound.thunder();
      bus.emit('toast', { text: this.storm.isNull ? 'The Nullstorm. Hold something bright.' : 'The Worldstorm breaks over you.', color: 0xe25555 });
      this.rainEmitter = this.add.particles(0, 0, 'p-streak', {
        lifespan: 700, quantity: this.storm.isNull ? 2 : 6, frequency: 24,
        speedY: { min: 520, max: 680 }, speedX: { min: -160, max: -100 },
        alpha: { start: this.storm.isNull ? 0.2 : 0.5, end: 0 }, rotate: -12,
        scaleY: { min: 0.7, max: 1.3 },
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-560, -420, 1400, 500) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
        follow: this.player,
        tint: this.storm.isNull ? 0x40364a : 0x9ab8d8,
      }).setDepth(720);
      // ground shards ignite (worldstorm only)
      if (!this.storm.isNull) {
        this.pickups.getChildren().forEach((p) => (p as Pickup).stormIgnite());
        const run = G.run!;
        if (run.shardsDun > 0) {
          run.shardsLit += run.shardsDun;
          run.shardsDun = 0;
          bus.emit('toast', { text: 'Your shards drink the storm — all lit!', color: 0x5fd8c8 });
          bus.emit('shards:changed', { dun: 0, lit: Math.floor(run.shardsLit) });
        }
      }
    } else {
      // passing → calm
      sound.setStormWind(0);
      this.windEmitter?.destroy(); this.windEmitter = undefined;
      this.rainEmitter?.destroy(); this.rainEmitter = undefined;
      bus.emit('toast', { text: 'The storm passes. The land exhales.', color: 0x9a94b8 });
      this.checkOrderUnlocks();
    }
    bus.emit('storm:phase', { phase: phase === 'calm' ? 'passing' : phase });
  }

  private updateStormEffects(dt: number, sheltered: boolean, time: number): void {
    // ambient light dims through warning into storm
    const warnP = this.storm.phase === 'warning' ? 1 - this.storm.left / 30_000 : this.storm.phase === 'storm' ? 1 : 0;
    if (warnP > 0 || this.storm.intensity > 0) {
      const dim = 0.4 * Math.max(warnP * 0.5, this.storm.intensity);
      const c = Phaser.Display.Color.IntegerToColor(this.baseAmbient);
      const target = Phaser.Display.Color.GetColor(
        Math.round(c.red * (1 - dim)), Math.round(c.green * (1 - dim)), Math.round(c.blue * (1 - dim * 0.7)),
      );
      this.lights.setAmbientColor(target);
    }

    if (!this.storm.isStorming()) return;

    // damage/regen tick
    if (!sheltered) {
      if (G.modifiers.has('stormHeal') && !this.storm.isNull) {
        this.player.heal(G.modifiers.flag('stormHeal') * dt, true);
      } else {
        const dps = this.storm.dps() * (this.storm.isNull ? 1.4 : 1);
        if (dps > 0) {
          this.stormDamageAcc = (this.stormDamageAcc ?? 0) + dps * dt;
          if (this.stormDamageAcc >= 3) {
            const d = Math.floor(this.stormDamageAcc);
            this.stormDamageAcc -= d;
            this.player.takeDamage(d, this.storm.isNull ? 'the Nullstorm' : 'the Worldstorm');
          }
        }
      }
      // glow: worldstorm feeds it, nullstorm drains it
      if (this.storm.isNull) this.player.drainGlow(4 * dt);
      else this.player.gainGlow(9 * dt * this.storm.intensity);
    }

    // lightning
    this.lightningTimer -= dt * 1000;
    if (this.lightningTimer <= 0 && !this.storm.isNull) {
      this.lightningTimer = 1800 + this.rng.range(0, 3400);
      const lx = this.player.x + this.rng.range(-360, 360);
      const ly = this.player.y + this.rng.range(-240, 240);
      this.vfx.lightning(lx, ly);
      this.vfx.flash(0xf2ee8a, 90);
      sound.thunder();
      for (const obj of this.enemies.getChildren()) {
        const e = obj as Enemy;
        if (e.active && Phaser.Math.Distance.Between(lx, ly, e.x, e.y) < 60) {
          this.combat.damageEnemy(e, 25, { noHooks: true });
        }
      }
    }

    // nullstorm spawns hollowed near the player
    if (this.storm.isNull && Math.floor(time / 4000) !== Math.floor((time - dt * 1000) / 4000)) {
      if (this.enemies.countActive(true) < 30) {
        const a = this.rng.range(0, Math.PI * 2);
        const sx = this.player.x + Math.cos(a) * 300, sy = this.player.y + Math.sin(a) * 300;
        if (!this.isBlockedAt(sx, sy)) this.spawnEnemy(ENEMIES.nullspawn, sx, sy, null);
      }
    }
  }
  private stormDamageAcc = 0;

  private updateZones(time: number, dt: number): void {
    this.zoneGfx.clear();
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (time > z.until) { this.zones.splice(i, 1); continue; }
      const lifeP = (z.until - time) / 4000;
      if (z.kind === 'ember') {
        this.zoneGfx.fillStyle(0xf28b4e, 0.16 + 0.1 * Math.sin(time / 90));
        this.zoneGfx.fillCircle(z.x, z.y, z.r);
        this.zoneGfx.lineStyle(1, 0xf28b4e, 0.5 * Math.min(1, lifeP + 0.3));
        this.zoneGfx.strokeCircle(z.x, z.y, z.r);
        for (const obj of this.enemies.getChildren()) {
          const e = obj as Enemy;
          if (e.active && Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) < z.r + 8) {
            this.combat.applyBurn(e, z.power, 1500);
          }
        }
      } else if (z.kind === 'bloom') {
        this.zoneGfx.fillStyle(0x8fd457, 0.14);
        this.zoneGfx.fillCircle(z.x, z.y, z.r);
        this.zoneGfx.lineStyle(1, 0x8fd457, 0.5);
        this.zoneGfx.strokeCircle(z.x, z.y, z.r);
        if (Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y) < z.r) {
          this.player.heal(z.power * dt, true);
        }
        for (const obj of this.enemies.getChildren()) {
          const e = obj as Enemy;
          if (e.active && (e.def.id.startsWith('hollow') || e.def.id.startsWith('null')) &&
            Phaser.Math.Distance.Between(z.x, z.y, e.x, e.y) < z.r) {
            this.combat.dotTick(e, z.power * dt);
          }
        }
      } else if (z.kind === 'slip' && z.x2 !== undefined && z.y2 !== undefined) {
        this.zoneGfx.lineStyle(4, 0x5fd8c8, 0.25);
        this.zoneGfx.lineBetween(z.x, z.y, z.x2, z.y2);
        // player crossing gets a speed kick via windborne-style buff — cheap approximation
        const px = this.player.x, py = this.player.y;
        const dx = z.x2 - z.x, dy = z.y2 - z.y;
        const len2 = dx * dx + dy * dy || 1;
        const t = Phaser.Math.Clamp(((px - z.x) * dx + (py - z.y) * dy) / len2, 0, 1);
        if (Phaser.Math.Distance.Between(px, py, z.x + dx * t, z.y + dy * t) < z.r) {
          (this.player.body as Phaser.Physics.Arcade.Body).velocity.scale(1.02);
        }
      }
    }
  }
}
