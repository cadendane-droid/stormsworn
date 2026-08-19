import Phaser from 'phaser';
import { G } from '../core/state';
import { bus } from '../core/events';
import { ITEMS } from '../data/items';
import { ORDERS } from '../data/orders';
import { css, UI, RARITY_COLOR } from '../gfx/palettes';
import type { GameScene } from './GameScene';

/** HUD overlay — runs parallel to GameScene, listens to the event bus. */
export class UIScene extends Phaser.Scene {
  private bars!: Phaser.GameObjects.Graphics;
  private hp = { v: 100, m: 100 };
  private glow = { v: 30, m: 100 };
  private stam = { v: 3, m: 3 };
  private xp = { v: 0, n: 40, level: 1 };
  private shards = { dun: 0, lit: 0 };
  private objective!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private shardText!: Phaser.GameObjects.Text;
  private hotbarIcons: (Phaser.GameObjects.Image | null)[] = [null, null, null, null];
  private hotbarQty: Phaser.GameObjects.Text[] = [];
  private hotbarCd: { at: number; ms: number }[] = [{ at: 0, ms: 0 }, { at: 0, ms: 0 }, { at: 0, ms: 0 }, { at: 0, ms: 0 }];
  private toasts: Phaser.GameObjects.Text[] = [];
  private unsubs: (() => void)[] = [];
  private bossBar!: Phaser.GameObjects.Graphics;
  private stormLabel!: Phaser.GameObjects.Text;

  constructor() { super('UI'); }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    this.bars = this.add.graphics();
    this.bossBar = this.add.graphics();

    // panels
    this.add.nineslice(12, H - 96, 'ui-panel', 0, 250, 86, 12, 12, 12, 12).setOrigin(0, 0).setAlpha(0.92);

    // order emblem + level
    const run = G.run;
    if (run) this.add.image(34, H - 74, `emblem-${run.orderId}`).setScale(1.6);
    this.levelText = this.add.text(52, H - 82, '', { fontFamily: 'monospace', fontSize: '13px', color: css(UI.text) });

    this.shardText = this.add.text(52, H - 30, '', { fontFamily: 'monospace', fontSize: '12px', color: css(UI.textDim) });

    // objective + storm status (top-left)
    this.add.nineslice(12, 12, 'ui-panel', 0, 320, 46, 12, 12, 12, 12).setOrigin(0, 0).setAlpha(0.85);
    this.objective = this.add.text(24, 20, '', { fontFamily: 'monospace', fontSize: '13px', color: css(UI.text) });
    this.stormLabel = this.add.text(24, 38, '', { fontFamily: 'monospace', fontSize: '11px', color: css(UI.textDim) });

    // hotbar (bottom center)
    const hbX = W / 2 - (4 * 50) / 2;
    for (let i = 0; i < 4; i++) {
      this.add.image(hbX + i * 50 + 22, H - 40, 'ui-slot-hot');
      this.add.text(hbX + i * 50 + 6, H - 60, String(i + 1), { fontFamily: 'monospace', fontSize: '10px', color: css(UI.textDim) });
      this.hotbarQty.push(this.add.text(hbX + i * 50 + 30, H - 34, '', { fontFamily: 'monospace', fontSize: '11px', color: css(UI.text), stroke: '#07060d', strokeThickness: 3 }).setDepth(5));
    }
    this.refreshHotbar();

    // controls hint
    this.add.text(W - 12, H - 12, 'TAB inventory · M map · E interact/draw glow', {
      fontFamily: 'monospace', fontSize: '10px', color: '#5a5478',
    }).setOrigin(1, 1);

    // event subscriptions
    const sub = <K extends Parameters<typeof bus.on>[0]>(ev: K, fn: Parameters<typeof bus.on<K>>[1]) => {
      this.unsubs.push(bus.on(ev, fn));
    };
    sub('hp:changed', (p) => { this.hp = { v: p.hp, m: p.max }; });
    sub('glow:changed', (p) => { this.glow = { v: p.glow, m: p.max }; });
    sub('stamina:changed', (p) => { this.stam = { v: p.stamina, m: p.max }; });
    sub('xp:changed', (p) => { this.xp = { v: p.xp, n: p.next, level: p.level }; });
    sub('shards:changed', (p) => { this.shards = p; });
    sub('objective:changed', (p) => { this.objective.setText(p.text); });
    sub('inventory:changed', () => this.refreshHotbar());
    sub('toast', (p) => this.toast(p.text, p.color));
    sub('hotbar:used', (p) => {
      if (p.slot >= 0) {
        const item = G.run?.hotbar[p.slot];
        const cd = item ? ITEMS[item.defId].cooldown ?? 1000 : 1000;
        this.hotbarCd[p.slot] = { at: this.time.now, ms: cd };
      }
    });

