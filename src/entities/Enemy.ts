import Phaser from 'phaser';
import type { EnemyDef } from '../types';
import type { GameScene } from '../scenes/GameScene';

export type EnemyState = 'idle' | 'alert' | 'chase' | 'windup' | 'strike' | 'recover' | 'flee' | 'dead';

export interface EliteAffix { id: string; name: string }

const TINT_BY_AFFIX: Record<string, number> = {
  stormtouched: 0x9adfff, shellbound: 0xd8c878, hollowing: 0xb07ee8, splitting: 0x8fd457, vengeful: 0xff8866,
};

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare scene: GameScene;
  def!: EnemyDef;
  hp = 1; maxHp = 1;
  dmg = 1;
  xpValue = 1;
  aiState: EnemyState = 'idle';
  elite: EliteAffix | null = null;
  /** status effects */
  burnLeft = 0; burnDps = 0; burnFromSpread = false;
  slowLeft = 0; slowPct = 0;
  vulnLeft = 0; vulnPct = 0;
  private stateT = 0;
  private telegraph?: Phaser.GameObjects.Graphics;
  private eliteGlow?: Phaser.GameObjects.Image;
  private lastAuraTick = 0;
  private strikeDone = false;
  private wanderDir = new Phaser.Math.Vector2();
  private wanderT = 0;
  facing = 1;
  isMini = false;
  isBoss = false;

  spawn(def: EnemyDef, x: number, y: number, level: number, elite: EliteAffix | null, mini = false): void {
    this.def = def;
    this.elite = elite;
    this.isMini = mini;
    const scale = 1 + 0.12 * (level - 1) + (this.scene.cycleTier() * 0.5);
    this.maxHp = Math.round(def.hp * scale * (elite ? 2.2 : 1) * (mini ? 0.35 : 1));
    this.hp = this.maxHp;
    this.dmg = Math.round(def.damage * scale * (elite ? 1.4 : 1) * (mini ? 0.5 : 1));
    this.xpValue = Math.round(def.xp * (elite ? 3 : 1) * (mini ? 0.3 : 1));
    this.setTexture(def.tex, 0);
    this.setPosition(x, y);
    this.setActive(true).setVisible(true);
    this.setDepth(y);
    this.setPipeline('Light2D');
    const sc = (def.scale ?? 1) * (elite ? 1.35 : 1) * (mini ? 0.7 : 1);
    this.setScale(sc);
    this.body!.setSize(20, 20);
    (this.body as Phaser.Physics.Arcade.Body).setEnable(true);
    this.aiState = 'idle';
    this.stateT = 0;
    this.burnLeft = 0; this.slowLeft = 0; this.vulnLeft = 0;
    this.clearTint();
    if (elite) {
      this.eliteGlow = this.scene.add.image(x, y, 'p-soft').setScale(1.1).setAlpha(0.4)
        .setTint(TINT_BY_AFFIX[elite.id] ?? 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth - 1);
    }
    this.play(`${def.tex}-idle`);
  }

  despawn(): void {
    this.aiState = 'dead';
    this.telegraph?.destroy(); this.telegraph = undefined;
    this.eliteGlow?.destroy(); this.eliteGlow = undefined;
    (this.body as Phaser.Physics.Arcade.Body).setEnable(false);
    this.setActive(false).setVisible(false);
  }

  get speedNow(): number {
    let s = this.def.speed;
    if (this.slowLeft > 0) s *= 1 - this.slowPct;
    if (this.burnFromSpread) s *= 0.95;
    return s;
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.aiState === 'dead' || !this.active) return;
    const dt = delta / 1000;
    this.stateT += delta;
    const scene = this.scene;
    const player = scene.player;
    this.setDepth(this.y);
    this.eliteGlow?.setPosition(this.x, this.y + 4);

    // status ticks
    if (this.burnLeft > 0) {
      this.burnLeft -= delta;
      scene.combat.dotTick(this, this.burnDps * dt);
      if (Math.random() < dt * 6) scene.vfx.softPuff(this.x, this.y - 6, 0xf28b4e, 1);
    }
    if (this.slowLeft > 0) this.slowLeft -= delta;
    if (this.vulnLeft > 0) this.vulnLeft -= delta;

    // elite auras
    if (this.elite?.id === 'hollowing' && time - this.lastAuraTick > 500) {
      this.lastAuraTick = time;
      if (Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) < 120) {
        player.drainGlow(3);
        scene.vfx.softPuff(player.x, player.y, 0xb07ee8, 2);
      }
    }

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const aggroPx = this.def.aggroRange * 32;

    switch (this.aiState) {
      case 'idle': {
        this.wanderT -= delta;
        if (this.wanderT <= 0) {
          this.wanderT = 1500 + Math.random() * 2500;
          this.wanderDir.setToPolar(Math.random() * Math.PI * 2, 1);
          if (Math.random() < 0.5) this.wanderDir.set(0, 0);
        }
        this.setVelocity(this.wanderDir.x * this.speedNow * 0.3, this.wanderDir.y * this.speedNow * 0.3);
        if (dist < aggroPx && !player.dead && scene.hasLineOfSight(this.x, this.y, player.x, player.y)) {
          this.aiState = 'alert'; this.stateT = 0;
          this.setVelocity(0, 0);
          scene.vfx.flashSprite(this, 0xffffff, 60);
        }
        break;
      }
      case 'alert':
        if (this.stateT > 260) { this.aiState = 'chase'; this.play(`${this.def.tex}-move`); }
        break;
      case 'chase': {
        if (player.dead) { this.aiState = 'idle'; this.setVelocity(0, 0); this.play(`${this.def.tex}-idle`); break; }
        if (this.def.fleesAt && this.hp / this.maxHp < this.def.fleesAt) { this.aiState = 'flee'; break; }
        const inRange = this.def.attackKind === 'projectile' || this.def.attackKind === 'lunge'
          ? dist < this.def.attackRange && scene.hasLineOfSight(this.x, this.y, player.x, player.y)
          : dist < this.def.attackRange;
        if (inRange) {
          this.aiState = 'windup'; this.stateT = 0; this.strikeDone = false;
          this.setVelocity(0, 0);
          this.showTelegraph();
        } else {
          this.steerToward(player.x, player.y, dt);
        }
        break;
      }
      case 'windup': {
        if (this.stateT >= this.windupMs()) {
          this.telegraph?.destroy(); this.telegraph = undefined;
          this.aiState = 'strike'; this.stateT = 0;
          this.doStrike();
        } else {
          const p = this.stateT / this.windupMs();
          this.setTint(Phaser.Display.Color.GetColor(255, 255 - p * 140, 255 - p * 140));
          this.updateTelegraph(p);
        }
        break;
      }
      case 'strike': {
        // lunge motion resolves via velocity; melee already resolved in doStrike
        if (this.def.attackKind === 'lunge') {
          if (!this.strikeDone && dist < 34) {
            this.strikeDone = true;
            this.scene.combat.hitPlayer(this.dmg, this.def.name);
          }
        }
        if (this.stateT > 240) {
          this.clearTint();
          this.setVelocity(0, 0);
          this.aiState = 'recover'; this.stateT = 0;
        }
        break;
      }
      case 'recover':
        if (this.stateT > this.def.recoverMs) { this.aiState = 'chase'; }
        break;
      case 'flee': {
        const away = new Phaser.Math.Vector2(this.x - player.x, this.y - player.y).normalize();
        this.setVelocity(away.x * this.speedNow, away.y * this.speedNow);
        if (dist > aggroPx * 1.4) this.aiState = 'idle';
        break;
      }
    }

    this.setFlipX(player.x < this.x && this.aiState !== 'idle');
  }

  private windupMs(): number {
    return this.def.windupMs;
  }

  private steerToward(tx: number, ty: number, _dt: number): void {
    const desired = new Phaser.Math.Vector2(tx - this.x, ty - this.y).normalize();
    // whisker avoidance: probe ahead; if blocked, rotate
    const probe = 26;
    if (this.scene.isBlockedAt(this.x + desired.x * probe, this.y + desired.y * probe)) {
      const left = desired.clone().rotate(0.9);
      const right = desired.clone().rotate(-0.9);
      if (!this.scene.isBlockedAt(this.x + left.x * probe, this.y + left.y * probe)) desired.copy(left);
      else if (!this.scene.isBlockedAt(this.x + right.x * probe, this.y + right.y * probe)) desired.copy(right);
    }
    this.setVelocity(desired.x * this.speedNow, desired.y * this.speedNow);
  }

  private showTelegraph(): void {
    this.telegraph?.destroy();
    const g = this.scene.add.graphics().setDepth(40);
    this.telegraph = g;
  }

  private updateTelegraph(progress: number): void {
    const g = this.telegraph;
    if (!g) return;
    g.clear();
    const player = this.scene.player;
    const color = 0xe25555;
    if (this.def.attackKind === 'melee') {
      g.lineStyle(2, color, 0.5 + progress * 0.5);
      g.strokeCircle(this.x, this.y, this.def.attackRange + 8);
      g.fillStyle(color, 0.12 * progress);
      g.fillCircle(this.x, this.y, this.def.attackRange + 8);
    } else if (this.def.attackKind === 'lunge') {
      const a = Math.atan2(player.y - this.y, player.x - this.x);
      g.lineStyle(3, color, 0.4 + progress * 0.6);
      g.lineBetween(this.x, this.y, this.x + Math.cos(a) * this.def.attackRange, this.y + Math.sin(a) * this.def.attackRange);
    } else if (this.def.attackKind === 'projectile') {
      g.lineStyle(2, color, 0.3 + progress * 0.5);
      g.strokeCircle(this.x, this.y, 14 + progress * 8);
    }
  }

  private doStrike(): void {
    const scene = this.scene;
    const player = scene.player;
    const a = Math.atan2(player.y - this.y, player.x - this.x);
    this.clearTint();
    switch (this.def.attackKind) {
      case 'melee': {
        const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
        scene.vfx.slash(this.x + Math.cos(a) * 18, this.y + Math.sin(a) * 18, a, 0xe25555, 0.6);
        if (dist < this.def.attackRange + 14) scene.combat.hitPlayer(this.dmg, this.def.name);
        if (this.elite?.id === 'stormtouched') {
          scene.vfx.lightning(player.x, player.y - 4);
          scene.combat.hitPlayer(Math.round(this.dmg * 0.4), 'chain lightning');
        }
        break;
      }
      case 'lunge': {
        this.setVelocity(Math.cos(a) * this.speedNow * 3.2, Math.sin(a) * this.speedNow * 3.2);
        break;
      }
      case 'projectile': {
        scene.spawnHostileProjectile(this.x, this.y, a, this.def.projectileTex ?? 'p-bolt', this.dmg, 240);
        break;
      }
    }
  }
}
