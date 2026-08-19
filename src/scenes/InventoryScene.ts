import Phaser from 'phaser';
import { G } from '../core/state';
import { bus } from '../core/events';
import { ITEMS } from '../data/items';
import { affixById } from '../data/affixes';
import { ORDERS } from '../data/orders';
import { css, UI, RARITY_COLOR } from '../gfx/palettes';
import { sound } from '../audio/sound';
import type { EquipSlot, ItemInstance } from '../types';
import type { GameScene } from './GameScene';

type Loc = { type: 'inv'; i: number } | { type: 'hotbar'; i: number } | { type: 'equip'; slot: EquipSlot };

interface SlotView { loc: Loc; x: number; y: number; icon?: Phaser.GameObjects.Image; qty?: Phaser.GameObjects.Text; frame: Phaser.GameObjects.Image }

/** The inventory — opening it pauses the entire game (scene pause = timers frozen). */
export class InventoryScene extends Phaser.Scene {
  private slots: SlotView[] = [];
  private held: ItemInstance | null = null;
  private heldFrom: Loc | null = null;
  private heldIcon?: Phaser.GameObjects.Image;
  private tooltip!: Phaser.GameObjects.Container;
  private statsText!: Phaser.GameObjects.Text;

  constructor() { super('Inventory'); }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x07060d, 0.82).setOrigin(0).setInteractive();
    this.slots = [];
    this.held = null; this.heldFrom = null;

    const panelW = 760, panelH = 480;
    const px = W / 2 - panelW / 2, py = H / 2 - panelH / 2;
    this.add.nineslice(W / 2, H / 2, 'ui-panel', 0, panelW, panelH, 12, 12, 12, 12);
    this.add.text(W / 2, py + 22, '— WHAT YOU CARRY —', {
      fontFamily: 'Georgia, serif', fontSize: '20px', color: css(UI.text), letterSpacing: 4,
    }).setOrigin(0.5);
    this.add.text(W / 2, py + 44, 'left-click move · right-click equip/use · TAB close', {
      fontFamily: 'monospace', fontSize: '11px', color: css(UI.textDim),
    }).setOrigin(0.5);

    // ---- paper-doll (left) ----
    const run = G.run!;
    const order = ORDERS[run.orderId];
    const eqX = px + 100, eqY = py + 110;
    this.add.text(eqX, eqY - 34, order.name.toUpperCase(), { fontFamily: 'monospace', fontSize: '13px', color: css(order.tint) }).setOrigin(0.5);
    this.add.sprite(eqX, eqY + 78, `player-${run.orderId}`, 0).setScale(3);
    const equipDefs: { slot: EquipSlot; label: string; dy: number }[] = [
      { slot: 'weapon', label: 'weapon', dy: 0 },
      { slot: 'armor', label: 'armor', dy: 52 },
      { slot: 'trinket1', label: 'trinket', dy: 104 },
      { slot: 'trinket2', label: 'trinket', dy: 156 },
    ];
    for (const ed of equipDefs) {
      this.makeSlot({ type: 'equip', slot: ed.slot }, eqX + 92, eqY + ed.dy);
      this.add.text(eqX + 92, eqY + ed.dy + 26, ed.label, { fontFamily: 'monospace', fontSize: '9px', color: css(UI.textDim) }).setOrigin(0.5, 0);
    }

    // ---- grid (center) 5x4 ----
    const gx = px + 300, gy = py + 100;
    for (let i = 0; i < 20; i++) {
      const cx = gx + (i % 5) * 48, cy = gy + Math.floor(i / 5) * 48;
      this.makeSlot({ type: 'inv', i }, cx, cy);
    }

    // ---- hotbar (bottom of panel) ----
    this.add.text(gx + 96, py + panelH - 118, 'HOTBAR  (1–4, consumables)', { fontFamily: 'monospace', fontSize: '10px', color: css(UI.textDim) }).setOrigin(0.5);
    for (let i = 0; i < 4; i++) {
      this.makeSlot({ type: 'hotbar', i }, gx + 24 + i * 48, py + panelH - 88);
    }

    // ---- stats (right) ----
    this.add.text(px + panelW - 130, py + 82, 'THE BOND', { fontFamily: 'monospace', fontSize: '12px', color: css(UI.glow) }).setOrigin(0.5);
    this.statsText = this.add.text(px + panelW - 210, py + 100, '', {
      fontFamily: 'monospace', fontSize: '12px', color: css(UI.text), lineSpacing: 7,
    });

    // tooltip
    this.tooltip = this.add.container(0, 0).setDepth(50).setVisible(false);

    // held item follows pointer
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.heldIcon?.setPosition(p.x, p.y);
      this.positionTooltip(p);
    });

    const close = () => this.close();
    this.input.keyboard!.on('keydown-TAB', (ev: KeyboardEvent) => { ev.preventDefault(); close(); });
    this.input.keyboard!.on('keydown-I', close);
    this.input.keyboard!.on('keydown-ESC', close);

    this.refresh();
  }

  private itemAt(loc: Loc): ItemInstance | null {
    const run = G.run!;
    if (loc.type === 'inv') return run.inventory[loc.i];
    if (loc.type === 'hotbar') return run.hotbar[loc.i];
    return run.equipment[loc.slot] ?? null;
  }

  private setAt(loc: Loc, item: ItemInstance | null): void {
    const run = G.run!;
    if (loc.type === 'inv') run.inventory[loc.i] = item;
    else if (loc.type === 'hotbar') run.hotbar[loc.i] = item;
    else if (item === null) delete run.equipment[loc.slot];
    else run.equipment[loc.slot] = item;
  }

  private accepts(loc: Loc, item: ItemInstance): boolean {
    const def = ITEMS[item.defId];
    if (loc.type === 'inv') return true;
    if (loc.type === 'hotbar') return def.kind === 'consumable';
    if (loc.slot === 'weapon') return def.kind === 'weapon';
    if (loc.slot === 'armor') return def.kind === 'armor';
    return def.kind === 'trinket';
  }

  private makeSlot(loc: Loc, x: number, y: number): void {
    const frame = this.add.image(x, y, 'ui-slot').setInteractive({ useHandCursor: true });
    const view: SlotView = { loc, x, y, frame };
    this.slots.push(view);
    frame.on('pointerover', () => {
      frame.setTint(0x5fd8c8);
      const item = this.itemAt(loc);
      if (item && !this.held) this.showTooltip(item);
    });
    frame.on('pointerout', () => { frame.clearTint(); this.tooltip.setVisible(false); });
    frame.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.rightButtonDown()) this.quickAction(loc);
      else this.clickSlot(loc);
    });
  }

  private clickSlot(loc: Loc): void {
    const there = this.itemAt(loc);
    if (this.held) {
      if (!this.accepts(loc, this.held)) { sound.deny(); return; }
      // stack merge
      if (there && there.defId === this.held.defId && ITEMS[there.defId].stack) {
        const cap = ITEMS[there.defId].stack!;
        const take = Math.min(cap - there.qty, this.held.qty);
        there.qty += take; this.held.qty -= take;
        if (this.held.qty <= 0) { this.held = null; this.heldFrom = null; }
      } else {
        this.setAt(loc, this.held);
        this.held = there;
      }
      this.afterChange();
    } else if (there) {
      this.held = there;
      this.heldFrom = loc;
      this.setAt(loc, null);
      this.afterChange();
    }
    sound.ui();
  }

  /** Right-click: equip equipment / use consumable. */
  private quickAction(loc: Loc): void {
    const item = this.itemAt(loc);
    if (!item) return;
    const def = ITEMS[item.defId];
    const run = G.run!;
    const game = this.scene.get('Game') as GameScene;
    if (def.kind === 'consumable' && loc.type !== 'hotbar') {
      // move to first free/matching hotbar slot
      for (let i = 0; i < 4; i++) {
        const h = run.hotbar[i];
        if (h && h.defId === item.defId && def.stack && h.qty < def.stack) {
          const take = Math.min(def.stack - h.qty, item.qty);
          h.qty += take; item.qty -= take;
          if (item.qty <= 0) this.setAt(loc, null);
          this.afterChange(); sound.ui(); return;
        }
      }
      for (let i = 0; i < 4; i++) {
        if (!run.hotbar[i]) { run.hotbar[i] = item; this.setAt(loc, null); this.afterChange(); sound.ui(); return; }
      }
      sound.deny();
    } else if (def.kind === 'weapon' || def.kind === 'armor' || def.kind === 'trinket') {
      if (loc.type === 'equip') {
        // unequip → first free inv slot
        const free = run.inventory.findIndex((s) => s === null);
        if (free === -1) { sound.deny(); return; }
        run.inventory[free] = item;
        this.setAt(loc, null);
      } else {
        const slot: EquipSlot = def.kind === 'weapon' ? 'weapon' : def.kind === 'armor' ? 'armor'
          : !run.equipment.trinket1 ? 'trinket1' : !run.equipment.trinket2 ? 'trinket2' : 'trinket1';
        const prev = run.equipment[slot] ?? null;
        run.equipment[slot] = item;
        this.setAt(loc, prev);
      }
      game.invalidateStats();
      game.player.emitAll();
      this.afterChange();
      sound.chest();
    }
  }

  private afterChange(): void {
    const game = this.scene.get('Game') as GameScene;
    game.invalidateStats();
    G.save();
    bus.emit('inventory:changed');
    this.refresh();
  }

  private refresh(): void {
    for (const s of this.slots) {
      s.icon?.destroy(); s.icon = undefined;
      s.qty?.destroy(); s.qty = undefined;
      const item = this.itemAt(s.loc);
      if (item) {
        s.icon = this.add.image(s.x, s.y, ITEMS[item.defId].icon).setScale(1.3);
        if (item.rarity !== 'common') s.frame.setTint(RARITY_COLOR[item.rarity]).setAlpha(1);
        if (item.qty > 1) {
          s.qty = this.add.text(s.x + 14, s.y + 6, String(item.qty), {
            fontFamily: 'monospace', fontSize: '11px', color: css(UI.text), stroke: '#07060d', strokeThickness: 3,
          });
        }
      }
    }
    // held icon
    this.heldIcon?.destroy(); this.heldIcon = undefined;
    if (this.held) {
      const p = this.input.activePointer;
      this.heldIcon = this.add.image(p.x, p.y, ITEMS[this.held.defId].icon).setScale(1.5).setDepth(60).setAlpha(0.9);
    }
    // stats
    const st = (this.scene.get('Game') as GameScene).playerStats();
    const run = G.run!;
    this.statsText.setText([
      `health   ${Math.round((this.scene.get('Game') as GameScene).player.hp)} / ${st.maxHealth}`,
      `glow     ${Math.round((this.scene.get('Game') as GameScene).player.glow)} / ${st.maxGlow}`,
      `damage   ${Math.round(st.damage * 100)}%`,
      `crit     ${Math.round(st.critChance * 100)}% ×${st.critMult.toFixed(2)}`,
      `armor    ${Math.round(st.armor)}`,
      `speed    ${Math.round(st.moveSpeed)}`,
      ``,
      `vow      ${'I'.repeat(run.vowTier)}`,
      `blessings ${run.blessings.length}`,
      `depth    ${run.level}`,
    ].join('\n'));
  }

  private showTooltip(item: ItemInstance): void {
    this.tooltip.removeAll(true);
    const def = ITEMS[item.defId];
    const lines: { text: string; color: string; style?: string }[] = [
      { text: def.name, color: css(RARITY_COLOR[item.rarity]) },
      { text: `${item.rarity} ${def.kind}`, color: css(UI.textDim) },
      { text: def.desc, color: css(UI.text) },
    ];
    for (const ra of item.affixes) {
      const af = affixById(ra.id);
      if (af) lines.push({ text: `${af.name}: ${af.desc(ra.value)}`, color: css(UI.glow) });
    }
    lines.push({ text: `“${def.flavor}”`, color: css(UI.textDim), style: 'italic' });

    let y = 8;
    const texts: Phaser.GameObjects.Text[] = [];
    for (const l of lines) {
      const t = this.add.text(10, y, l.text, {
        fontFamily: l.style === 'italic' ? 'Georgia, serif' : 'monospace',
        fontStyle: l.style ?? 'normal',
        fontSize: '12px', color: l.color, wordWrap: { width: 240 },
      });
      texts.push(t);
      y += t.height + 4;
    }
    const bg = this.add.rectangle(0, 0, 260, y + 8, 0x0c0a18, 0.96).setOrigin(0).setStrokeStyle(1, 0x3d3a66);
    this.tooltip.add([bg, ...texts]);
    this.tooltip.setVisible(true);
    this.positionTooltip(this.input.activePointer);
  }

  private positionTooltip(p: Phaser.Input.Pointer): void {
    if (!this.tooltip.visible) return;
    const W = this.scale.width;
    this.tooltip.setPosition(Math.min(p.x + 16, W - 280), p.y + 12);
  }

  private close(): void {
    // return held item to origin or first free slot
    if (this.held) {
      const run = G.run!;
      if (this.heldFrom && !this.itemAt(this.heldFrom)) this.setAt(this.heldFrom, this.held);
      else {
        const free = run.inventory.findIndex((s) => s === null);
        if (free !== -1) run.inventory[free] = this.held;
        else run.hotbar[run.hotbar.findIndex((s) => s === null)] = this.held;
      }
      this.held = null;
      G.save();
      bus.emit('inventory:changed');
    }
    sound.ui();
    this.scene.stop();
    this.scene.resume('Game');
  }
}