    this.events.on('shutdown', () => {
      for (const u of this.unsubs) u();
      this.unsubs = [];
    });
  }

  private refreshHotbar(): void {
    const W = this.scale.width, H = this.scale.height;
    const hbX = W / 2 - (4 * 50) / 2;
    const run = G.run;
    for (let i = 0; i < 4; i++) {
      this.hotbarIcons[i]?.destroy();
      this.hotbarIcons[i] = null;
      const item = run?.hotbar[i];
      if (item) {
        this.hotbarIcons[i] = this.add.image(hbX + i * 50 + 22, H - 40, ITEMS[item.defId].icon).setScale(1.3).setDepth(4);
        this.hotbarQty[i].setText(item.qty > 1 ? String(item.qty) : '');
      } else {
        this.hotbarQty[i].setText('');
      }
    }
  }

  private toast(text: string, color = 0xe8e4f0): void {
    const W = this.scale.width;
    const t = this.add.text(W / 2, 92, text, {
      fontFamily: 'monospace', fontSize: '14px', color: css(color),
      backgroundColor: '#151327dd', padding: { x: 12, y: 6 },
    }).setOrigin(0.5).setDepth(60).setAlpha(0);
    this.toasts.push(t);
    // stack downward
    this.toasts.forEach((tt, i) => tt.setY(92 + (this.toasts.length - 1 - i) * 30));
    this.tweens.add({ targets: t, alpha: 1, duration: 180 });
    this.tweens.add({
      targets: t, alpha: 0, delay: 2600, duration: 400,
      onComplete: () => { this.toasts = this.toasts.filter((x) => x !== t); t.destroy(); },
    });
  }

  update(): void {
    const W = this.scale.width, H = this.scale.height;
    const g = this.bars;
    g.clear();

    const bar = (x: number, y: number, w: number, h: number, p: number, color: number, back = 0x0c0a18) => {
      g.fillStyle(back, 1); g.fillRect(x, y, w, h);
      g.fillStyle(color, 1); g.fillRect(x, y, w * Phaser.Math.Clamp(p, 0, 1), h);
      g.lineStyle(1, 0x3d3a66, 1); g.strokeRect(x, y, w, h);
    };

    // vitals
    bar(52, H - 66, 190, 11, this.hp.v / this.hp.m, UI.health);
    bar(52, H - 52, 190, 9, this.glow.v / this.glow.m, UI.glow);
    // stamina pips
    for (let i = 0; i < this.stam.m; i++) {
      g.fillStyle(i < this.stam.v ? UI.stamina : 0x0c0a18, 1);
      g.fillRect(52 + i * 16, H - 40, 12, 6);
      g.lineStyle(1, 0x3d3a66, 1); g.strokeRect(52 + i * 16, H - 40, 12, 6);
    }
    // xp
    bar(12, H - 8, W - 24, 4, this.xp.n ? this.xp.v / this.xp.n : 0, UI.xp, 0x0c0a18);

    this.levelText.setText(`${G.run ? ORDERS[G.run.orderId].name : ''}  ·  Lv ${this.xp.level}  ·  Depth ${G.run?.level ?? 1}`);
    this.shardText.setText(`◇ ${this.shards.dun} dun   ◆ ${this.shards.lit} lit`);

    // hotbar cooldown sweeps
    const hbX = W / 2 - (4 * 50) / 2;
    for (let i = 0; i < 4; i++) {
      const cd = this.hotbarCd[i];
      const left = cd.at + cd.ms - this.time.now;
      if (left > 0 && cd.ms > 0) {
        const p = left / cd.ms;
        g.fillStyle(0x07060d, 0.7);
        g.fillRect(hbX + i * 50 + 2, H - 60 + (1 - p) * 0, 40, 40 * p);
      }
    }

    // storm horizon bar (top center)
    const game = this.scene.get('Game') as GameScene;
    if (game?.storm) {
      const storm = game.storm;
      const bw = 260;
      const x = W / 2 - bw / 2;
      g.fillStyle(0x0c0a18, 0.8); g.fillRect(x, 14, bw, 10);
      if (storm.phase === 'calm') {
        g.fillStyle(0x3d3a66, 1); g.fillRect(x, 14, bw * storm.progress(), 10);
        const mins = Math.floor(storm.left / 60000), secs = Math.floor((storm.left % 60000) / 1000);
        this.stormLabel.setText(`storm in ${mins}:${String(secs).padStart(2, '0')}`);
      } else if (storm.phase === 'warning') {
        const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 150);
        g.fillStyle(Phaser.Display.Color.GetColor(242, 193 - pulse * 100, 78), 1);
        g.fillRect(x, 14, bw, 10);
        this.stormLabel.setText(storm.isNull ? 'THE NULLSTORM APPROACHES — find shelter' : 'THE WORLDSTORM APPROACHES — shelter, or drink it');
      } else {
        g.fillStyle(storm.isNull ? 0x9a4444 : 0xe25555, 0.6 + storm.intensity * 0.4);
        g.fillRect(x, 14, bw, 10);
        this.stormLabel.setText(storm.isNull ? 'THE NULLSTORM' : 'THE WORLDSTORM');
      }
      g.lineStyle(1, 0x3d3a66, 1); g.strokeRect(x, 14, bw, 10);

      // boss bar
      this.bossBar.clear();
      const boss = game.enemies?.getChildren().find((e) => (e as { isBoss?: boolean }).isBoss && e.active) as { hp: number; maxHp: number; bossDef?: { name: string } } | undefined;
      if (boss?.bossDef) {
        const bbw = Math.min(480, W - 200);
        const bx = W / 2 - bbw / 2;
        this.bossBar.fillStyle(0x0c0a18, 0.85); this.bossBar.fillRect(bx, H - 116, bbw, 14);
        this.bossBar.fillStyle(0xe25555, 1); this.bossBar.fillRect(bx + 1, H - 115, (bbw - 2) * Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1), 12);
        this.bossBar.lineStyle(1, 0xe25555, 0.8); this.bossBar.strokeRect(bx, H - 116, bbw, 14);
      }
    }
  }
}
