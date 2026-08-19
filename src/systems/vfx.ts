import Phaser from 'phaser';
import { G } from '../core/state';

/**
 * The "juice API" — every visual flourish goes through here so scenes stay clean.
 * Owns pooled damage numbers and shared emitters.
 */
export class Vfx {
  private scene: Phaser.Scene;
  private dmgPool: Phaser.GameObjects.Text[] = [];
  // shared emitters per (texture, tint) — creating emitters per effect is far too slow
  private emitters = new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private emitterFor(tex: 'p-spark' | 'p-mote', tint: number, speed: number): Phaser.GameObjects.Particles.ParticleEmitter {
    const key = `${tex}-${tint}-${speed > 100 ? 'f' : 's'}`;
    let e = this.emitters.get(key);
    if (!e || !e.active) {
      e = this.scene.add.particles(0, 0, tex, {
        speed: { min: speed * 0.4, max: speed },
        lifespan: { min: 200, max: 480 },
        scale: { start: tex === 'p-spark' ? 0.9 : 0.8, end: 0 },
        alpha: tex === 'p-mote' ? { start: 0.7, end: 0 } : 1,
        tint,
        blendMode: Phaser.BlendModes.ADD,
        emitting: false,
      }).setDepth(860);
      this.emitters.set(key, e);
      // keep the pool bounded
      if (this.emitters.size > 24) {
        const first = this.emitters.keys().next().value as string;
        this.emitters.get(first)?.destroy();
        this.emitters.delete(first);
      }
    }
    return e;
  }

  // ---------------- camera ----------------
  shake(intensity = 0.004, duration = 90): void {
    if (!G.meta.settings.screenShake) return;
    this.scene.cameras.main.shake(duration, intensity);
  }

  flash(color = 0xffffff, duration = 80, alpha = 0.25): void {
    const c = Phaser.Display.Color.IntegerToColor(color);
    this.scene.cameras.main.flash(duration, c.red, c.green, c.blue, false);
    void alpha;
  }

  /** Brief global freeze for heavy hits. */
  hitstop(ms = 40): void {
    const scene = this.scene;
    if (scene.physics.world.isPaused) return;
    scene.physics.world.pause();
    scene.time.delayedCall(ms, () => { if (scene.scene.isActive()) scene.physics.world.resume(); });
  }

  // ---------------- sprites ----------------
  flashSprite(sprite: Phaser.GameObjects.Sprite, color = 0xffffff, ms = 80): void {
    sprite.setTintFill(color);
    this.scene.time.delayedCall(ms, () => { if (sprite.active) sprite.clearTint(); });
  }

  damageNumber(x: number, y: number, amount: number, color = '#e8e4f0', crit = false): void {
    let t = this.dmgPool.pop();
    if (!t) {
      t = this.scene.add.text(0, 0, '', {
        fontFamily: 'monospace', fontSize: '15px', fontStyle: 'bold',
        stroke: '#07060d', strokeThickness: 3,
      }).setDepth(900);
    }
    t.setText(crit ? `${Math.round(amount)}!` : String(Math.round(amount)));
    t.setColor(crit ? '#f2c14e' : color);
    t.setFontSize(crit ? 19 : 15);
    t.setPosition(x - 8 + Math.random() * 16, y - 18);
    t.setAlpha(1).setActive(true).setVisible(true).setScale(crit ? 1.25 : 1);
    this.scene.tweens.add({
      targets: t, y: t.y - 26, alpha: 0, duration: 650, ease: 'Cubic.easeOut',
      onComplete: () => { t!.setVisible(false); this.dmgPool.push(t!); },
    });
  }

  // ---------------- bursts ----------------
  slash(x: number, y: number, angle: number, tint: number, scale = 1): void {
    const s = this.scene.add.image(x, y, 'p-slash')
      .setDepth(850).setTint(tint).setBlendMode(Phaser.BlendModes.ADD)
      .setRotation(angle + Math.PI / 4).setScale(0.5 * scale).setAlpha(0.9)
      .setOrigin(0.1, 0.9);
    this.scene.tweens.add({
      targets: s, scale: 0.85 * scale, alpha: 0, rotation: angle + Math.PI / 2.2,
      duration: 160, ease: 'Cubic.easeOut', onComplete: () => s.destroy(),
    });
  }

  ring(x: number, y: number, tint: number, endScale = 2.4, duration = 320): void {
    const r = this.scene.add.image(x, y, 'p-ring')
      .setDepth(840).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3).setAlpha(0.9);
    this.scene.tweens.add({ targets: r, scale: endScale, alpha: 0, duration, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  }

  burst(x: number, y: number, tint: number, count = 10, speed = 90): void {
    this.emitterFor('p-spark', tint, speed).explode(count, x, y);
  }

  softPuff(x: number, y: number, tint: number, count = 6): void {
    this.emitterFor('p-mote', tint, 40).explode(count, x, y);
  }

  /** Enemy death: shatter into sparks + fading corpse ghost. */
  deathBurst(x: number, y: number, tint: number, big = false): void {
    this.burst(x, y, tint, big ? 26 : 14, big ? 160 : 110);
    this.ring(x, y, tint, big ? 3 : 1.6, big ? 420 : 280);
  }

  /** Lightning strike column at a point. */
  lightning(x: number, y: number): void {
    const g = this.scene.add.graphics().setDepth(890).setBlendMode(Phaser.BlendModes.ADD);
    g.lineStyle(3, 0xf2ee8a, 1);
    let cy = y - 400, cx = x;
    g.beginPath(); g.moveTo(cx, cy);
    while (cy < y) { cy += 28; cx = x + (Math.random() - 0.5) * 26; g.lineTo(cx, cy); }
    g.strokePath();
    g.lineStyle(7, 0xf2ee8a, 0.25); g.strokePath();
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() });
    this.burst(x, y, 0xf2ee8a, 12, 140);
  }
}
