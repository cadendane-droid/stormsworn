import Phaser from 'phaser';
import { css, UI } from '../gfx/palettes';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create(): void {
    const { width: W, height: H } = this.scale;

    // layered aurora sky
    const g = this.add.graphics();
    g.fillGradientStyle(0x07060d, 0x07060d, 0x141030, 0x1a1440, 1);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) {
      const band = this.add.image(W / 2 + (i - 1) * 220, 160 + i * 60, 'p-soft')
        .setScale(14, 2.4).setTint([0x1b4a44, 0x2d2a5a, 0x1e3a55][i]).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: band, x: band.x + 60, duration: 9000 + i * 2500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // drifting glow motes
    this.add.particles(0, 0, 'p-mote', {
      x: { min: 0, max: W }, y: { min: 0, max: H },
      lifespan: 9000, quantity: 1, frequency: 320,
      alpha: { start: 0.7, end: 0 },
      scale: { min: 0.3, max: 0.9 },
      tint: [0x5fd8c8, 0xb07ee8, 0x8fd457],
      speedY: { min: -14, max: -4 }, speedX: { min: -8, max: 8 },
      blendMode: Phaser.BlendModes.ADD,
    });

    // distant rain
    this.add.particles(0, 0, 'p-streak', {
      x: { min: -100, max: W }, y: -40,
      lifespan: 1300, quantity: 2, frequency: 60,
      speedY: { min: 420, max: 560 }, speedX: { min: 60, max: 90 },
      alpha: { start: 0.16, end: 0 }, scaleY: { min: 0.5, max: 1 },
      tint: 0x8aa8c8, rotate: -8,
    });

    const title = this.add.text(W / 2, H * 0.30, 'STORMSWORN', {
      fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '84px', color: '#e8e4f0',
      stroke: '#5fd8c8', strokeThickness: 2, letterSpacing: 18,
    }).setOrigin(0.5).setShadow(0, 0, css(UI.glow), 24, false, true);
    this.tweens.add({ targets: title, alpha: { from: 0.86, to: 1 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.add.text(W / 2, H * 0.30 + 62, '— the storm remembers what the world forgot —', {
      fontFamily: 'Georgia, serif', fontSize: '17px', color: '#9a94b8', fontStyle: 'italic',
    }).setOrigin(0.5);

    const canContinue = 'Haven' in this.scene.manager.keys;
    const begin = this.add.text(W / 2, H * 0.62, canContinue ? '[ ENTER THE LAST HAVEN ]' : '[ THE HAVEN LIES DARK — SOON ]', {
      fontFamily: 'monospace', fontSize: '22px', color: css(UI.glow), letterSpacing: 4,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: begin, alpha: { from: 0.55, to: 1 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (canContinue) {
      const go = () => { this.cameras.main.fadeOut(400, 7, 6, 13); this.time.delayedCall(420, () => this.scene.start('Haven')); };
      begin.on('pointerdown', go);
      this.input.keyboard!.once('keydown-ENTER', go);
      this.input.keyboard!.once('keydown-SPACE', go);
    }

    this.add.text(W / 2, H - 28, 'WASD move · mouse aim · LMB attack · RMB/Q abilities · SPACE dash · E interact · TAB inventory', {
      fontFamily: 'monospace', fontSize: '13px', color: '#5a5478',
    }).setOrigin(0.5);

    this.cameras.main.fadeIn(600, 7, 6, 13);
  }
}
