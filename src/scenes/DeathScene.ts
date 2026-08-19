import Phaser from 'phaser';
import { G } from '../core/state';
import { css, UI } from '../gfx/palettes';
import { sound } from '../audio/sound';

/** Run summary: the storm takes you; the fragments remain. */
export class DeathScene extends Phaser.Scene {
  private source = 'the storm';

  constructor() { super('Death'); }

  init(data: { source: string }): void { this.source = data?.source ?? 'the storm'; }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    const run = G.run;
    const depth = run?.level ?? 1;
    const kills = run?.kills ?? 0;
    const bosses = run?.bossesKilled ?? 0;
    const seed = run?.seed ?? '';
    const fragments = G.endRun();

    const veil = this.add.rectangle(0, 0, W, H, 0x07060d, 0).setOrigin(0);
    this.tweens.add({ targets: veil, fillAlpha: 0.94, duration: 900 });

    this.time.delayedCall(700, () => {
      this.add.text(W / 2, H * 0.2, 'THE BOND HOLDS. THE BODY DOES NOT.', {
        fontFamily: 'Georgia, serif', fontSize: '30px', color: css(UI.danger), letterSpacing: 4,
      }).setOrigin(0.5);
      this.add.text(W / 2, H * 0.2 + 38, `Taken by ${this.source}, at depth ${depth}.`, {
        fontFamily: 'Georgia, serif', fontSize: '16px', fontStyle: 'italic', color: css(UI.textDim),
      }).setOrigin(0.5);

      const lines = [
        ['Depth reached', String(depth)],
        ['Foes unmade', String(kills)],
        ['Guardians felled', String(bosses)],
        ['Seed', seed],
        ['', ''],
        ['Echo Fragments carried home', `+${fragments}`],
      ];
      lines.forEach(([k, v], i) => {
        if (!k) return;
        const y = H * 0.4 + i * 30;
        this.add.text(W / 2 - 180, y, k, { fontFamily: 'monospace', fontSize: '15px', color: css(UI.textDim) });
        this.add.text(W / 2 + 180, y, v, { fontFamily: 'monospace', fontSize: '15px', color: k.includes('Fragments') ? css(UI.gold) : css(UI.text) }).setOrigin(1, 0);
      });

      const btn = this.add.text(W / 2, H * 0.78, '[ return to the Last Haven ]', {
        fontFamily: 'monospace', fontSize: '18px', color: css(UI.glow),
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      this.tweens.add({ targets: btn, alpha: { from: 0.55, to: 1 }, duration: 800, yoyo: true, repeat: -1 });
      const go = () => {
        sound.ui();
        this.scene.stop('UI');
        this.scene.stop('Game');
        this.scene.stop();
        this.scene.start('Haven');
      };
      btn.on('pointerdown', go);
      this.input.keyboard!.once('keydown-ENTER', go);
      this.input.keyboard!.once('keydown-SPACE', go);
    });
  }
}
