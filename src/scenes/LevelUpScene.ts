import Phaser from 'phaser';
import { G } from '../core/state';
import { BLESSINGS } from '../data/blessings';
import { ORDERS } from '../data/orders';
import { Rng } from '../core/rng';
import { css, UI, RARITY_COLOR } from '../gfx/palettes';
import { sound } from '../audio/sound';
import type { BlessingDef, BlessingPool } from '../types';
import type { GameScene } from './GameScene';

const POOL_NAMES: Record<BlessingPool, string> = {
  gale: 'Gale', ember: 'Ember', verdant: 'Verdant', dusk: 'Dusk', aureth: 'Aureth',
};
const POOL_TINT: Record<BlessingPool, number> = {
  gale: 0x5fd8c8, ember: 0xf28b4e, verdant: 0x8fd457, dusk: 0xb07ee8, aureth: 0xf2c14e,
};

/** Echo Blessing choice — launched on level-up and at shrines; pauses the game. */
export class LevelUpScene extends Phaser.Scene {
  private shrine = false;
  private rerollBtn?: Phaser.GameObjects.Text;
  private cards: Phaser.GameObjects.Container[] = [];

  constructor() { super('LevelUp'); }

  init(data: { shrine: boolean }): void { this.shrine = data?.shrine ?? false; }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x07060d, 0.78).setOrigin(0);
    const run = G.run!;
    const order = ORDERS[run.orderId];

    this.add.text(W / 2, 90, this.shrine ? 'A SHRINE OF THE SWORN' : `${order.echoName.toUpperCase()} OFFERS A BLESSING`, {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: css(UI.text), letterSpacing: 4,
    }).setOrigin(0.5);
    this.add.text(W / 2, 124, this.shrine ? 'The old stone still remembers how to give.' : `"Take what the storm taught me."`, {
      fontFamily: 'Georgia, serif', fontSize: '15px', fontStyle: 'italic', color: css(UI.textDim),
    }).setOrigin(0.5);

    this.deal();

    if (this.shrine && G.meta.haven.archive && !this.registry.get(`reroll-${run.level}`)) {
      this.rerollBtn = this.add.text(W / 2, H - 70, '[ consult the Archive — reroll ]', {
        fontFamily: 'monospace', fontSize: '14px', color: css(UI.gold),
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      this.rerollBtn.on('pointerdown', () => {
        this.registry.set(`reroll-${run.level}`, true);
        this.rerollBtn?.destroy();
        sound.ui();
        this.deal(true);
      });
    }
  }

  private deal(reroll = false): void {
    for (const c of this.cards) c.destroy();
    this.cards = [];
    const W = this.scale.width, H = this.scale.height;
    const run = G.run!;
    const rng = new Rng(`${run.seed}-bless-${run.level}-${run.playerLevel}-${run.blessings.length}${reroll ? '-r' : ''}`);

    const available = BLESSINGS.filter((b) => !run.blessings.includes(b.id));
    const poolWeight = (b: BlessingDef): number => {
      const bonded: Record<string, BlessingPool> = { galewarden: 'gale', emberbinder: 'ember', verdant: 'verdant', duskweaver: 'dusk' };
      const rarityW = b.rarity === 'common' ? 6 : b.rarity === 'fine' ? 3 : 1;
      const affW = b.pool === bonded[run.orderId] ? 3 : b.pool === 'aureth' ? 2 : 1;
      return rarityW * affW;
    };
    let count = this.shrine && run.sigils.includes('sg-silence') ? 1 : 3;
    const choices: BlessingDef[] = [];
    let guard = 0;
    while (choices.length < count && guard++ < 60 && available.length > choices.length) {
      const pick = rng.weighted(available.filter((b) => !choices.includes(b)), poolWeight);
      choices.push(pick);
    }
    if (!choices.length) { this.close(); return; }

    const cw = 250, gap = 30;
    const total = choices.length * cw + (choices.length - 1) * gap;
    choices.forEach((b, i) => {
      const x = W / 2 - total / 2 + i * (cw + gap) + cw / 2;
      const y = H / 2 + 30;
      const c = this.add.container(x, y);
      const panel = this.add.nineslice(0, 0, 'ui-panel', 0, cw, 240, 12, 12, 12, 12);
      const tint = POOL_TINT[b.pool];
      const title = this.add.text(0, -86, b.name, {
        fontFamily: 'Georgia, serif', fontSize: '19px', color: css(RARITY_COLOR[b.rarity]), align: 'center', wordWrap: { width: cw - 30 },
      }).setOrigin(0.5, 0);
      const poolT = this.add.text(0, -104, `${POOL_NAMES[b.pool]} · ${b.rarity}`, {
        fontFamily: 'monospace', fontSize: '11px', color: css(tint),
      }).setOrigin(0.5);
      const desc = this.add.text(0, -30, b.desc, {
        fontFamily: 'Georgia, serif', fontSize: '14px', color: css(UI.text), align: 'center', wordWrap: { width: cw - 36 }, lineSpacing: 5,
      }).setOrigin(0.5, 0);
      const glow = this.add.image(0, 0, 'p-soft').setScale(3.4, 3.2).setTint(tint).setAlpha(0.06).setBlendMode(Phaser.BlendModes.ADD);
      c.add([glow, panel, poolT, title, desc]);
      c.setSize(cw, 240);
      c.setInteractive({ useHandCursor: true });
      c.on('pointerover', () => { panel.setTint(tint); glow.setAlpha(0.16); });
      c.on('pointerout', () => { panel.clearTint(); glow.setAlpha(0.06); });
      c.on('pointerdown', () => this.choose(b));
      c.setAlpha(0).setY(y + 16);
      this.tweens.add({ targets: c, alpha: 1, y, duration: 250, delay: i * 90, ease: 'Cubic.easeOut' });
      this.cards.push(c);
    });
  }

  private choose(b: BlessingDef): void {
    const run = G.run!;
    run.blessings.push(b.id);
    sound.levelup();
    const game = this.scene.get('Game') as GameScene;
    game.invalidateStats();
    game.player.emitAll();
    G.save();
    this.close();
  }

  private close(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
