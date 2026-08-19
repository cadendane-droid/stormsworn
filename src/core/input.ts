import Phaser from 'phaser';

// InputMap abstraction — keyboard+mouse now, gamepad can slot in later
// without touching gameplay code.

export type Action =
  | 'up' | 'down' | 'left' | 'right'
  | 'attack' | 'ability1' | 'ability2'
  | 'dodge' | 'interact'
  | 'hotbar1' | 'hotbar2' | 'hotbar3' | 'hotbar4'
  | 'inventory' | 'pause' | 'minimap';

export class InputMap {
  private keys: Partial<Record<Action, Phaser.Input.Keyboard.Key[]>> = {};
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const kb = scene.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const bind = (action: Action, ...codes: number[]) => {
      this.keys[action] = codes.map((c) => kb.addKey(c, false));
    };
    bind('up', K.W, K.UP);
    bind('down', K.S, K.DOWN);
    bind('left', K.A, K.LEFT);
    bind('right', K.D, K.RIGHT);
    bind('ability2', K.Q);
    bind('dodge', K.SPACE);
    bind('interact', K.E);
    bind('hotbar1', K.ONE);
    bind('hotbar2', K.TWO);
    bind('hotbar3', K.THREE);
    bind('hotbar4', K.FOUR);
    bind('inventory', K.TAB, K.I);
    bind('pause', K.ESC);
    bind('minimap', K.M);
    kb.addCapture([K.TAB, K.SPACE, K.UP, K.DOWN, K.LEFT, K.RIGHT]);
  }

  isDown(action: Action): boolean {
    if (action === 'attack') return this.scene.input.activePointer.leftButtonDown();
    if (action === 'ability1') return this.scene.input.activePointer.rightButtonDown();
    return (this.keys[action] ?? []).some((k) => k.isDown);
  }

  justDown(action: Action): boolean {
    return (this.keys[action] ?? []).some((k) => Phaser.Input.Keyboard.JustDown(k));
  }

  /** Normalized movement vector from held keys. */
  moveVector(): Phaser.Math.Vector2 {
    const v = new Phaser.Math.Vector2(
      (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0),
      (this.isDown('down') ? 1 : 0) - (this.isDown('up') ? 1 : 0),
    );
    return v.lengthSq() > 0 ? v.normalize() : v;
  }

  /** World position of the mouse cursor. */
  aimWorld(cam: Phaser.Cameras.Scene2D.Camera): Phaser.Math.Vector2 {
    const p = this.scene.input.activePointer;
    const out = cam.getWorldPoint(p.x, p.y);
    return new Phaser.Math.Vector2(out.x, out.y);
  }
}
