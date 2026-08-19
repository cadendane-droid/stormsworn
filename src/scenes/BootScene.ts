import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create(): void {
    // No external files to load — all art is generated. Straight to Preload.
    this.scale.on('resize', () => { /* canvas handles itself via FIT */ });
    this.scene.start('Preload');
  }
}
