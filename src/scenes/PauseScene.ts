import Phaser from 'phaser';
import { G } from '../core/state';
import { css, UI } from '../gfx/palettes';
import { sound } from '../audio/sound';

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x07060d, 0.8).setOrigin(0);
    this.add.nineslice(W / 2, H / 2, 'ui-panel', 0, 360, 330, 12, 12, 12, 12);

    this.add.text(W / 2, H / 2 - 130, 'HELD BREATH', {
      fontFamily: 'Georgia, serif', fontSize: '26px', color: css(UI.text), letterSpacing: 6,
    }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 - 100, `seed ${G.run?.seed ?? ''} · depth ${G.run?.level ?? 1}`, {
      fontFamily: 'monospace', fontSize: '12px', color: css(UI.textDim),
    }).setOrigin(0.5);

    const mkBtn = (y: number, label: () => string, fn: () => void): Phaser.GameObjects.Text => {
      const t = this.add.text(W / 2, y, label(), { fontFamily: 'monospace', fontSize: '16px', color: css(UI.glow) })
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setColor(css(UI.gold)));
      t.on('pointerout', () => t.setColor(css(UI.glow)));
      t.on('pointerdown', () => { sound.ui(); fn(); t.setText(label()); });
      return t;
    };

    mkBtn(H / 2 - 50, () => '[ resume ]', () => this.resumeGame());
    mkBtn(H / 2 - 14, () => `music: ${Math.round(G.meta.settings.musicVol * 100)}%`, () => {
      G.meta.settings.musicVol = G.meta.settings.musicVol >= 1 ? 0 : Math.min(1, G.meta.settings.musicVol + 0.2);
      sound.refreshVolumes(); G.save();
    });
    mkBtn(H / 2 + 22, () => `sfx: ${Math.round(G.meta.settings.sfxVol * 100)}%`, () => {
      G.meta.settings.sfxVol = G.meta.settings.sfxVol >= 1 ? 0 : Math.min(1, G.meta.settings.sfxVol + 0.2);
      G.save();
    });
    mkBtn(H / 2 + 58, () => `screen shake: ${G.meta.settings.screenShake ? 'on' : 'off'}`, () => {
      G.meta.settings.screenShake = !G.meta.settings.screenShake; G.save();
    });
    const abandon = this.add.text(W / 2, H / 2 + 110, '[ abandon the run ]', {
      fontFamily: 'monospace', fontSize: '14px', color: css(UI.danger),
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    abandon.on('pointerdown', () => {
      sound.ui();
      G.endRun();
      sound.stopMusic(); sound.setStormWind(0);
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.stop();
      this.scene.start('Haven');
    });

    this.input.keyboard!.on('keydown-ESC', () => this.resumeGame());
  }

  private resumeGame(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
