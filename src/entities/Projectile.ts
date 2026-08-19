import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';

/** Pooled projectile — friendly (hits enemies) or hostile (hits player). */
export class Projectile extends Phaser.Physics.Arcade.Sprite {
  declare scene: GameScene;
  friendly = true;
  dmg = 0;
  pierceLeft = 0;
  hitSet = new Set<object>();
  bornAt = 0;
  lifeMs = 1500;
  trailTint = 0xffffff;
  fromStealth = false;

  fire(x: number, y: number, angle: number, tex: string, dmg: number, speed: number, friendly: boolean, opts?: { pierce?: number; tint?: number; life?: number; scale?: number; fromStealth?: boolean }): void {
    this.enableBody(true, x, y, true, true);
    this.setTexture(tex);
    this.setRotation(angle);
    this.friendly = friendly;
    this.dmg = dmg;
    this.pierceLeft = opts?.pierce ?? 0;
    this.hitSet.clear();
    this.bornAt = this.scene.time.now;
    this.lifeMs = opts?.life ?? 1500;
    this.fromStealth = opts?.fromStealth ?? false;
    this.trailTint = opts?.tint ?? (friendly ? 0x5fd8c8 : 0xe25555);
    this.setTint(this.trailTint);
    this.setBlendMode(Phaser.BlendModes.ADD);
    this.setScale(opts?.scale ?? 1);
    this.setDepth(800);
    this.body!.setSize(10, 10);
    this.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.active) return;
    if (time - this.bornAt > this.lifeMs) { this.kill(); return; }
    if (this.scene.isBlockedAt(this.x, this.y)) {
      this.scene.vfx.softPuff(this.x, this.y, this.trailTint, 3);
      this.kill();
      return;
    }
    if (Math.random() < delta / 28) {
      this.scene.vfx.softPuff(this.x, this.y, this.trailTint, 1);
    }
  }

  kill(): void {
    this.disableBody(true, true);
  }
}
