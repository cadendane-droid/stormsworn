# ⛈ STORMSWORN

*A storm-scoured action roguelite for the browser. The storm remembers what the world forgot.*

**▶ Play it now: https://cadendane-droid.github.io/stormsworn/**

![Title](docs/screenshots/title.png)

## What it is

You are the first new **Sworn** in three hundred years — a mortal bonded to an **Echo**, a living fragment of the dead god Aureth. Descend through the procedurally generated wilds of **Aravel**: charge the storm pylons, open the Waygates, and go deeper. Every few minutes the **Worldstorm** crosses the map — shelter from it, or stand in the open and drink its light.

Death is not the end. Your **Echo Fragments** return to the Last Haven, where you relight districts, deepen your Bond with talents, unlock new orders, and fill the Codex.

![Storm](docs/screenshots/storm.png)

## Features

- **Infinite descent** — maps grow from 60×60 to 120×120 tiles across four biomes (the Shardplains, the Crysglade, the Sunken Ruins, the Nullwastes), then cycle *Null-touched* with stacking mutators. Bosses every third depth.
- **Real-time combat** — combos, dodges with i-frames, readable telegraphs, and two glow-fueled abilities per order.
- **Four playable orders** — Galewarden, Emberbinder, Verdant Warden, Duskweaver — each with a distinct kit and a **Vowblade** transformation at the Third Vow.
- **The glow economy** — glowshards are currency, light, and mana. Dun shards sleep; lit shards can be drawn into stormglow. The Worldstorm ignites everything.
- **Seven progression systems** — in-run Echo Blessings, escalating Vows, order unlocks, talent constellations, rebuilding the Haven, a 50+ entry lore Codex with Warden boons, and Challenge Sigils.
- **Full inventory** — paper-doll equipment with rolled affixes, a 20-slot grid, and a 4-slot hotbar. Opening it hard-pauses the world, storm timer included.
- **Seeded runs** — share a seed, share the exact same world.

![Inventory](docs/screenshots/inventory.png)

## Controls

| Key | Action |
|---|---|
| WASD / arrows | Move |
| Mouse | Aim |
| LMB | Attack (3-hit combo) |
| RMB / Q | Abilities |
| Space | Dodge (i-frames) |
| E | Interact · hold to draw glow from lit shards |
| 1–4 | Hotbar |
| Tab / I | Inventory (pauses) |
| M | Minimap · Esc pause |

## Tech

TypeScript + [Phaser 3.90](https://phaser.io) + Vite, deployed to GitHub Pages by Actions. **Every sprite, tile, particle, and sound is generated procedurally at boot** — the repo contains no binary art or audio assets and is fully self-contained. Saves live in your browser's localStorage.

```bash
npm install
npm run dev      # local dev server
npm test         # mapgen determinism + reachability suite
npm run build    # production build (typecheck + vite)
```

See [docs/DESIGN.md](docs/DESIGN.md) for the complete design document and [CREDITS.md](CREDITS.md) for acknowledgements.

*Stormsworn is an original world inspired by the epic-fantasy storm-and-oath tradition. Made with Claude.*
