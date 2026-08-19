import Phaser from 'phaser';
import { G } from '../core/state';
import { randomSeed } from '../core/rng';
import { ORDERS, ORDER_LIST } from '../data/orders';
import { SIGILS } from '../data/sigils';
import { talentsFor } from '../data/talents';
import { LORE, loreById } from '../data/lore';
import { ENEMIES } from '../data/enemies';
import { BOSSES } from '../data/bosses';
import { css, UI, ORDER_TINT } from '../gfx/palettes';
import { sound } from '../audio/sound';
import type { HavenState, OrderId } from '../types';

interface Station { x: number; y: number; label: string; hint: string; action: () => void; light?: Phaser.GameObjects.Light; sprite?: Phaser.GameObjects.Sprite }

const DISTRICTS: { key: keyof HavenState; name: string; cost: number; desc: string; x: number; y: number }[] = [
  { key: 'forge', name: 'The Forge', cost: 30, desc: 'The Shardwrights return. Begin runs with a tempered weapon.', x: 200, y: 300 },
  { key: 'apothecary', name: 'The Apothecary', cost: 40, desc: 'Deeper draughts: start with 3 salves, potions grow stronger in the wild.', x: 240, y: 470 },
  { key: 'archive', name: 'The Archive', cost: 50, desc: 'The Chorus settle in. Reroll shrine blessings once per depth.', x: 500, y: 190 },
  { key: 'vowhall', name: 'The Vowhall', cost: 60, desc: 'Challenge Sigils: harder runs, richer fragments.', x: 800, y: 190 },
  { key: 'roost', name: 'The Roost', cost: 25, desc: 'A gleammote takes a liking to you and follows you into the dark.', x: 430, y: 540 },
];

