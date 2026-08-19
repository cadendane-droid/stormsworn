import Phaser from 'phaser';
import { Enemy } from './Enemy';
import type { BossDef, EnemyDef } from '../types';
import type { GameScene } from '../scenes/GameScene';
import { ENEMIES } from '../data/enemies';
import { bus } from '../core/events';

/** Bespoke multi-phase bosses. Reuses Enemy plumbing (hp/status/damage intake). */
export class Boss extends Enemy {
  declare scene: GameScene;
  bossDef!: BossDef;
  private attackTimer = 0;
  private specialTimer = 0;
  private charging = false;
  private chargeDir = new Phaser.Math.Vector2();
  private stunnedUntil = 0;
  private ringShrink = 0;
  private mirrorOrder = '';

  spawnBoss(def: BossDef, x: number, y: number, level: number): void {
    this.bossDef = def;
    const pseudo: EnemyDef = {
      id: def.id, name: def.name, tex: def.tex, biomes: [def.biome],
      hp: def.hp, damage: def.damage, speed: def.speed,
      aggroRange: 40, attackRange: 60, windupMs: 600, recoverMs: 600,
      attackKind: 'melee', xp: def.xp, packMin: 1, packMax: 1, weight: 0, minLevel: 1,
      bestiary: def.bestiary, scale: 1,
    };
    this.spawn(pseudo, x, y, level, null);
    this.isBoss = true;
    const tierMult = 1 + this.scene.cycleTier() * 0.6;
    this.maxHp = Math.round(def.hp * (1 + 0.1 * level) * tierMult);
    this.hp = this.maxHp;
    this.dmg = Math.round(def.damage * (1 + 0.06 * level) * tierMult);
    this.setScale(1.4);
    this.body!.setSize(40, 36);
    this.aiState = 'chase';
    this.attackTimer = 2000;
    this.specialTimer = 6000;
    this.mirrorOrder = this.scene.rng.pick(['galewarden', 'emberbinder', 'verdant', 'duskweaver']);
    this.play(`${def.tex}-move`);
    this.scene.sound2.bossRoar();
    bus.emit('toast', { text: `${def.name} — ${def.title}`, color: 0xe25555 });
  }

  preUpdate(time: number, delta: number): void {
    // bypass Enemy FSM entirely — run the base sprite update then the boss brain
    (Phaser.Physics.Arcade.Sprite.prototype as unknown as { preUpdate(t: number, d: number): void }).preUpdate.call(this, time, delta);
    if (this.aiState === 'dead' || !this.active) return;
    const scene = this.scene;
    const player = scene.player;
    const dt = delta / 1000;
    this.setDepth(this.y);

    // shared status ticks
    if (this.burnLeft > 0) { this.burnLeft -= delta; scene.combat.dotTick(this, this.burnDps * dt); }
    if (this.slowLeft > 0) this.slowLeft -= delta;
    if (this.vulnLeft > 0) this.vulnLeft -= delta;
    if (player.dead) { this.setVelocity(0, 0); return; }

    if (time < this.stunnedUntil) {
      this.setVelocity(0, 0);
      this.setTint(0x88ccff);
      this.vulnLeft = 200; this.vulnPct = 1.0; // underbelly exposed
      return;
    }
    this.clearTint();

    this.attackTimer -= delta;
    this.specialTimer -= delta;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const a = Math.atan2(player.y - this.y, player.x - this.x);

    switch (this.bossDef.id) {
      case 'behemoth': this.behemothBrain(time, delta, dist, a); break;
      case 'verdantsorrow': this.sorrowBrain(time, delta, dist, a); break;
      case 'wardenshade': this.shadeBrain(time, delta, dist, a); break;
      case 'nullmaw': this.nullmawBrain(time, delta, dist, a); break;
    }
    this.setFlipX(player.x < this.x);
  }

  // ---------------- The Chasm Behemoth ----------------
  private behemothBrain(time: number, delta: number, dist: number, a: number): void {
    const scene = this.scene;
    if (this.charging) {
      this.setVelocity(this.chargeDir.x * this.speedNow * 4, this.chargeDir.y * this.speedNow * 4);
      if (dist < 46) { scene.combat.hitPlayer(this.dmg, this.bossDef.name, ); }
      if (scene.isBlockedAt(this.x + this.chargeDir.x * 34, this.y + this.chargeDir.y * 34)) {
        this.charging = false;
        this.stunnedUntil = time + 2400;
        scene.vfx.shake(0.012, 300);
        scene.vfx.burst(this.x, this.y, 0xc8b790, 24, 180);
        scene.sound2.thunder();
        // crack floor tiles behind the impact
        for (let i = 0; i < 3; i++) {
          scene.crackTile(this.x + scene.rng.range(-70, 70), this.y + scene.rng.range(-70, 70));
        }
      }
      return;
    }
    if (this.attackTimer <= 0 && dist < 500) {
      this.attackTimer = 4200;
      // telegraph then charge
      const g = scene.add.graphics().setDepth(40);
      g.lineStyle(4, 0xe25555, 0.6);
      g.lineBetween(this.x, this.y, this.x + Math.cos(a) * 420, this.y + Math.sin(a) * 420);
      scene.tweens.add({ targets: g, alpha: 0.2, duration: 700, onComplete: () => g.destroy() });
      this.chargeDir.set(Math.cos(a), Math.sin(a));
      scene.time.delayedCall(750, () => { if (this.active && this.aiState !== 'dead') this.charging = true; });
      this.setVelocity(0, 0);
    } else {
      this.setVelocity(Math.cos(a) * this.speedNow * 0.8, Math.sin(a) * this.speedNow * 0.8);
      if (dist < 52 && this.specialTimer <= 0) {
        this.specialTimer = 2500;
        scene.vfx.slash(this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 30, a, 0xe25555, 1.2);
        scene.combat.hitPlayer(Math.round(this.dmg * 0.8), this.bossDef.name);
      }
    }
  }

