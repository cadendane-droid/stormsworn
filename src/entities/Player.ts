import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from './Enemy';
import { G } from '../core/state';
import { bus } from '../core/events';
import { ORDERS } from '../data/orders';

interface Decoy { img: Phaser.GameObjects.Sprite; bornAt: number }

/** The bonded Sworn — movement, dodge, glow, combos, and all order abilities. */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare scene: GameScene;

  hp = 100;
  glow = 30;
  stamina = 3;
  dead = false;
  veiled = false;
  nextAttackCrit = false;
  wardCharges = 0;
  secondWindUsed = false;

  private iframesUntil = 0;
  private dodgingUntil = 0;
  private dodgeDir = new Phaser.Math.Vector2(1, 0);
  private windborneUntil = 0;
  private attackAnimUntil = 0;
  private attackCdUntil = 0;
  private comboIndex = 0;
  private comboResetAt = 0;
  private ability1CdUntil = 0;
  private ability2CdUntil = 0;
  private veilUntil = 0;
  private vanishCdUntil = 0;
  private armorBuffUntil = 0;
  armorBuffAmount = 0;
  private emberwakeStacks = 0;
  private bloomtideArmed = false;
  private decoys: Decoy[] = [];
  private drawingUntil = 0;
  private staminaAcc = 0;
  private facing: 'down' | 'up' | 'side' = 'down';
  private glowAura!: Phaser.GameObjects.Image;
  private light!: Phaser.GameObjects.Light;

  get orderId() { return G.run!.orderId; }
  get order() { return ORDERS[this.orderId]; }
  get vowblade() { return (G.run?.vowTier ?? 1) >= 3; }

  init(): void {
    const stats = this.scene.playerStats();
    this.hp = G.run!.hp < 0 ? stats.maxHealth : Math.min(G.run!.hp, stats.maxHealth);
    this.glow = Math.min(G.run!.glow, stats.maxGlow);
    this.stamina = stats.maxStamina;
    this.dead = false;
    this.secondWindUsed = false;
    this.setTexture(`player-${this.orderId}`, 0);
    this.setDepth(this.y);
    this.body!.setSize(14, 14);
    (this.body as Phaser.Physics.Arcade.Body).setOffset(9, 14);
    this.setCollideWorldBounds(true);
    this.glowAura = this.scene.add.image(this.x, this.y, 'p-soft')
      .setScale(1.4).setTint(this.order.tint).setAlpha(0.18).setBlendMode(Phaser.BlendModes.ADD).setDepth(20);
    this.light = this.scene.lights.addLight(this.x, this.y, 220, this.order.tint, 1.1);
    this.emitAll();
  }

  emitAll(): void {
    const stats = this.scene.playerStats();
    bus.emit('hp:changed', { hp: this.hp, max: stats.maxHealth });
    bus.emit('glow:changed', { glow: this.glow, max: stats.maxGlow });
    bus.emit('stamina:changed', { stamina: this.stamina, max: stats.maxStamina });
  }

  // ==================================================================
  update(time: number, delta: number): void {
    if (this.dead) return;
    const scene = this.scene;
    const input = scene.inputMap;
    const stats = scene.playerStats();
    const dt = delta / 1000;

    this.setDepth(this.y);
    this.glowAura.setPosition(this.x, this.y + 4);
    this.glowAura.setAlpha(0.1 + 0.25 * (this.glow / stats.maxGlow));
    this.light.setPosition(this.x, this.y);
    this.light.setIntensity(0.7 + 0.8 * (this.glow / stats.maxGlow) + (this.vowblade ? 0.3 : 0));

    // stamina regen
    if (this.stamina < stats.maxStamina) {
      this.staminaAcc += dt;
      if (this.staminaAcc >= 1) {
        this.staminaAcc -= 1;
        this.stamina = Math.min(stats.maxStamina, this.stamina + 1);
        bus.emit('stamina:changed', { stamina: this.stamina, max: stats.maxStamina });
      }
    }

    // glow trickle heal
    const threshold = G.modifiers.flag('trickleLow') > 0 ? G.modifiers.flag('trickleLow') : 0.5;
    if (this.glow / stats.maxGlow >= threshold && this.hp < stats.maxHealth) {
      const rate = 2 * (G.modifiers.flag('trickleFast') || 1);
      this.heal(rate * dt, true);
      this.spendGlow(1.2 * dt, true);
    }

    // veil expiry
    if (this.veiled && time > this.veilUntil) {
      this.veiled = false;
      this.setAlpha(1);
    }
    if (time > this.armorBuffUntil) this.armorBuffAmount = 0;

    // decoy auto-detonation
    for (const d of [...this.decoys]) {
      if (time - d.bornAt > 3000) this.detonateDecoy(d);
    }

    // ---------------- movement ----------------
    const move = input.moveVector();
    let speed = stats.moveSpeed;
    const dodging = time < this.dodgingUntil;
    const attacking = time < this.attackAnimUntil;
    if (attacking && this.orderId !== 'verdant') speed *= 0.45;
    if (time < this.windborneUntil) speed *= 1.15;
    const tileMod = scene.terrainSpeedMult(this.x, this.y);
    speed *= tileMod;
    if (scene.storm.isStorming() && G.modifiers.has('stormDancer')) speed *= 1 + G.modifiers.flag('stormDancer');
    if (scene.playerInOwnEmber() && G.modifiers.has('ashwalk')) speed *= 1.25;

    if (dodging) {
      const dodgeSpeed = 430 * (1 + G.modifiers.flag('dodgeDist'));
      this.setVelocity(this.dodgeDir.x * dodgeSpeed, this.dodgeDir.y * dodgeSpeed);
    } else {
      this.setVelocity(move.x * speed, move.y * speed);
      // storm pushback
      const push = scene.storm.pushVector();
      (this.body as Phaser.Physics.Arcade.Body).velocity.x += push.x;
      (this.body as Phaser.Physics.Arcade.Body).velocity.y += push.y;
    }

    // ---------------- facing & animation ----------------
    const aim = input.aimWorld(scene.cameras.main);
    const aimAngle = Math.atan2(aim.y - this.y, aim.x - this.x);
    const absA = Math.abs(aimAngle);
    if (absA < Math.PI / 3) { this.facing = 'side'; this.setFlipX(false); }
    else if (absA > (2 * Math.PI) / 3) { this.facing = 'side'; this.setFlipX(true); }
    else if (aimAngle > 0) { this.facing = 'down'; this.setFlipX(false); }
    else { this.facing = 'up'; this.setFlipX(false); }

    if (!attacking && !dodging) {
      const animKey = `player-${this.orderId}-${move.lengthSq() > 0 ? 'walk' : 'idle'}-${this.facing}`;
      if (this.anims.currentAnim?.key !== animKey) this.play(animKey, true);
    } else if (dodging) {
      this.setFrame((this.facing === 'down' ? 0 : this.facing === 'up' ? 1 : 2) * 10 + 9);
    }

    // ---------------- actions ----------------
    if (input.justDown('dodge')) this.tryDodge(move, time);
    if (input.isDown('attack')) this.tryAttack(time, aimAngle);
    if (input.isDown('ability1')) this.tryAbility(1, time, aim, aimAngle);
    if (input.justDown('ability2')) this.tryAbility(2, time, aim, aimAngle);

    // draw glow (hold E away from interactables)
    if (input.isDown('interact') && !scene.nearInteractable() && G.run!.shardsLit > 0 && this.glow < stats.maxGlow - 1) {
      const drawRate = 26 * (1 + G.modifiers.flag('drawSpeed') / 100);
      if (time > this.drawingUntil) {
        this.drawingUntil = time + 150;
        const gain = Math.min(drawRate * 0.15 * (1 + G.modifiers.flag('glowGain')), G.run!.shardsLit * 4);
        const shardsUsed = Math.ceil(gain / 8) * 0; // shards convert continuously below
        void shardsUsed;
        G.run!.shardsLit = Math.max(0, G.run!.shardsLit - drawRate * 0.15 / 6);
        this.gainGlow(gain);
        scene.vfx.softPuff(this.x + Phaser.Math.Between(-8, 8), this.y - 10, 0x5fd8c8, 1);
        bus.emit('shards:changed', { dun: Math.floor(G.run!.shardsDun), lit: Math.floor(G.run!.shardsLit) });
      }
    }
  }

  // ==================================================================
  private tryDodge(move: Phaser.Math.Vector2, time: number): void {
    if (time < this.dodgingUntil + 120) return;
    const costPct = Math.max(0, 1 - (G.modifiers.flag('dodgeCost') / 100));
    const cost = 1 * costPct;
    if (this.stamina < cost) return;
    this.stamina -= cost;
    const stats = this.scene.playerStats();
    bus.emit('stamina:changed', { stamina: this.stamina, max: stats.maxStamina });
    this.dodgeDir = move.lengthSq() > 0 ? move.clone() : new Phaser.Math.Vector2(this.flipX ? -1 : 1, 0);
    this.dodgingUntil = time + 250;
    this.iframesUntil = Math.max(this.iframesUntil, time + 250);
    this.windborneUntil = this.orderId === 'galewarden' ? time + 3000 : 0;
    this.scene.vfx.softPuff(this.x, this.y + 8, 0xffffff, 5);
    bus.emit('player:dodge');
    if (G.modifiers.has('dodgeCrit')) this.nextAttackCrit = true;
    const wave = G.modifiers.flag('dodgeWave');
    if (wave > 0) {
      this.scene.vfx.ring(this.x, this.y, 0x5fd8c8, 1.8, 260);
      this.scene.combat.meleeSweep(this.x, this.y, 0, 70, Math.PI * 2.2, wave * (1 + G.modifiers.flag('dashDamage')), { noHooks: true, knockback: 160 });
    }
    if (G.modifiers.has('dodgeDecoy')) this.placeDecoy(this.x, this.y);
  }

  private tryAttack(time: number, aimAngle: number): void {
    if (time < this.attackCdUntil) return;
    const scene = this.scene;
    if (time > this.comboResetAt) this.comboIndex = 0;
    const step = this.order.combo[this.comboIndex];
    const finisher = this.comboIndex === this.order.combo.length - 1;
    this.comboIndex = (this.comboIndex + 1) % this.order.combo.length;
    this.comboResetAt = time + 900;
    this.attackCdUntil = time + step.speedMs;
    this.attackAnimUntil = time + Math.min(step.speedMs, 300);
    this.play(`player-${this.orderId}-atk-${this.facing}`, true);

    const wasVeiled = this.veiled;
    if (this.veiled) { this.veiled = false; this.setAlpha(1); }

    if (this.order.ranged) {
      const dmg = step.damage * (this.vowblade ? 1 : 1); // vowblade dmg handled by modifiers
      scene.spawnFriendlyProjectile(this.x, this.y - 6, aimAngle, 'p-bolt', dmg, 380 * (1 + G.modifiers.flag('boltSpeed')), {
        pierce: (this.vowblade ? 1 : 0) + G.modifiers.flag('pierce'),
        tint: this.order.tint,
        fromStealth: wasVeiled,
      });
      scene.vfx.softPuff(this.x + Math.cos(aimAngle) * 14, this.y + Math.sin(aimAngle) * 14, this.order.tint, 2);
      scene.sound2.shoot();
    } else {
      const reach = step.range * (this.vowblade ? 1.15 : 1);
      const arc = step.arc * (this.vowblade ? 1.2 : 1);
      scene.vfx.slash(this.x + Math.cos(aimAngle) * 12, this.y + Math.sin(aimAngle) * 12 - 4, aimAngle,
        this.vowblade ? 0xf2c14e : this.order.tint, finisher ? 1.1 : 0.8);
      const hits = scene.combat.meleeSweep(this.x, this.y, aimAngle, reach, arc, step.damage, { forcedCrit: wasVeiled ? true : undefined });
      if (hits.length > 0) {
        scene.sound2.hit();
        scene.vfx.shake(0.002, 50);
        // emberwake pools
        if (this.emberwakeStacks > 0) {
          this.emberwakeStacks--;
          for (const h of hits.slice(0, 1)) scene.addEmberZone(h.x, h.y, 38, 10, 3500);
        }
        // bloomtide seed
        if (this.bloomtideArmed) {
          this.bloomtideArmed = false;
          const h = hits[0];
          scene.addBloomZone(h.x, h.y, 55, 5000 * (G.modifiers.flag('bloomLong') || 1));
        }
      } else {
        scene.sound2.whiff();
      }
      // finisher crescent
      if (finisher && (G.modifiers.has('finisherCrescent') || (this.vowblade && this.orderId === 'galewarden'))) {
        scene.spawnFriendlyProjectile(this.x, this.y - 4, aimAngle, 'p-crescent', G.modifiers.flag('finisherCrescent') || 14, 340, { pierce: 2, tint: 0x5fd8c8 });
      }
    }
  }

  private tryAbility(which: 1 | 2, time: number, aim: Phaser.Math.Vector2, aimAngle: number): void {
    const scene = this.scene;
    const def = which === 1 ? this.order.ability1 : this.order.ability2;
    const cdUntil = which === 1 ? this.ability1CdUntil : this.ability2CdUntil;
    if (time < cdUntil) return;
    let cost = def.glowCost;
    if (def.id === 'unmake') cost -= G.modifiers.flag('cheapUnmake');
    if (def.id === 'veil') cost -= G.modifiers.flag('cheapVeil');
    const free = G.modifiers.flag('freeCast') > 0 && scene.rng.chance(G.modifiers.flag('freeCast'));
    if (!free && this.glow < cost) { scene.sound2.deny(); return; }
    if (!free) this.spendGlow(cost);
    const setCd = (ms: number) => { if (which === 1) this.ability1CdUntil = time + ms; else this.ability2CdUntil = time + ms; };
    setCd(def.cooldown);
    bus.emit('hotbar:used', { slot: -which }); // HUD ability cooldown ping
    scene.sound2.cast();

    switch (def.id) {
      case 'galedash': {
        const dist = 130;
        const dashDmgMult = 1 + G.modifiers.flag('dashDamage');
        const from = new Phaser.Math.Vector2(this.x, this.y);
        this.iframesUntil = Math.max(this.iframesUntil, time + 260);
        // damage along the path
        for (const obj of scene.enemies.getChildren()) {
          const e = obj as Enemy;
          if (!e.active) continue;
          const dx = e.x - from.x, dy = e.y - from.y;
          const t = Phaser.Math.Clamp((dx * Math.cos(aimAngle) + dy * Math.sin(aimAngle)) / dist, 0, 1);
          const px = from.x + Math.cos(aimAngle) * dist * t, py = from.y + Math.sin(aimAngle) * dist * t;
          if (Phaser.Math.Distance.Between(e.x, e.y, px, py) < 34) {
            scene.combat.damageEnemy(e, 15 * dashDmgMult, { knockback: 100, sourceX: this.x, sourceY: this.y });
          }
        }
        // move (blocked by walls — step in increments)
        const step = 16;
        let nx = this.x, ny = this.y;
        for (let s = 0; s < dist; s += step) {
          const tx = nx + Math.cos(aimAngle) * step, ty = ny + Math.sin(aimAngle) * step;
          if (scene.isBlockedAt(tx, ty)) break;
          nx = tx; ny = ty;
        }
        scene.vfx.softPuff(this.x, this.y, 0x5fd8c8, 6);
        this.setPosition(nx, ny);
        scene.vfx.softPuff(this.x, this.y, 0x5fd8c8, 6);
        scene.vfx.shake(0.003, 60);
        if (G.modifiers.has('dashTrail')) scene.addSlipstream(from.x, from.y, nx, ny);
        this.windborneUntil = time + 1200;
        break;
      }
      case 'updraft': {
        scene.vfx.ring(this.x, this.y, 0x5fd8c8, 2.6, 420);
        scene.vfx.shake(0.005, 120);
        for (const obj of scene.enemies.getChildren()) {
          const e = obj as Enemy;
          if (!e.active || Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y) > 120) continue;
          scene.combat.damageEnemy(e, 10, { knockback: 340, sourceX: this.x, sourceY: this.y });
          e.slowLeft = 2200; e.slowPct = 0.5;
          if (G.modifiers.flag('updraftVuln') > 0) { e.vulnLeft = 4000; e.vulnPct = G.modifiers.flag('updraftVuln'); }
        }
        break;
      }
      case 'emberwake': {
        this.emberwakeStacks = 3 + G.modifiers.flag('emberwakePlus');
        this.scene.vfx.softPuff(this.x, this.y - 8, 0xf28b4e, 8);
        break;
      }
      case 'unmake': {
        const target = aim.clone();
        const d = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
        if (d > 170) { target.x = this.x + (target.x - this.x) * (170 / d); target.y = this.y + (target.y - this.y) * (170 / d); }
        scene.vfx.burst(target.x, target.y, 0xf28b4e, 22, 150);
        scene.vfx.shake(0.006, 150);
        scene.destroyWalls(target.x, target.y, 1);
        for (const obj of scene.enemies.getChildren()) {
          const e = obj as Enemy;
          if (e.active && Phaser.Math.Distance.Between(target.x, target.y, e.x, e.y) < 60) {
            scene.combat.damageEnemy(e, 45, { sourceX: this.x, sourceY: this.y });
            scene.combat.applyBurn(e, 6, 3000);
          }
        }
        break;
      }
      case 'bloomtide': {
        this.bloomtideArmed = true;
        scene.vfx.softPuff(this.x, this.y - 8, 0x8fd457, 8);
        break;
      }
      case 'lashvine': {
        let best: Enemy | null = null; let bestScore = Infinity;
        for (const obj of scene.enemies.getChildren()) {
          const e = obj as Enemy;
          if (!e.active) continue;
          const d = Phaser.Math.Distance.Between(this.x, this.y, e.x, e.y);
          const angleOff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - this.y, e.x - this.x) - aimAngle));
          if (d < 300 && angleOff < 0.8 && d + angleOff * 100 < bestScore) { bestScore = d + angleOff * 100; best = e; }
        }
        if (best) {
          const g = scene.add.graphics().setDepth(870);
          g.lineStyle(3, 0x8fd457, 0.9);
          g.lineBetween(this.x, this.y, best.x, best.y);
          scene.tweens.add({ targets: g, alpha: 0, duration: 250, onComplete: () => g.destroy() });
          const e = best;
          scene.tweens.add({
            targets: e, x: this.x + Math.cos(aimAngle) * 40, y: this.y + Math.sin(aimAngle) * 40,
            duration: 180, ease: 'Cubic.easeIn',
          });
          scene.combat.damageEnemy(e, 8, {});
          if (G.modifiers.flag('vineShred') > 0) { e.vulnLeft = 5000; e.vulnPct = 0.25; }
        }
        break;
      }
      case 'duskstep': {
        const maxDecoys = 1 + G.modifiers.flag('twinDecoy');
        if (this.decoys.length >= 1) {
          const d = this.decoys[0];
          const dx = d.img.x, dy = d.img.y;
          d.img.setPosition(this.x, this.y);
          this.setPosition(dx, dy);
          this.detonateDecoy(d);
          scene.vfx.softPuff(this.x, this.y, 0xb07ee8, 8);
        } else {
          this.placeDecoy(this.x, this.y);
          if (maxDecoys > 1) this.placeDecoy(this.x + 24, this.y);
        }
        break;
      }
      case 'veil': {
        this.veiled = true;
        this.veilUntil = time + 2000;
        this.setAlpha(0.35);
        scene.vfx.softPuff(this.x, this.y, 0xb07ee8, 10);
        break;
      }
    }
  }

  private placeDecoy(x: number, y: number): void {
    const img = this.scene.add.sprite(x, y, `player-${this.orderId}`, 0)
      .setAlpha(0.55).setTint(0xb07ee8).setDepth(y);
    this.decoys.push({ img, bornAt: this.scene.time.now });
  }

  private detonateDecoy(d: Decoy): void {
    const i = this.decoys.indexOf(d);
    if (i >= 0) this.decoys.splice(i, 1);
    const { x, y } = d.img;
    d.img.destroy();
    this.scene.vfx.burst(x, y, 0xb07ee8, 16, 130);
    this.scene.vfx.ring(x, y, 0xb07ee8, 1.8, 300);
    this.scene.combat.meleeSweep(x, y, 0, 80, Math.PI * 2.2, 18, { noHooks: true, knockback: 140, sourceX: x, sourceY: y });
  }

  // ==================================================================
  takeDamage(amount: number, source: string, attacker?: Enemy): void {
    const time = this.scene.time.now;
    if (this.dead || this.veiled || time < this.iframesUntil) return;
    if (this.wardCharges > 0) {
      this.wardCharges--;
      this.scene.vfx.ring(this.x, this.y, 0xf2c14e, 1.6, 300);
      bus.emit('toast', { text: 'The charm holds.', color: 0xf2c14e });
      return;
    }
    const stats = this.scene.playerStats();
    const armor = stats.armor + this.armorBuffAmount + (G.modifiers.has('forgeHeart') && this.hp / stats.maxHealth < 0.5 ? 8 : 0);
    let dmg = Math.max(1, Math.round(amount * (100 / (100 + armor))));
    this.hp -= dmg;
    this.iframesUntil = time + 600;

    // hooks
    const hurtGlow = G.modifiers.flag('hurtGlow');
    if (hurtGlow > 0) this.gainGlow(hurtGlow);
    const thorns = G.modifiers.flag('thorns');
    if (thorns > 0 && attacker?.active) this.scene.combat.damageEnemy(attacker, thorns, { noHooks: true });
    if (G.modifiers.has('vanishOnHit') && time > this.vanishCdUntil) {
      this.vanishCdUntil = time + 8000;
      this.veiled = true; this.veilUntil = time + 1000;
      this.setAlpha(0.35);
    }

    this.scene.vfx.flashSprite(this, 0xff5555, 100);
    this.scene.vfx.shake(0.006, 130);
    this.scene.vfx.damageNumber(this.x, this.y - 20, dmg, '#e25555');
    this.scene.sound2.hurt();
    this.blink(time);
    bus.emit('player:hit', { amount: dmg, source });
    bus.emit('hp:changed', { hp: Math.max(0, this.hp), max: stats.maxHealth });

    if (this.hp <= 0) {
      if (G.modifiers.has('secondWind') && !this.secondWindUsed) {
        this.secondWindUsed = true;
        this.hp = 1;
        this.iframesUntil = time + 1500;
        this.scene.vfx.ring(this.x, this.y, 0x8fd457, 2.6, 500);
        bus.emit('toast', { text: 'Springback! You refuse the ending.', color: 0x8fd457 });
        bus.emit('hp:changed', { hp: this.hp, max: stats.maxHealth });
        return;
      }
      this.die(source);
    }
  }

  private blink(time: number): void {
    void time;
    this.scene.tweens.add({ targets: this, alpha: { from: 0.35, to: 1 }, duration: 120, repeat: 4 });
  }

  private die(source: string): void {
    this.dead = true;
    this.setVelocity(0, 0);
    bus.emit('player:died');
    this.scene.onPlayerDied(source);
  }

  heal(amount: number, quiet = false): void {
    if (this.dead) return;
    const stats = this.scene.playerStats();
    const before = this.hp;
    this.hp = Math.min(stats.maxHealth, this.hp + amount);
    if (!quiet && this.hp > before) {
      this.scene.vfx.softPuff(this.x, this.y - 10, 0x8fd457, 4);
      bus.emit('player:healed', { amount: this.hp - before });
    }
    bus.emit('hp:changed', { hp: this.hp, max: stats.maxHealth });
  }

  gainGlow(amount: number): void {
    const stats = this.scene.playerStats();
    this.glow = Math.min(stats.maxGlow, this.glow + amount);
    bus.emit('glow:changed', { glow: this.glow, max: stats.maxGlow });
  }

  spendGlow(amount: number, quiet = false): void {
    this.glow = Math.max(0, this.glow - amount);
    if (!quiet) this.scene.vfx.softPuff(this.x, this.y - 12, 0x5fd8c8, 2);
    bus.emit('glow:changed', { glow: this.glow, max: this.scene.playerStats().maxGlow });
  }

  drainGlow(amount: number): void {
    this.glow = Math.max(0, this.glow - amount);
    bus.emit('glow:changed', { glow: this.glow, max: this.scene.playerStats().maxGlow });
  }

  applyArmorBuff(amount: number, ms: number): void {
    this.armorBuffAmount = amount;
    this.armorBuffUntil = this.scene.time.now + ms;
  }

  destroyExtras(sceneRef?: GameScene): void {
    this.glowAura?.destroy();
    const sc = sceneRef ?? this.scene;
    if (this.light && sc?.lights) sc.lights.removeLight(this.light);
    for (const d of this.decoys) d.img.destroy();
    this.decoys = [];
  }
}
