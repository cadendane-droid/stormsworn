import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { ItemInstance } from '../types';

export type PickupKind = 'shard-dun' | 'shard-lit' | 'fragment' | 'item' | 'key';

/** Ground pickups: glowshards, fragments, items, keys. Magnetized to the player. */
export class Pickup extends Phaser.Physics.Arcade.Sprite {
  declare scene: GameScene;
  kind: PickupKind = 'shard-dun';
  item: ItemInstance | null = null;
  amount = 1;
  litUntil = 0;      // scene-time when a lit shard decays to dun (0 = never)
  private bobBase = 0;
  private glowImg?: Phaser.GameObjects.Image;

  place(kind: PickupKind, x: number, y: number, opts?: { item?: ItemInstance; amount?: number; litMs?: number }): void {
    this.kind = kind;
    this.item = opts?.item ?? null;
    this.amount = opts?.amount ?? 1;
    this.enableBody(true, x, y, true, true);
    const tex = kind === 'item' ? (this.scene.iconFor(this.item!) ?? 'icon-glowdraught') : kind;
    this.setTexture(tex);
    this.setDepth(30);
    this.setScale(kind === 'item' ? 1 : 1.2);
    this.bobBase = y;
    this.setPipeline('Light2D');
    this.litUntil = 0;
    if (kind === 'shard-lit') {
      const decay = opts?.litMs ?? 90_000;
      this.litUntil = this.scene.time.now + decay;
      this.attachGlow(0x5fd8c8, 0.55);
    } else if (kind === 'fragment') {
      this.attachGlow(0xf2c14e, 0.5);
    } else if (kind === 'item') {
      this.attachGlow(0xffffff, 0.3);
      this.resetPipeline();
    }
  }

  private attachGlow(tint: number, alpha: number): void {
    this.glowImg = this.scene.add.image(this.x, this.y, 'p-soft')
      .setScale(0.5).setAlpha(alpha).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(29);
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.active) return;
    this.y = this.bobBase + Math.sin(time / 320 + this.bobBase) * 2;
    this.glowImg?.setPosition(this.x, this.y);

    // lit → dun decay with pulse warning
    if (this.kind === 'shard-lit' && this.litUntil > 0) {
      const left = this.litUntil - time;
      if (left < 0) {
        this.kind = 'shard-dun';
        this.setTexture('shard-dun');
        this.glowImg?.destroy(); this.glowImg = undefined;
      } else if (left < 12_000) {
        this.glowImg?.setAlpha(0.25 + 0.3 * Math.abs(Math.sin(time / 180)));
      }
    }

    // magnet toward player
    const player = this.scene.player;
    if (player.dead) return;
    const d = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const radius = this.scene.playerStats().pickupRadius;
    if (d < radius) {
      const pull = Phaser.Math.Clamp(1 - d / radius, 0.2, 1) * 260;
      const a = Math.atan2(player.y - this.y, player.x - this.x);
      this.x += Math.cos(a) * pull * (delta / 1000);
      this.bobBase += Math.sin(a) * pull * (delta / 1000);
    }
    if (d < 18) this.collect();
  }

  collect(): void {
    this.scene.collectPickup(this);
    this.glowImg?.destroy(); this.glowImg = undefined;
    this.disableBody(true, true);
  }

  /** When the Worldstorm hits, all dun shards on the ground ignite. */
  stormIgnite(): void {
    if (this.kind !== 'shard-dun' || !this.active) return;
    this.kind = 'shard-lit';
    this.setTexture('shard-lit');
    this.litUntil = this.scene.time.now + 90_000;
    this.attachGlow(0x5fd8c8, 0.55);
  }
}
