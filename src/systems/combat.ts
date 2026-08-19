import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { Enemy } from '../entities/Enemy';
import { G } from '../core/state';
import { bus } from '../core/events';
import { ELITE_AFFIXES } from '../data/enemies';

export interface HitOpts {
  fromProjectile?: boolean;
  forcedCrit?: boolean;
  noHooks?: boolean;     // dots and chains don't re-trigger hooks
  knockback?: number;
  sourceX?: number;
  sourceY?: number;
}

/** Damage resolution + every on-hit / on-kill blessing behavior. */
export class Combat {
  constructor(private scene: GameScene) {}

  private get mods() { return G.modifiers; }

  /** Arc melee sweep from the player. Returns enemies hit. */
  meleeSweep(x: number, y: number, angle: number, range: number, arc: number, baseDmg: number, opts: HitOpts = {}): Enemy[] {
    const hits: Enemy[] = [];
    for (const obj of this.scene.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active || e.aiState === 'dead') continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      const reach = range * (1 + this.mods.flag('reach')) + e.displayWidth * 0.3;
      if (d > reach) continue;
      const toward = Math.atan2(e.y - y, e.x - x);
      if (Math.abs(Phaser.Math.Angle.Wrap(toward - angle)) > arc / 2 + 0.25) continue;
      hits.push(e);
      this.damageEnemy(e, baseDmg, { ...opts, knockback: opts.knockback ?? 130, sourceX: x, sourceY: y });
    }
    return hits;
  }

  /** Core enemy damage entry point (player-sourced). */
  damageEnemy(e: Enemy, base: number, opts: HitOpts = {}): number {
    if (!e.active || e.aiState === 'dead') return 0;
    const stats = this.scene.playerStats();
    const player = this.scene.player;

    let dmg = base * stats.damage;

    // situational multipliers
    const notHunting = e.aiState === 'idle' || e.aiState === 'alert' || e.aiState === 'flee';
    if (notHunting) dmg *= 1 + this.mods.flag('umbral') + (G.run?.orderId === 'duskweaver' ? 0.3 : 0);
    if (player.hp / stats.maxHealth < 0.5) dmg *= 1 + this.mods.flag('lowHpDamage');
    if (player.glow >= stats.maxGlow - 0.5) dmg *= 1 + this.mods.flag('fullGlowDamage');
    if (e.vulnLeft > 0) dmg *= 1 + e.vulnPct;

    // crit
    let crit = opts.forcedCrit ?? false;
    if (!crit && !opts.noHooks) {
      if (player.nextAttackCrit) { crit = true; player.nextAttackCrit = false; }
      else crit = this.scene.rng.chance(stats.critChance);
    }
    if (crit) {
      dmg *= stats.critMult;
      if (e.slowLeft > 0) dmg *= 1 + this.mods.flag('slowExecute');
    }

    // shellbound elite: 60% less damage from the side it faces
    if (e.elite?.id === 'shellbound' && opts.sourceX !== undefined) {
      const facingLeft = e.flipX;
      const hitFromLeft = opts.sourceX < e.x;
      if (facingLeft === hitFromLeft) dmg *= 0.4;
    }

    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;

    // presentation
    this.scene.vfx.flashSprite(e, 0xffffff, 70);
    this.scene.vfx.damageNumber(e.x, e.y - e.displayHeight / 2, dmg, '#e8e4f0', crit);
    if (opts.knockback && e.body) {
      const a = Math.atan2(e.y - (opts.sourceY ?? player.y), e.x - (opts.sourceX ?? player.x));
      (e.body as Phaser.Physics.Arcade.Body).velocity.x += Math.cos(a) * opts.knockback;
      (e.body as Phaser.Physics.Arcade.Body).velocity.y += Math.sin(a) * opts.knockback;
    }
    if (crit) this.scene.vfx.hitstop(30);

    // on-hit hooks
    if (!opts.noHooks) {
      const burn = this.mods.flag('burnOnHit');
      if (burn > 0) this.applyBurn(e, burn, 3000);
      const slow = this.mods.flag('slowOnHit');
      if (slow > 0) { e.slowLeft = 2000; e.slowPct = Math.min(0.6, slow); }
      const steal = this.mods.flag('lifesteal');
      if (steal > 0) player.heal(dmg * steal, true);
      if (crit && this.mods.flag('chainOnCrit') > 0) this.chainZap(e, this.mods.flag('chainOnCrit'));
      // execute threshold
      const exec = this.mods.flag('execute');
      if (exec > 0 && e.hp > 0 && e.hp / e.maxHp < exec && !e.isBoss) {
        e.hp = 0;
        this.scene.vfx.burst(e.x, e.y, 0xf28b4e, 18, 130);
      }
    }

    if (e.hp <= 0) this.killEnemy(e, opts);
    return dmg;
  }

  /** Burn dots tick without re-triggering hooks. */
  dotTick(e: Enemy, amount: number): void {
    if (!e.active || e.aiState === 'dead' || amount <= 0) return;
    e.hp -= amount;
    if (e.hp <= 0) this.killEnemy(e, { noHooks: false });
  }

  applyBurn(e: Enemy, dps: number, ms: number): void {
    e.burnLeft = Math.max(e.burnLeft, ms);
    e.burnDps = Math.max(e.burnDps, dps);
    if (this.mods.has('burnSpread') && !e.burnFromSpread) {
      for (const obj of this.scene.enemies.getChildren()) {
        const o = obj as Enemy;
        if (o !== e && o.active && Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) < 70 && o.burnLeft <= 0) {
          o.burnFromSpread = true;
          o.burnLeft = ms * 0.6; o.burnDps = dps * 0.6;
        }
      }
    }
  }

  private chainZap(from: Enemy, dmg: number): void {
    let best: Enemy | null = null; let bestD = 150;
    for (const obj of this.scene.enemies.getChildren()) {
      const o = obj as Enemy;
      if (o === from || !o.active || o.aiState === 'dead') continue;
      const d = Phaser.Math.Distance.Between(from.x, from.y, o.x, o.y);
      if (d < bestD) { bestD = d; best = o; }
    }
    if (best) {
      const g = this.scene.add.graphics().setDepth(870).setBlendMode(Phaser.BlendModes.ADD);
      g.lineStyle(2, 0xf28b4e, 0.9);
      g.lineBetween(from.x, from.y, best.x, best.y);
      this.scene.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
      this.damageEnemy(best, dmg, { noHooks: true });
    }
  }

  killEnemy(e: Enemy, opts: HitOpts = {}): void {
    if (e.aiState === 'dead') return;
    const scene = this.scene;
    const elite = e.elite;
    const { x, y } = e;

    scene.vfx.deathBurst(x, y, elite ? 0xf2c14e : 0x9a94b8, !!elite);
    scene.vfx.shake(elite ? 0.006 : 0.003, elite ? 140 : 70);

    // elite death behaviors
    if (elite?.id === 'vengeful') {
      scene.vfx.ring(x, y, 0xff8866, 2.2, 500);
      scene.time.delayedCall(450, () => {
        scene.vfx.burst(x, y, 0xff8866, 20, 160);
        if (Phaser.Math.Distance.Between(x, y, scene.player.x, scene.player.y) < 90) {
          this.hitPlayer(Math.round(e.dmg * 1.2), 'a vengeful death');
        }
      });
    }
    if (elite?.id === 'splitting' && !e.isMini) {
      scene.time.delayedCall(120, () => {
        scene.spawnEnemy(e.def, x - 18, y, null, true);
        scene.spawnEnemy(e.def, x + 18, y, null, true);
      });
    }

    // on-kill hooks
    const emberDmg = this.mods.flag('emberOnKill') + (G.run?.orderId === 'emberbinder' ? 8 : 0);
    if (emberDmg > 0) scene.addEmberZone(x, y, 34, emberDmg, 4000);
    if (this.mods.flag('litOnKill') > 0 && scene.rng.chance(this.mods.flag('litOnKill'))) {
      scene.dropShard(x, y, true);
    }
    if (opts.fromProjectile && this.mods.flag('forkOnKill') > 0) {
      scene.spawnFriendlyProjectile(x, y, 0, 'p-bolt', this.mods.flag('forkOnKill'), 320, { aimNearest: true });
    }

    // loot + xp
    scene.dropLoot(e);
    const xpMult = 1 + this.mods.flag('xpBonus');
    scene.gainXp(Math.round(e.xpValue * xpMult));

    // bestiary
    const run = G.run;
    if (run && !G.meta.bestiary.includes(e.def.id)) {
      G.meta.bestiary.push(e.def.id);
      run.firstsThisRun += 1;
      bus.emit('toast', { text: `Codex — ${e.def.name}`, color: 0xb07ee8 });
    }
    if (run) run.kills += 1;
    G.meta.stats.kills += 1;

    bus.emit('enemy:killed', { enemyId: e.def.id, x, y, elite: !!elite });
    e.despawn();
  }

  hitPlayer(amount: number, source: string): void {
    this.scene.player.takeDamage(amount, source);
  }

  /** Pick an elite affix for a spawning enemy, if the roll succeeds. */
  rollElite(level: number): Enemy['elite'] {
    const run = G.run;
    let chance = level >= 4 ? Math.min(0.05 + (level - 4) * 0.012, 0.22 + this.scene.cycleTier() * 0.08) : 0;
    if (run?.sigils.includes('sg-elites')) chance *= 2;
    if (chance > 0 && this.scene.rng.chance(chance)) {
      const a = this.scene.rng.pick(ELITE_AFFIXES);
      return { id: a.id, name: a.name };
    }
    return null;
  }
}
