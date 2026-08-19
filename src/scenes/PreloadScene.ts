import Phaser from 'phaser';
import { generateAllTextures } from '../gfx/textureFactory';
import { G } from '../core/state';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }

  create(): void {
    const { width, height } = this.scale;
    const txt = this.add.text(width / 2, height / 2, 'THE STORM GATHERS…', {
      fontFamily: 'monospace', fontSize: '18px', color: '#5fd8c8', letterSpacing: 4,
    }).setOrigin(0.5);

    // Texture generation is synchronous but can take ~100ms; do it next tick
    // so the loading text paints first.
    this.time.delayedCall(10, () => {
      generateAllTextures(this);
      document.getElementById('boot-msg')?.remove();
      txt.destroy();
      // dev/test hook: ?scene=game&seed=X&level=N&order=id jumps straight into a run
      const q = new URLSearchParams(window.location.search);
      if (q.get('scene') === 'game') {
        G.newRun(
          (q.get('order') as 'galewarden') ?? 'galewarden',
          q.get('seed') ?? 'SMOKE-1234',
          [],
        );
        G.run!.level = Number(q.get('level') ?? 1);
        this.scene.start('Game');
        return;
      }
      if (q.get('scene') === 'haven') { this.scene.start('Haven'); return; }
      this.scene.start('Menu');
    });
  }
}
