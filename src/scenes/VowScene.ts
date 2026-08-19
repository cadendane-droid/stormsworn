import Phaser from 'phaser';
import { G } from '../core/state';
import { VOWS } from '../data/vows';
import { ORDERS } from '../data/orders';
import { bus } from '../core/events';
import { css, UI } from '../gfx/palettes';
import { sound } from '../audio/sound';
import type { GameScene } from './GameScene';

/** Speaking a Vow — full-screen vignette moment. */
export class VowScene extends Phaser.Scene {
  private tier = 2;

  constructor() { super('Vow'); }

  init(data: { tier: number }): void { this.tier = data.tier; }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    const vow = VOWS.find((v) => v.tier === this.tier)!;
    const order = ORDERS[G.run!.orderId];

    this.add.rectangle(0, 0, W, H, 0x07060d, 0.92).setOrigin(0);
    // letterbox
    this.add.rectangle(0, 0, W, 70, 0x000000, 1).setOrigin(0);
    this.add.rectangle(0, H - 70, W, 70, 0x000000, 1).setOrigin(0);

    const glow = this.add.image(W / 2, H / 2, 'p-soft').setScale(9, 6).setTint(order.tint).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.18, duration: 2600, ease: 'Sine.easeInOut' });

    this.add.text(W / 2, H * 0.3, vow.name.toUpperCase(), {
      fontFamily: 'Georgia, serif', fontSize: '22px', color: css(UI.textDim), letterSpacing: 8,
    }).setOrigin(0.5);

    const oath = this.add.text(W / 2, H * 0.44, '', {
      fontFamily: 'Georgia, serif', fontSize: '32px', fontStyle: 'italic', color: css(UI.text),
      align: 'center', wordWrap: { width: W * 0.7 }, lineSpacing: 8,
    }).setOrigin(0.5, 0);

    // type the oath out
    const full = `“${vow.text}”`;
    let i = 0;
    sound.vow();
    this.time.addEvent({
      delay: 45, repeat: full.length - 1,
      callback: () => { i++; oath.setText(full.slice(0, i)); },
    });

    this.time.delayedCall(full.length * 45 + 600, () => {
      this.add.text(W / 2, H * 0.68, vow.bonus, {
        fontFamily: 'monospace', fontSize: '15px', color: css(order.tint), align: 'center', wordWrap: { width: W * 0.6 },
      }).setOrigin(0.5);
      const cont = this.add.text(W / 2, H * 0.8, '[ speak it ]', {
        fontFamily: 'monospace', fontSize: '17px', color: css(UI.gold),
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      this.tweens.add({ targets: cont, alpha: { from: 0.5, to: 1 }, duration: 700, yoyo: true, repeat: -1 });
      const accept = () => this.speak();
      cont.on('pointerdown', accept);
      this.input.keyboard!.once('keydown', accept);
    });
  }

  private speak(): void {
    const run = G.run!;
    run.vowTier = this.tier;
    const game = this.scene.get('Game') as GameScene;
    game.invalidateStats();
    game.player.heal(9999, true);
    game.player.emitAll();
    game.vfx.ring(game.player.x, game.player.y, ORDERS[run.orderId].tint, 3.4, 800);
    game.vfx.flash(0xffffff, 300);
    bus.emit('vow:spoken', { tier: this.tier });
    if (this.tier === 3) {
      bus.emit('toast', { text: `${ORDERS[run.orderId].vowbladeName} answers your Vow.`, color: 0xf2c14e });
    }
    G.save();
    sound.vow();
    this.scene.stop();
    this.scene.resume('Game');
  }
}