/** The Last Haven — hub: districts, talents, codex, and the run-start Waygate. */
export class HavenScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private stations: Station[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private modal?: Phaser.GameObjects.Container;
  private fragText!: Phaser.GameObjects.Text;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private seed = '';
  private chosenOrder: OrderId = 'galewarden';
  private chosenSigils = new Set<string>();
  private pet?: Phaser.GameObjects.Image;

  constructor() { super('Haven'); }

  create(): void {
    const W = this.scale.width, H = this.scale.height;
    this.stations = [];
    this.modal = undefined;
    this.seed = randomSeed();
    if (!G.meta.unlockedOrders.includes(this.chosenOrder)) this.chosenOrder = 'galewarden';
    sound.stopMusic();
    sound.startMusic(65.4, false); // haven: warmer, major-ish drone

    // ---- backdrop: hollow mountain ----
    const g = this.add.graphics();
    g.fillGradientStyle(0x0a0814, 0x0a0814, 0x151327, 0x1a1440, 1);
    g.fillRect(0, 0, W, H);
    // aurora through the mountain's eye
    for (let i = 0; i < 3; i++) {
      const band = this.add.image(W / 2 + (i - 1) * 160, 90, 'p-soft')
        .setScale(10, 1.6).setTint([0x1b4a44, 0x2d2a5a, 0x1e3a55][i]).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: band, x: band.x + 40, duration: 8000 + i * 2000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // floor
    g.fillStyle(0x1c1830, 1);
    g.fillEllipse(W / 2, H / 2 + 110, W * 0.86, H * 0.62);
    g.fillStyle(0x232045, 1);
    g.fillEllipse(W / 2, H / 2 + 110, W * 0.8, H * 0.56);
    g.lineStyle(2, 0x3d3a66, 0.6);
    g.strokeEllipse(W / 2, H / 2 + 110, W * 0.8, H * 0.56);

    this.lights.enable();
    this.lights.setAmbientColor(0x9a90b8);

    // drifting motes
    this.add.particles(0, 0, 'p-mote', {
      x: { min: 100, max: W - 100 }, y: { min: 200, max: H - 60 },
      lifespan: 8000, quantity: 1, frequency: 400,
      alpha: { start: 0.55, end: 0 }, scale: { min: 0.2, max: 0.7 },
      tint: [0xf2c14e, 0x5fd8c8], speedY: { min: -10, max: -3 },
      blendMode: Phaser.BlendModes.ADD,
    });

    this.add.text(W / 2, 34, 'THE LAST HAVEN', {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: css(UI.text), letterSpacing: 10,
    }).setOrigin(0.5).setShadow(0, 0, css(UI.glow), 16, false, true);
    this.fragText = this.add.text(W / 2, 66, '', { fontFamily: 'monospace', fontSize: '14px', color: css(UI.gold) }).setOrigin(0.5);

    // ---- Nine Warden statues along the top rim ----
    for (let i = 0; i < 9; i++) {
      const sx = W / 2 + (i - 4) * 90;
      const sy = 150 + Math.abs(i - 4) * 6;
      const st = this.add.sprite(sx, sy, 'statue').setPipeline('Light2D').setDepth(sy);
      const has = G.meta.wardenBoons.includes(i + 1);
      if (has) this.lights.addLight(sx, sy - 10, 60, 0x5fd8c8, 0.7);
      else st.setTint(0x777088);
      if (i === 7) st.setAlpha(0.25); // Isk, the empty plinth
      if (i === 8) st.setFlipX(true).setTint(has ? 0xffffff : 0x554e66); // the Ninth, turned away
    }

    // ---- districts ----
    for (const d of DISTRICTS) {
      const built = G.meta.haven[d.key];
      const spr = this.add.sprite(d.x, d.y, built ? 'brazier-on' : 'brazier-off').setScale(1.6).setPipeline('Light2D').setDepth(d.y);
      const label = this.add.text(d.x, d.y - 34, d.name, {
        fontFamily: 'Georgia, serif', fontSize: '14px', color: built ? css(UI.text) : css(UI.textDim),
      }).setOrigin(0.5);
      void label;
      if (built) this.lights.addLight(d.x, d.y - 8, 130, 0xf28b4e, 1);
      this.stations.push({
        x: d.x, y: d.y, label: d.name, sprite: spr,
        hint: built ? this.builtHint(d.key) : `rebuild — ${d.cost} fragments`,
        action: () => this.districtAction(d.key, d.cost, d.name, d.desc, spr),
      });
    }

    // ---- the Waygate (start run) ----
    const gateX = W - 220, gateY = H / 2 + 130;
    this.add.sprite(gateX, gateY - 16, 'waygate-on').setScale(1.7).setPipeline('Light2D').setDepth(gateY);
    this.lights.addLight(gateX, gateY - 24, 260, 0x5fd8c8, 1.4);
    this.add.particles(gateX, gateY - 18, 'p-mote', {
      lifespan: 1800, frequency: 110, speedY: { min: -26, max: -8 }, speedX: { min: -8, max: 8 },
      scale: { start: 0.7, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: 0x5fd8c8, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(gateY + 1);
    this.stations.push({ x: gateX, y: gateY, label: 'The Waygate', hint: 'set out into Aravel', action: () => this.openGatePanel() });

    // ---- stats obelisk ----
    const obX = W - 130, obY = H - 120;
    this.add.sprite(obX, obY, 'obelisk').setScale(1.5).setPipeline('Light2D').setDepth(obY);
    this.stations.push({ x: obX, y: obY, label: 'The Obelisk', hint: 'what the stone remembers', action: () => this.openStatsPanel() });

    // ---- Echo NPCs (unlocked orders) ----
    const echoSpots: [number, number][] = [[560, 350], [660, 420], [760, 330], [860, 430]];
    ORDER_LIST.forEach((oid, i) => {
      if (!G.meta.unlockedOrders.includes(oid)) return;
      const [ex, ey] = echoSpots[i];
      const o = ORDERS[oid];
      const glow = this.add.image(ex, ey, 'p-core').setScale(1.2).setTint(o.tint).setAlpha(0.8).setBlendMode(Phaser.BlendModes.ADD).setDepth(ey);
      this.tweens.add({ targets: glow, y: ey - 10, scale: 1.45, duration: 1600 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.lights.addLight(ex, ey, 110, o.tint, 0.9);
      this.add.text(ex, ey + 26, o.echoName, { fontFamily: 'Georgia, serif', fontSize: '12px', color: css(o.tint) }).setOrigin(0.5).setDepth(ey);
      this.stations.push({ x: ex, y: ey, label: o.echoName, hint: `speak with ${o.echoTitle} — the Bond`, action: () => this.openTalentPanel(oid) });
    });

    // ---- archive codex station (reachable even unbuilt? codex needs archive) ----
    if (G.meta.haven.archive) {
      this.stations.push({ x: 500, y: 190, label: 'Codex', hint: '', action: () => undefined });
    }

    // ---- player ----
    this.player = this.add.sprite(W / 2 - 100, H / 2 + 150, `player-${this.chosenOrder}`, 0).setDepth(9999).setPipeline('Light2D');
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,E') as Record<string, Phaser.Input.Keyboard.Key>;
    if (G.meta.haven.roost) {
      this.pet = this.add.image(this.player.x - 20, this.player.y - 20, 'p-mote').setScale(1.2).setTint(0xf2c14e).setBlendMode(Phaser.BlendModes.ADD).setDepth(9998);
    }

    this.prompt = this.add.text(0, 0, '', {
      fontFamily: 'monospace', fontSize: '12px', color: css(UI.text),
      backgroundColor: '#151327dd', padding: { x: 8, y: 4 }, align: 'center',
    }).setOrigin(0.5).setDepth(10000).setVisible(false);

    this.add.text(W / 2, H - 18, 'WASD walk · E interact', { fontFamily: 'monospace', fontSize: '11px', color: '#5a5478' }).setOrigin(0.5);

    this.cameras.main.fadeIn(500, 7, 6, 13);
    this.input.once('pointerdown', () => sound.unlock());
    this.input.keyboard!.once('keydown', () => sound.unlock());

    // resume prompt for an unfinished run
    if (G.run) this.openResumePanel();
  }

  private builtHint(key: keyof HavenState): string {
    switch (key) {
      case 'forge': return G.meta.startWeaponTier >= 1 ? 'the forge burns steady' : 'upgrade your starting arm — 60 fragments';
      case 'archive': return 'read the Codex';
      case 'vowhall': return 'sigils are chosen at the Waygate';
      default: return 'the district hums with light';
    }
  }

  private districtAction(key: keyof HavenState, cost: number, name: string, desc: string, spr: Phaser.GameObjects.Sprite): void {
    if (!G.meta.haven[key]) {
      if (G.meta.fragments >= cost) {
        this.confirm(`Rebuild ${name}?`, `${desc}\n\nCost: ${cost} Echo Fragments`, () => {
          G.meta.fragments -= cost;
          G.meta.haven[key] = true;
          G.save();
          sound.vow();
          spr.setTexture('brazier-on');
          this.lights.addLight(spr.x, spr.y - 8, 130, 0xf28b4e, 1);
          this.cameras.main.flash(300, 242, 139, 78);
          const st = this.stations.find((s) => s.sprite === spr);
          if (st) st.hint = this.builtHint(key);
        });
      } else {
        this.toastPanel(`${name}`, `${desc}\n\nYou need ${cost} fragments. You carry ${G.meta.fragments}.`);
      }
      return;
    }
    // built actions
    if (key === 'archive') this.openCodexPanel();
    else if (key === 'forge' && G.meta.startWeaponTier < 1) {
      if (G.meta.fragments >= 60) {
        this.confirm('Commission the Shardwrights?', 'Begin every run with a Stormforged weapon.\n\nCost: 60 Echo Fragments', () => {
          G.meta.fragments -= 60; G.meta.startWeaponTier = 1; G.save(); sound.vow();
        });
      } else this.toastPanel('The Forge', `A stormforged commission costs 60 fragments. You carry ${G.meta.fragments}.`);
    } else this.toastPanel(name, this.builtHint(key));
  }

  update(): void {
    this.fragText.setText(`◆ ${G.meta.fragments} Echo Fragments`);
    if (this.modal) { this.player.anims.stop(); return; }
    const W = this.scale.width, H = this.scale.height;
    const spd = 3.2;
    let vx = 0, vy = 0;
    if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
    if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
    if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
    if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;
    if (vx || vy) {
      const n = Math.hypot(vx, vy);
      this.player.x = Phaser.Math.Clamp(this.player.x + (vx / n) * spd, 90, W - 90);
      this.player.y = Phaser.Math.Clamp(this.player.y + (vy / n) * spd, 190, H - 60);
      const dir = vy < 0 ? 'up' : Math.abs(vx) > Math.abs(vy) ? 'side' : 'down';
      this.player.setFlipX(vx < 0);
      this.player.play(`player-${this.chosenOrder}-walk-${dir}`, true);
    } else {
      this.player.play(`player-${this.chosenOrder}-idle-down`, true);
    }
    this.player.setDepth(this.player.y);

    if (this.pet) {
      this.pet.x += (this.player.x - 22 - this.pet.x) * 0.06;
      this.pet.y += (this.player.y - 24 - this.pet.y) * 0.06;
    }

    // nearest station prompt
    let best: Station | null = null; let bd = 70;
    for (const s of this.stations) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, s.x, s.y);
      if (d < bd) { bd = d; best = s; }
    }
    if (best && best.hint) {
      this.prompt.setVisible(true).setPosition(best.x, best.y - 58).setText(`${best.label}\n[E] ${best.hint}`);
      if (Phaser.Input.Keyboard.JustDown(this.keys.E)) { sound.ui(); best.action(); }
    } else {
      this.prompt.setVisible(false);
    }
  }

  // ==================================================================
  // MODALS
  // ==================================================================
  private closeModal(): void { this.modal?.destroy(); this.modal = undefined; }

  private baseModal(w: number, h: number, title: string): Phaser.GameObjects.Container {
    this.closeModal();
    const W = this.scale.width, H = this.scale.height;
    const c = this.add.container(0, 0).setDepth(20000);
    const dim = this.add.rectangle(0, 0, W, H, 0x07060d, 0.75).setOrigin(0).setInteractive();
    const panel = this.add.nineslice(W / 2, H / 2, 'ui-panel', 0, w, h, 12, 12, 12, 12);
    const t = this.add.text(W / 2, H / 2 - h / 2 + 26, title, {
      fontFamily: 'Georgia, serif', fontSize: '20px', color: css(UI.text), letterSpacing: 3,
    }).setOrigin(0.5);
    const x = this.add.text(W / 2 + w / 2 - 24, H / 2 - h / 2 + 20, '✕', { fontSize: '16px', color: css(UI.textDim) })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    x.on('pointerdown', () => { sound.ui(); this.closeModal(); });
    c.add([dim, panel, t, x]);
    this.modal = c;
    return c;
  }

  private toastPanel(title: string, body: string): void {
    const c = this.baseModal(460, 240, title);
    const W = this.scale.width, H = this.scale.height;
    c.add(this.add.text(W / 2, H / 2 - 30, body, {
      fontFamily: 'Georgia, serif', fontSize: '15px', color: css(UI.text), align: 'center', wordWrap: { width: 400 }, lineSpacing: 6,
    }).setOrigin(0.5));
  }

  private confirm(title: string, body: string, yes: () => void): void {
    const c = this.baseModal(460, 280, title);
    const W = this.scale.width, H = this.scale.height;
    c.add(this.add.text(W / 2, H / 2 - 30, body, {
      fontFamily: 'Georgia, serif', fontSize: '15px', color: css(UI.text), align: 'center', wordWrap: { width: 400 }, lineSpacing: 6,
    }).setOrigin(0.5));
    const btn = this.add.text(W / 2, H / 2 + 80, '[ so be it ]', { fontFamily: 'monospace', fontSize: '16px', color: css(UI.gold) })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => { this.closeModal(); yes(); });
    c.add(btn);
  }

  private openResumePanel(): void {
    const run = G.run!;
    const c = this.baseModal(480, 260, 'AN UNFINISHED ROAD');
    const W = this.scale.width, H = this.scale.height;
    c.add(this.add.text(W / 2, H / 2 - 40, `Your ${ORDERS[run.orderId].name} still stands at depth ${run.level},\nseed ${run.seed}.`, {
      fontFamily: 'Georgia, serif', fontSize: '15px', color: css(UI.text), align: 'center', lineSpacing: 6,
    }).setOrigin(0.5));
    const resume = this.add.text(W / 2, H / 2 + 30, '[ walk back into the storm ]', { fontFamily: 'monospace', fontSize: '16px', color: css(UI.glow) })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    resume.on('pointerdown', () => { sound.ui(); sound.stopMusic(); this.scene.start('Game'); });
    const abandon = this.add.text(W / 2, H / 2 + 70, '[ let it end ]', { fontFamily: 'monospace', fontSize: '13px', color: css(UI.danger) })
      .setOrigin(0.5).setInteractive({ useHandCursor: true });
    abandon.on('pointerdown', () => { sound.ui(); G.endRun(); this.closeModal(); });
    c.add([resume, abandon]);
  }

  private openGatePanel(): void {
    const c = this.baseModal(640, 480, 'THE WAYGATE');
    const W = this.scale.width, H = this.scale.height;
    const px = W / 2 - 290, py = H / 2 - 200;

    // order select
    c.add(this.add.text(px, py + 10, 'WHO WALKS?', { fontFamily: 'monospace', fontSize: '12px', color: css(UI.textDim) }));
    ORDER_LIST.forEach((oid, i) => {
      const o = ORDERS[oid];
      const unlocked = G.meta.unlockedOrders.includes(oid);
      const y = py + 40 + i * 58;
      const box = this.add.rectangle(px + 140, y + 16, 280, 50, this.chosenOrder === oid ? 0x232045 : 0x151327)
        .setStrokeStyle(1, this.chosenOrder === oid ? ORDER_TINT[oid] : 0x3d3a66);
      const em = this.add.image(px + 24, y + 16, `emblem-${oid}`).setScale(1.5).setAlpha(unlocked ? 1 : 0.25);
      const nm = this.add.text(px + 44, y + 2, unlocked ? o.name : '— sealed —', {
        fontFamily: 'Georgia, serif', fontSize: '16px', color: unlocked ? css(ORDER_TINT[oid]) : css(UI.textDim),
      });
      const ds = this.add.text(px + 44, y + 22, unlocked ? o.weapon : o.unlockDesc, {
        fontFamily: 'monospace', fontSize: '10px', color: css(UI.textDim), wordWrap: { width: 230 },
      });
      if (unlocked) {
        box.setInteractive({ useHandCursor: true });
        box.on('pointerdown', () => { sound.ui(); this.chosenOrder = oid; this.player.setTexture(`player-${oid}`, 0); this.openGatePanel(); });
      }
      c.add([box, em, nm, ds]);
    });

    // sigils
    const sx = W / 2 + 40;
    c.add(this.add.text(sx, py + 10, G.meta.haven.vowhall ? 'CHALLENGE SIGILS' : 'SIGILS — rebuild the Vowhall', {
      fontFamily: 'monospace', fontSize: '12px', color: css(UI.textDim),
    }));
    if (G.meta.haven.vowhall) {
      SIGILS.forEach((s, i) => {
        const y = py + 36 + i * 40;
        const on = this.chosenSigils.has(s.id);
        const box = this.add.rectangle(sx + 120, y + 10, 250, 36, on ? 0x2d1a1a : 0x151327)
          .setStrokeStyle(1, on ? 0xe25555 : 0x3d3a66).setInteractive({ useHandCursor: true });
        const nm = this.add.text(sx + 4, y, `${on ? '◈' : '◇'} ${s.name}  +${Math.round(s.mult * 100)}%`, {
          fontFamily: 'monospace', fontSize: '11px', color: on ? css(UI.danger) : css(UI.text),
        });
        const ds = this.add.text(sx + 4, y + 14, s.desc, { fontFamily: 'monospace', fontSize: '9px', color: css(UI.textDim) });
        box.on('pointerdown', () => { sound.ui(); if (on) this.chosenSigils.delete(s.id); else this.chosenSigils.add(s.id); this.openGatePanel(); });
        c.add([box, nm, ds]);
      });
    }

    // seed
    const seedT = this.add.text(W / 2, H / 2 + 170, `seed: ${this.seed}  (click to change)`, {
      fontFamily: 'monospace', fontSize: '12px', color: css(UI.textDim),
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    seedT.on('pointerdown', () => {
      const v = window.prompt('Enter a seed (shareable):', this.seed);
      if (v?.trim()) { this.seed = v.trim().toUpperCase().slice(0, 24); this.openGatePanel(); }
    });
    c.add(seedT);

    const start = this.add.text(W / 2, H / 2 + 205, '[ SPEAK THE FIRST VOW AND GO ]', {
      fontFamily: 'monospace', fontSize: '17px', color: css(UI.gold), letterSpacing: 2,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    start.on('pointerdown', () => {
      sound.vow();
      sound.stopMusic();
      G.newRun(this.chosenOrder, this.seed, [...this.chosenSigils]);
      this.cameras.main.fadeOut(600, 7, 6, 13);
      this.time.delayedCall(620, () => this.scene.start('Game'));
    });
    c.add(start);
  }

  private openTalentPanel(oid: OrderId): void {
    const o = ORDERS[oid];
    const c = this.baseModal(720, 520, `${o.echoName.toUpperCase()} — THE BOND`);
    const W = this.scale.width, H = this.scale.height;
    c.add(this.add.text(W / 2, H / 2 - 218, `"${o.greeting.split('"')[1] ?? o.fantasy}"`, {
      fontFamily: 'Georgia, serif', fontSize: '13px', fontStyle: 'italic', color: css(UI.textDim), align: 'center', wordWrap: { width: 620 },
    }).setOrigin(0.5));

    const owned = G.meta.talents[oid] ?? [];
    const nodes = talentsFor(oid);
    const ox = W / 2 - 240, oy = H / 2 - 160;
    for (const t of nodes) {
      const x = ox + t.col * 240, y = oy + t.tier * 88;
      const has = owned.includes(t.id);
      const canBuy = !has && (!t.requires || owned.includes(t.requires)) && G.meta.fragments >= t.cost;
      const locked = !has && t.requires && !owned.includes(t.requires);
      const box = this.add.rectangle(x, y, 210, 72, has ? 0x1b3a34 : 0x151327)
        .setStrokeStyle(1, has ? ORDER_TINT[oid] : canBuy ? 0xf2c14e : 0x3d3a66);
      const nm = this.add.text(x - 96, y - 28, t.name, {
        fontFamily: 'Georgia, serif', fontSize: '13px', color: has ? css(ORDER_TINT[oid]) : locked ? css(UI.textDim) : css(UI.text),
      });
      const ds = this.add.text(x - 96, y - 10, t.desc, {
        fontFamily: 'monospace', fontSize: '9px', color: css(UI.textDim), wordWrap: { width: 190 },
      });
      const cost = this.add.text(x + 96, y + 22, has ? 'bonded' : `◆ ${t.cost}`, {
        fontFamily: 'monospace', fontSize: '10px', color: has ? css(ORDER_TINT[oid]) : canBuy ? css(UI.gold) : css(UI.textDim),
      }).setOrigin(1);
      if (t.tier > 0) {
        const line = this.add.rectangle(x, y - 44, 2, 16, owned.includes(t.requires!) ? ORDER_TINT[oid] : 0x3d3a66).setAlpha(0.6);
        c.add(line);
      }
      if (canBuy) {
        box.setInteractive({ useHandCursor: true });
        box.on('pointerdown', () => {
          G.meta.fragments -= t.cost;
          if (!G.meta.talents[oid]) G.meta.talents[oid] = [];
          G.meta.talents[oid].push(t.id);
          G.save();
          sound.levelup();
          this.openTalentPanel(oid);
        });
      }
      c.add([box, nm, ds, cost]);
    }
  }

  private openCodexPanel(category: string = 'history'): void {
    const c = this.baseModal(860, 540, 'THE CODEX OF THE LAST HAVEN');
    const W = this.scale.width, H = this.scale.height;
    const cats = ['history', 'echoes', 'wardens', 'places', 'flora', 'bestiary'] as const;
    const known = (id: string): boolean => G.meta.codex.includes(id) ||
      (id.startsWith('b-') && G.meta.bestiary.includes(id.slice(2)));

    cats.forEach((cat, i) => {
      const x = W / 2 - 360 + i * 122;
      const t = this.add.text(x, H / 2 - 218, cat.toUpperCase(), {
        fontFamily: 'monospace', fontSize: '12px', color: cat === category ? css(UI.gold) : css(UI.textDim),
      }).setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => { sound.ui(); this.openCodexPanel(cat); });
      c.add(t);
    });

    const entries = LORE.filter((l) => l.category === category);
    const found = entries.filter((l) => known(l.id));
    c.add(this.add.text(W / 2 + 360, H / 2 - 218, `${found.length}/${entries.length}`, {
      fontFamily: 'monospace', fontSize: '12px', color: css(UI.textDim),
    }).setOrigin(1, 0));

    // entry list (left) + reader (right)
    let reader: Phaser.GameObjects.Text | null = null;
    const readerTitle = this.add.text(W / 2 + 30, H / 2 - 170, '', { fontFamily: 'Georgia, serif', fontSize: '17px', color: css(UI.gold), wordWrap: { width: 360 } });
    reader = this.add.text(W / 2 + 30, H / 2 - 140, 'Select an entry.', {
      fontFamily: 'Georgia, serif', fontSize: '13px', color: css(UI.text), wordWrap: { width: 370 }, lineSpacing: 6,
    });
    c.add([readerTitle, reader]);

    entries.slice(0, 16).forEach((l, i) => {
      const y = H / 2 - 175 + i * 26;
      const k = known(l.id);
      const t = this.add.text(W / 2 - 390, y, k ? l.title : '· · · undiscovered · · ·', {
        fontFamily: 'monospace', fontSize: '12px', color: k ? css(UI.text) : css(0x4a4468),
      });
      if (k) {
        t.setInteractive({ useHandCursor: true });
        t.on('pointerover', () => t.setColor(css(UI.glow)));
        t.on('pointerout', () => t.setColor(css(UI.text)));
        t.on('pointerdown', () => {
          sound.ui();
          readerTitle.setText(l.title);
          reader!.setText(l.text);
        });
      }
      c.add(t);
    });
  }

  private openStatsPanel(): void {
    const c = this.baseModal(480, 430, 'WHAT THE STONE REMEMBERS');
    const W = this.scale.width, H = this.scale.height;
    const s = G.meta.stats;
    const codexTotal = LORE.length;
    const codexHave = G.meta.codex.length + G.meta.bestiary.length;
    const lines: [string, string][] = [
      ['Runs sworn', String(s.runs)],
      ['Deepest depth', String(s.deepestLevel)],
      ['Foes unmade', String(s.kills)],
      ['Guardians felled', String(s.bossKills)],
      ['Pylons charged', String(s.pylonsCharged)],
      ['Storms weathered in the open', String(s.stormsSurvivedOpen)],
      ['Fragments gathered, lifetime', String(s.fragmentsEarned)],
      ['Codex recovered', `${Math.min(codexHave, codexTotal)} / ${codexTotal}`],
      ['Wardens honored', `${G.meta.wardenBoons.length} / 9`],
      ['Hours in the storm', (s.playMs / 3_600_000).toFixed(1)],
    ];
    const sigDepths = Object.entries(s.deepestPerSigils).filter(([k2]) => k2 !== '0').map(([, v2]) => v2);
    if (sigDepths.length) lines.push(['Deepest under sigils', String(Math.max(...sigDepths))]);
    lines.forEach(([k, v], i) => {
      const y = H / 2 - 150 + i * 30;
      c.add(this.add.text(W / 2 - 190, y, k, { fontFamily: 'monospace', fontSize: '13px', color: css(UI.textDim) }));
      c.add(this.add.text(W / 2 + 190, y, v, { fontFamily: 'monospace', fontSize: '13px', color: css(UI.text) }).setOrigin(1, 0));
    });
  }
}
