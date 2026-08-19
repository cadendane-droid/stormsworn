import Phaser from 'phaser';
import { generateAllTextures } from '../gfx/textureFactory';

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
      this.scene.start('Menu');
    });
  }
}
