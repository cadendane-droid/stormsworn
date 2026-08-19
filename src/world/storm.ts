import Phaser from 'phaser';
import { bus } from '../core/events';
import { G } from '../core/state';

export type StormPhase = 'calm' | 'warning' | 'storm';

/**
 * The Worldstorm cycle for one level: CALM → WARNING (30s) → STORM (45s) → CALM…
 * Time is driven by the game scene's clock via update(delta), so pausing pauses the storm.
 */
export class StormSystem {
  phase: StormPhase = 'calm';
  /** ms remaining in current phase */
  left = 0;
  /** 0..1 ramp inside the storm phase */
  intensity = 0;
  /** seconds a player has been unsheltered this storm (escalates damage) */
  exposure = 0;
  stormedCount = 0;
  readonly isNull: boolean;
  private calmBase: number;
  private wasOpenAllStorm = true;

  constructor(level: number, isNull: boolean, mutatorTier = 0) {
    this.isNull = isNull;
    let calm = (150 + 10 * level) * 1000;
    if (G.run?.sigils.includes('sg-storms')) calm *= 0.5;
    // deep-cycle mutator: the sky grows impatient
    calm *= Math.pow(0.85, mutatorTier);
    this.calmBase = calm;
    this.left = calm;
    this.phase = 'calm';
  }

  update(delta: number, playerSheltered: boolean): void {
    this.tickClock(delta);
    this.left -= delta;
    if (this.phase === 'storm') {
      const total = 45_000;
      this.intensity = Phaser.Math.Clamp(1 - Math.abs(this.left / total - 0.5) * 2 + 0.5, 0, 1);
      if (!playerSheltered) this.exposure += delta / 1000;
      else this.wasOpenAllStorm = false;
    }
    if (this.left > 0) return;

    switch (this.phase) {
      case 'calm':
        this.phase = 'warning';
        this.left = 30_000;
        bus.emit('storm:phase', { phase: 'warning' });
        break;
      case 'warning':
        this.phase = 'storm';
        this.left = 45_000;
        this.exposure = 0;
        this.wasOpenAllStorm = true;
        bus.emit('storm:phase', { phase: 'storm' });
        break;
      case 'storm':
        this.phase = 'calm';
        this.stormedCount++;
        this.intensity = 0;
        this.calmBase = Math.max(60_000, this.calmBase * 0.8);
        this.left = this.calmBase;
        if (this.wasOpenAllStorm && this.exposure > 30) {
          G.meta.stats.stormsSurvivedOpen++;
          bus.emit('storm:survivedOpen');
        }
        bus.emit('storm:phase', { phase: 'passing' });
        break;
    }
  }

  isStorming(): boolean { return this.phase === 'storm'; }

  /** Damage per second to an unsheltered player right now. */
  dps(): number {
    if (!this.isStorming()) return 0;
    let base = (2 + this.exposure * 0.35) * this.intensity;
    const resist = G.modifiers.flag('stormResist');
    if (resist > 0) base *= 1 - Math.min(0.8, resist / 100);
    if (G.modifiers.has('stormDancer') || G.modifiers.has('stormHeal')) base = 0;
    return base;
  }

  private clockMs = 0;

  /** Wind force applied to the player during the storm. Uses scene time, never wall clock. */
  tickClock(delta: number): void { this.clockMs += delta; }

  pushVector(): Phaser.Math.Vector2 {
    if (!this.isStorming() || this.isNull) return new Phaser.Math.Vector2();
    return new Phaser.Math.Vector2(-55 * this.intensity, 8 * Math.sin(this.clockMs / 800) * this.intensity);
  }

  /** Fraction of the calm phase elapsed (for the HUD horizon bar). */
  progress(): number {
    if (this.phase === 'calm') return 1 - this.left / this.calmBase;
    return 1;
  }
}