  // ---------------- The Verdant Sorrow ----------------
  private sorrowBrain(time: number, delta: number, dist: number, a: number): void {
    const scene = this.scene;
    void time;
    this.setVelocity(Math.cos(a) * this.speedNow * 0.6, Math.sin(a) * this.speedNow * 0.6);
    if (this.attackTimer <= 0) {
      this.attackTimer = 3000;
      // vine volley: 3 projectiles fanned
      for (const off of [-0.35, 0, 0.35]) {
        scene.spawnHostileProjectile(this.x, this.y, a + off, 'p-bolt', Math.round(this.dmg * 0.6), 220);
      }
    }
    if (this.specialTimer <= 0) {
      this.specialTimer = 9000;
      // healing blooms the player can steal
      for (let i = 0; i < 2; i++) {
        scene.addStealableBloom(this.x + scene.rng.range(-150, 150), this.y + scene.rng.range(-150, 150), this);
      }
      // summon snapjaws (capped)
      if (scene.enemies.countActive(true) < 8) {
        scene.spawnEnemy(ENEMIES.snapjaw, this.x + 40, this.y, null);
        scene.spawnEnemy(ENEMIES.snapjaw, this.x - 40, this.y, null);
      }
      scene.vfx.ring(this.x, this.y, 0x8fd457, 3, 600);
    }
    if (dist < 60 && this.attackTimer < 2500 && this.attackTimer > 2300) {
      scene.combat.hitPlayer(this.dmg, this.bossDef.name);
    }
  }

  // ---------------- The Warden-Shade (mirrors an order) ----------------
  private shadeBrain(time: number, delta: number, dist: number, a: number): void {
    const scene = this.scene;
    const enraged = this.hp / this.maxHp < 0.4;
    const speed = this.speedNow * (enraged ? 1.5 : 1);
    if (this.attackTimer <= 0) {
      if (this.mirrorOrder === 'duskweaver' || dist > 150) {
        this.attackTimer = enraged ? 1400 : 2000;
        scene.spawnHostileProjectile(this.x, this.y, a, 'p-bolt', Math.round(this.dmg * 0.7), 300);
      } else {
        this.attackTimer = enraged ? 1600 : 2400;
        // dash-strike like a Galewarden
        this.setVelocity(Math.cos(a) * speed * 3.4, Math.sin(a) * speed * 3.4);
        scene.time.delayedCall(260, () => {
          if (!this.active) return;
          this.setVelocity(0, 0);
          const d2 = Phaser.Math.Distance.Between(this.x, this.y, scene.player.x, scene.player.y);
          const a2 = Math.atan2(scene.player.y - this.y, scene.player.x - this.x);
          scene.vfx.slash(this.x + Math.cos(a2) * 24, this.y + Math.sin(a2) * 24, a2, 0xf2c14e, 1);
          if (d2 < 70) scene.combat.hitPlayer(this.dmg, this.bossDef.name);
        });
      }
    } else {
      this.setVelocity(Math.cos(a) * speed * 0.9, Math.sin(a) * speed * 0.9);
    }
    if (this.specialTimer <= 0) {
      this.specialTimer = 7000;
      // echo nova
      scene.vfx.ring(this.x, this.y, 0xf2c14e, 2.8, 500);
      scene.time.delayedCall(480, () => {
        if (!this.active) return;
        if (Phaser.Math.Distance.Between(this.x, this.y, scene.player.x, scene.player.y) < 130) {
          scene.combat.hitPlayer(Math.round(this.dmg * 0.9), 'the echo nova');
        }
      });
    }
  }

  // ---------------- The Mouth of the Null ----------------
  private nullmawBrain(time: number, delta: number, dist: number, a: number): void {
    const scene = this.scene;
    this.setVelocity(Math.cos(a) * this.speedNow * 0.5, Math.sin(a) * this.speedNow * 0.5);
    if (this.attackTimer <= 0) {
      this.attackTimer = 2600;
      // radial volley
      const n = 8;
      for (let i = 0; i < n; i++) {
        scene.spawnHostileProjectile(this.x, this.y, (i / n) * Math.PI * 2 + this.ringShrink * 0.3, 'p-bolt', Math.round(this.dmg * 0.55), 170);
      }
    }
    if (this.specialTimer <= 0) {
      this.specialTimer = 10_000;
      this.ringShrink++;
      scene.shrinkArena(this.ringShrink);
      scene.vfx.flash(0x1c0f26, 300);
      bus.emit('toast', { text: 'The arena is being unmade.', color: 0xe25555 });
      // glow drain pulse
      scene.player.drainGlow(15);
    }
    if (dist < 54) scene.combat.hitPlayer(Math.round(this.dmg * delta / 400), this.bossDef.name);
  }
}
