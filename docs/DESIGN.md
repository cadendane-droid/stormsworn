# STORMSWORN — Design & Implementation Plan

## Context

The user wants a single-player 2D roguelike, hosted entirely on GitHub Pages (free, public repo, no subscription — reachable via a plain `https://<user>.github.io/<repo>/` URL). Decisions confirmed with the user:

- **Real-time action combat** (Zelda/Hades-style), not turn-based.
- **Roguelite meta-progression**: death ends the run but permanent unlocks persist.
- **Pixel art from free/CC0 asset packs**, customized (recolors, palette swaps) + heavy engine-side VFX.
- **Original world inspired by Stormlight Archive** — evokes storms, bond-spirits, oaths, crystalline flora, but with legally distinct names and lore (no Sanderson IP used directly).
- Generally **infinite**: procedurally generated levels that grow in size and difficulty forever.
- Small-medium map per level that **increases with each level passed**.
- **Inventory pauses the game**; **4 hotbar slots**; **multiple avenues of progression**; deep worldbuilding; beautiful visuals.

This plan is the single source of truth for implementation. **First implementation step: copy this plan into the repo as `docs/DESIGN.md`** (the user asked for the plan saved in the project folder; plan mode prevented writing there during planning).

---

## 1. Technology Evaluation & Stack

### Constraint: GitHub Pages
GitHub Pages serves **static files only** — no server, no backend, no build-time secrets. Everything must run client-side. Saves go to `localStorage`. Public repos get Pages free with no subscription. Deployment via GitHub Actions (`actions/deploy-pages`) is also free for public repos.

### Engine choice — **Phaser 3** (recommended, decided)
| Option | Verdict |
|---|---|
| **Phaser 3 (+ TypeScript + Vite)** | ✅ **Chosen.** Batteries included: arcade physics, tilemaps, particle emitters, camera post-FX, Light2D pipeline, tweens, scene management (critical for pause-on-inventory), input, audio. Huge docs/community — ideal for Opus/Sonnet to implement against. MIT licensed. |
| PixiJS | Rendering only — we'd hand-roll physics, tilemaps, scenes, input. More work, no benefit here. |
| Kaplay (Kaboom) | Simpler but weaker tilemap/lighting/particle support; less suited to "beautiful visuals" goal. |
| Vanilla Canvas | Maximum control, maximum cost. No. |
| Godot→HTML5 export | Works on Pages but huge WASM payloads, slow loads, and the implementing agent iterates far better in TS. |

### Stack
- **Phaser 3.90.0** — ⚠️ install with `npm install phaser@3.90.0`: the npm `latest` tag now points to Phaser **4.x**, so a bare `npm install phaser` gets the wrong major version. Verified built-in on 3.x: Arcade Physics, Tilemaps, particle emitters, camera post-FX (Bloom/Glow/Vignette/Wipe among 14 effects), and the Light2D pipeline (`this.lights.enable()`, `setPipeline('Light2D')`). Post-FX and Light2D are **WebGL-only** — configure the game with `type: Phaser.WEBGL` and treat Canvas fallback as unsupported (fine for this project).
- **TypeScript** — strict mode; the implementing model benefits enormously from types on game data
- **Vite** — dev server + build; `base: '/<repo-name>/'` in `vite.config.ts` so assets resolve under the Pages subpath
- **No other runtime dependencies.** Seeded RNG, ECS-lite, etc. are written in-repo (small, and avoids supply-chain surface)
- **Saves**: `localStorage`, versioned JSON with migration function
- **Deploy**: GitHub Actions workflow → GitHub Pages artifact deploy (workflow spec in §12)

---

## 2. Worldbuilding — The World of Aravel

> All names below are original. Tone: a storm-scoured world where a dead god's fragments bond with mortals who swear Vows. Every system below has a gameplay hook — worldbuilding is load-bearing, not flavor text.

### 2.1 The World
**Aravel** is a continent scoured flat by the **Worldstorm** — a continent-spanning tempest that has crossed east-to-west on a fixed cycle since the god **Aureth** was shattered in the Sundering, an age ago. Nothing soft survives: flora is stone-shelled and reactive, fauna is carapaced, cities are carved into the leeward faces of cliffs. Rain from the Worldstorm carries **glowsilt**, which hardens into **glowshards** — crystals that drink the storm's charge. Glowshards are simultaneously the world's **currency, light source, and fuel for magic**.

### 2.2 The Magic — Stormglow, Echoes, and Vows
- **Stormglow**: raw energy of the Worldstorm, held in charged (*lit*) glowshards. A bonded human can **draw glow** from lit shards into their body — it heals, strengthens, and fuels abilities, but leaks away as faintly luminous breath. *(Gameplay: the mana/resource system, §5.4.)*
- **Echoes**: sapient fragments of the dead god Aureth. Great Echoes seek out mortals whose nature resonates with theirs and form **bonds**. Lesser echoes — **motes** — are mindless emotional residue that flock to strong feeling: **gleammotes** spiral around joy, **dreadmotes** pool like black dew around fear, **painmotes** flicker orange around the wounded. *(Gameplay: motes are ambient particle VFX that react to game state — pure atmosphere, cheap to implement, huge worldbuilding payoff.)*
- **Vows**: a bond deepens only when the mortal swears — and lives — an escalating personal Vow. Each spoken Vow widens the channel between Echo and host. Five Vows exist; almost no one in history has spoken the Fifth. *(Gameplay: in-run power tiers, §7.2.)*
- **The Sworn**: the bonded knights of the old world. They failed at the **Breaking** three centuries ago and their order dissolved. The player is the first new Sworn in living memory.

### 2.3 The Enemy — The Null and the Hollowed
When Aureth shattered, something remained where the god's heart had been: **the Null**, an absence that hungers. It cannot create — it can only empty. Creatures and men taken by it become **the Hollowed**: still moving, still cunning, but hollow — their eyes like unlit glass, dark veins like cracks across their bodies. In deep-run levels, the Null's counter-storm — the **Nullstorm**, silent and lightless, moving *against* the Worldstorm's direction — begins to appear. *(Gameplay: enemy faction; Nullstorm is the late-game hazard variant, §6.4.)*

### 2.4 Factions & Places
- **The Last Haven** — the player's hub (§8). A hollow mountain refuge of the old Sworn, dark and dead when the game begins. Each of its districts reawakens as the player spends **Echo Fragments** — visible, physical meta-progression.
- **The Nine Wardens** — statues ringing the Haven's Vowhall; the founders of the Sworn. Each statue, when its lore is completed (§7.6), grants a small permanent boon and a page of the world's history.
- **The Shardwrights** — glowshard-smiths whose guild survives in the Haven's forge district (equipment vendor once rebuilt).
- **The Chorus** — wandering keepers of the old songs (lore/codex vendor; their songs are the collectible lore items found in runs).

### 2.5 Flora & Fauna (ambient visual identity)
- **Stoneblooms** — rock-shelled flowers that snap shut when the player walks near (proximity-triggered 2-frame animation; scattered by the decorator, §6.2).
- **Snapvines** — retracting groundcover; same mechanic.
- **Crystalhide crabs** — placid cattle-sized shelled beasts wandering safe zones; killable but drop nothing (a moral choice with no reward — flavor).
- **Skyeels** — ribbon-like fliers visible in parallax background layers.
- **Chasm behemoths** — biome-1 boss (§6.5); their discarded carapace chunks are a terrain decoration.

### 2.6 The Four Playable Orders (characters)
Each order = one Great Echo bond = a distinct kit, unlocked through play (§7.3).

| Order | Echo | Fantasy | Weapon | Signature |
|---|---|---|---|---|
| **Galewarden** (starter) | Gale Echo *(Sylren)* | Wind & momentum | Spear | **Galedash** — glow-fueled directional dash that damages through enemies; later, brief flight |
| **Emberbinder** | Ember Echo *(Cindral)* | Fire & unmaking | Twin blades | **Emberwake** — attacks leave burning trails; can transmute rock walls to passable ash |
| **Verdant Warden** | Verdant Echo *(Thessa)* | Growth & mending | Scythe | **Bloomtide** — damage dealt seeds healing blooms on the ground; grace/slide movement |
| **Duskweaver** | Dusk Echo *(Nyx)* | Shadow & illusion | Focus (ranged) | **Duskstep** — swap places with a shadow-decoy that detonates |

Each order has: 1 basic attack chain (3-hit combo), 2 active abilities (RMB + Q), 1 passive, 1 Vowblade form (§7.2). Full kit specs in §5.5.

---

## 3. Core Game Loop

```
MAIN MENU ─→ THE LAST HAVEN (hub, safe, meta-progression)
                │  talk / shop / talents / codex / challenge sigils
                ▼
            START RUN (choose order + sigils; seed generated or entered)
                │
        ┌──────▼──────────────────────────────────────┐
        │ LEVEL n: procedurally generated map          │
        │  • explore, fight, loot                      │
        │  • charge 3 Storm Pylons → Waygate opens     │
        │  • optional: shrines, lore, chests, elites   │
        │  • Worldstorm crosses map on a timer         │
        │  • every 3rd level ends in a Boss arena      │
        └──────┬───────────────────────────────────────┘
               │ enter Waygate → LEVEL n+1 (bigger, harder)
               ▼
        DEATH ─→ run summary → Echo Fragments banked → back to Haven
```

- **Level objective**: find and charge **3 Storm Pylons** (interact with each while carrying lit glowshards), which opens the **Waygate** to the next level. This forces exploration of the growing map rather than beelining.
- **Boss levels** (3, 6, 9, 12, then every 4th): smaller handcrafted-ish arena, boss fight, guaranteed rare reward.
- **Infinite scaling**: after level 12 the biome cycle repeats with **Null-touched** modifiers and stacking enemy affixes (§6.6). There is no final level; leaderboard-style "deepest level reached" is a stat.

---

## 4. Controls & Input

| Input | Action |
|---|---|
| WASD / arrows | 8-directional movement |
| Mouse aim | Character faces cursor; attacks/abilities aim at cursor |
| LMB | Basic attack (3-hit combo, hold ≠ spam: combo has rhythm windows) |
| RMB | Ability 1 (order signature) |
| Q | Ability 2 |
| Space | Dodge-dash (i-frames 0.25s, costs stamina) |
| E | Interact (pylons, shrines, chests, NPCs, pickups) |
| 1–4 | Use hotbar slot |
| Tab or I | **Inventory (pauses game)** |
| Esc | Pause menu (also pauses) |
| M | Overlay minimap toggle |

Gamepad support is a stretch goal (Phaser gamepad plugin) — architect input through an `InputMap` abstraction so it can be added without refactoring.

---

## 5. Combat & Player Systems

### 5.1 Player stats
`maxHealth`, `health`, `maxStamina` (dodge fuel, regen 1/s, dodge costs 1 of 3), `maxGlow`, `glow` (ability fuel, does NOT regen — absorbed from lit glowshards), `moveSpeed`, `damage` (scales all attacks), `critChance`, `critMult`, `armor` (flat reduction with diminishing formula `dmg * 100/(100+armor)`), `pickupRadius`.

### 5.2 Damage model
- Attacks spawn short-lived **hitbox sensors** (arcade physics overlap, group-filtered). Melee = arc-shaped sensor in facing direction for 100–150 ms; projectiles = physics bodies.
- Hit resolution: `finalDamage = base * damageStat * critRoll * vulnerabilityMods - armorReduction`, minimum 1.
- On-hit: white flash tint (80 ms), knockback impulse, damage number popup (bitmap text, tweened up+fade), hitstop (16–33 ms `physics.pause` style freeze on heavy hits), particles.
- Player i-frames: 0.6 s after taking damage (blink alpha), plus dodge i-frames.

### 5.3 Enemy AI
Simple, robust state machines — no pathfinding library needed:
- States: `IDLE → ALERT (player within aggro radius, LoS via tilemap raycast) → CHASE (steering toward player, avoid-walls whisker raycasts) → ATTACK (windup telegraph → strike → recover) → FLEE (some types at low HP)`.
- Telegraphs are mandatory for beauty and fairness: every enemy attack has a visible windup (red flash / drawn arc / ground marker) of ≥ 350 ms.
- Elites gain affixes (§6.6). Bosses are bespoke multi-phase state machines (§6.5).

### 5.4 The Glow economy (the signature mechanic)
- Enemies and deposits drop **glowshards** in two states: **dun** (grey, currency only) and **lit** (glowing, currency AND absorbable).
- Walking over pickups auto-collects. Holding **E** near nothing "draws glow": converts carried lit shards into the `glow` meter (channel 1s, glowing inhale VFX).
- `glow` fuels abilities and passively trickle-heals while above 50%.
- **During the Worldstorm** (§6.4), all carried dun shards become lit, and standing in the open regenerates glow rapidly — but storm winds/debris deal escalating damage. Risk/reward: shelter and stay safe, or drink the storm.
- Lit shards decay to dun after ~90 s (subtle pulse-fade warning).

### 5.5 Order kits (initial numbers — tune in playtest)
**Galewarden** — spear. Combo: thrust / thrust / sweeping arc (arc hits 180°). Ability 1 *Galedash* (25 glow): dash 4 tiles through enemies, 15 dmg, brief slipstream speed buff. Ability 2 *Updraft* (40 glow): AoE knock-up + slow-fall around player. Passive *Windborne*: +15% move speed for 3 s after any dodge. Vowblade form: spear becomes a glowing glaive, +40% damage, combo finisher fires a wind crescent projectile.

**Emberbinder** — twin blades, fast short combo. Ability 1 *Emberwake* (20 glow): next 3 attacks leave burning ground (DoT pools). Ability 2 *Unmake* (50 glow): destroy targeted destructible wall tile / heavy single-target burst. Passive *Cinders*: kills leave 4 s ember that ignites enemies who cross it. Vowblade: blades merge into a flame greatsword, wide slow arcs, hits apply burn.

**Verdant Warden** — scythe, wide slow arcs. Ability 1 *Bloomtide* (30 glow): next hit seeds a healing bloom zone (heals player + damages Hollowed inside). Ability 2 *Lashvine* (25 glow): pull a distant enemy to you (or you to a wall — traversal tech). Passive *Grace*: no movement penalty during attack animations. Vowblade: scythe extends, lifesteal 10%.

**Duskweaver** — ranged bolts (mouse-aimed projectiles), fragile. Ability 1 *Duskstep* (30 glow): place/swap with a decoy; decoy detonates when swapped or after 3 s. Ability 2 *Veil* (45 glow): 2 s untargetable, next attack from stealth crits. Passive *Umbral Edge*: +30% damage to enemies not currently targeting you. Vowblade: bolts pierce and fork.

### 5.6 In-run leveling
XP from kills → level up → **choose 1 of 3 Echo Blessings** (§7.1) in a brief pause overlay. XP curve: `next = 40 * level^1.35`.

---

## 6. Procedural World Generation

### 6.1 Determinism
All generation flows from a **seeded RNG** (implement `mulberry32` + `xmur3` string hasher in `src/core/rng.ts`; never use `Math.random` in gameplay code — enforce via lint rule or convention). Run seed shown on death screen and enterable at run start → shareable runs.

### 6.2 Map pipeline (per level)
Map size: `S = min(60 + 8 * (level - 1), 120)` → level 1 is 60×60 tiles (32 px tiles), growing to a 120×120 cap. Tile layers: `ground`, `decor` (non-colliding), `walls` (colliding), `overhead` (renders above player).

Pipeline (each step a pure function `(grid, rng, biomeConfig) → grid`):
1. **Base terrain** — cellular automata (45% initial fill, 4–5 smoothing iterations, standard 4/5 rule) → organic open/rock regions.
2. **Chasm carving** (Shardplains biome) — 2–4 drunken-walk canyon paths across the map; chasm tiles are lethal-fall colliders with bridge crossings placed where paths intersect walkable regions.
3. **Connectivity guarantee** — flood-fill regions; connect all regions ≥ 20 tiles to the largest via L-shaped corridors; delete tiny orphan regions.
4. **POI placement** — spawn point (edge), Waygate (far edge, ≥ 70% of map diagonal away), 3 Storm Pylons (mutually distant via best-candidate sampling), 1–2 shrines, 0–2 lore stones, 1–3 chests, 1 storm shelter per 40×40 area (overhang tiles that block storm damage). Verify all POIs reachable via BFS from spawn; re-roll placement on failure (cap 20 attempts, then carve direct corridor).
5. **Enemy spawn tables** — spawn packs by biome table, scaled by level (§6.6); no spawns within 12 tiles of player spawn.
6. **Decoration pass** — Poisson-disc scatter of stoneblooms, snapvines, carapace debris, glowshard deposits, biome props; density per biome config.
7. **Autotiling** — 47-tile blob or simpler 16-tile bitmask autotiling for wall edges so terrain looks hand-placed. Implement a bitmask → tile-index lookup per biome tileset.

### 6.3 Biomes (visual + mechanical identity, cycle of 4)
| Levels | Biome | Palette | Mechanics |
|---|---|---|---|
| 1–3 | **The Shardplains** | Ochre rock, teal glow | Chasms + bridges; behemoth carapaces as cover |
| 4–6 | **Crysglade** | Deep green/violet, bioluminescence | Crystal clusters refract light (Light2D sources everywhere); snapvine fields slow movement |
| 7–9 | **The Sunken Ruins** | Grey-blue stone, amber shards | Interior rooms + corridors (BSP rooms blended with caves); locked doors ↔ key pedestals |
| 10–12 | **The Nullwastes** | Desaturated, black crystal, red glow | Null pools drain glow; Nullstorm replaces Worldstorm |
| 13+ | Cycle repeats **Null-touched** | Biome palette + black-vein overlay tint | All prior mechanics + escalating affixes |

### 6.4 The Worldstorm (per-level event)
- Timer starts on level entry: **stormfront arrives in 150 s + 10 s/level** (HUD shows a darkening horizon bar).
- Warning phase (30 s): wind particles streak, ambient light drops, motes flee, stoneblooms all snap shut (worldbuilding made mechanical).
- Storm phase (45 s): full-screen rain/debris particle layers, lightning flashes (camera flash + Light2D pulses), continuous damage ticking up the longer you're unsheltered, big pushback force vector; all dun shards become lit; glow regenerates fast in the open.
- Passes; cycle repeats with shorter warning. In Nullwastes/Null-touched levels, the **Nullstorm**: silent, screen desaturates, spawns Hollowed instead of charging shards, drains glow when unsheltered.

### 6.5 Bosses (levels 3/6/9/12, then every 4th, cycling)
1. **Chasm Behemoth** (Shardplains): arena rim is chasm; charge attacks that crack floor tiles into new chasm holes; carapace phase (attack the glowing underbelly after it charges into a wall).
2. **The Verdant Sorrow** (Crysglade): a corrupted Verdant Echo; summons snapvine walls that re-shape the arena; healing blooms the player can steal.
3. **Warden-Shade of the Ruins** (Sunken Ruins): a Hollowed former Sworn; mirrors a random player order's kit (uses the same ability data tables — cheap to build, thematically perfect).
4. **Mouth of the Null** (Nullwastes): arena progressively deletes (tiles fall away into null); phases punctuated by mini-Nullstorms.

### 6.6 Difficulty & infinity scaling
- Enemy HP/damage: `stat * (1 + 0.12 * (level-1))` plus flat tier bumps each biome cycle.
- **Elite affixes** (level 4+, chance rises): *Stormtouched* (chain lightning on hit), *Shellbound* (directional shield), *Hollowing aura* (drains glow), *Splitting*, *Vengeful* (death explosion — telegraphed).
- **Cycle mutators** (level 13+, one added per completed cycle, rng-picked): faster storms, elite packs, fragile-but-deadly enemies, "the Null watches" (periodic hunter spawn like Spelunky's ghost).

---

## 7. Progression — the Multiple Avenues

Seven distinct, interlocking avenues. In-run avenues (1–2) reset on death; meta avenues (3–7) are permanent.

1. **Echo Blessings (in-run, build-crafting)** — Hades-style boons at level-ups and shrines. ~40 blessings at launch across 5 pools (Gale/Ember/Verdant/Dusk/Aureth-neutral), each with 3 rarity tiers. Non-bonded pools appear at reduced rates → cross-order hybrid builds. Data-driven: `blessings.ts` entries are `{id, pool, rarity, description, applyFn hooks}` on a small effect-hook system (`onHit`, `onKill`, `onDodge`, `onStormTick`, `statMods`).
2. **Vows (in-run, milestone power spikes)** — Vow 2 at level ~4 in-run, Vow 3 at ~8 (choices presented as short oath texts — worldbuilding moment, full-screen vignette, screen flash, permanent aura VFX upgrade). Vow 3 unlocks the **Vowblade** (transformed weapon, §5.5). Vows 4–5 exist in data for post-launch.
3. **Order unlocks (meta)** — start with Galewarden. Unlock Emberbinder (reach level 4), Verdant Warden (charge 15 lifetime pylons), Duskweaver (survive 5 full storms unsheltered). Unlock conditions are worldbuilding beats: each new Echo appears in the Haven with a short dialogue scene.
4. **Talent constellations (meta)** — per-order talent tree ("the Bond") bought with **Echo Fragments** (earned on death: `fragments = floor(depth^1.3 * 3) + bosses*15 + firsts`). ~18 nodes/order: stat nodes, ability modifiers (e.g. Galedash leaves a wind trail), QoL (start runs with a hotbar potion).
5. **Rebuilding the Last Haven (meta, spatial)** — spend fragments to relight districts: **Forge** (choose starting weapon variant), **Apothecary** (upgraded hotbar consumables appear in runs), **Archive** (codex + reroll shrine choices once/level), **Vowhall** (challenge sigils), **The Roost** (cosmetic pets: a mote follows you). Each rebuild visibly changes the hub scene — light returns district by district.
6. **The Codex (meta, collection)** — lore stones found in runs unlock entries: the Sundering, the Nine Wardens, each Echo, each enemy (bestiary fills in on first kill), flora/fauna. Completing a Warden's set grants a small permanent boon (+2% stat class). This is where the deep worldbuilding lives — target ~60 entries at launch, each 100–200 words.
7. **Challenge Sigils (meta, difficulty-as-progression)** — Hades-heat-style toggles set at run start (faster storms, elite-only spawns, fragile Vows...), each adding a fragment multiplier. "Deepest level per sigil count" tracked in stats.

---

## 8. The Last Haven (hub scene)

Small handcrafted tilemap (~50×40, authored as a 2D array or Tiled JSON in-repo). Contains: the four Echo NPCs (unlocked progressively, idle ambient animations + one-line barks + dialogue on interact), district vendors (§7.5), the Nine Warden statues, the run-start **Waygate** with order-select + sigil-select UI, and the stats obelisk. No enemies; ambient motes, aurora sky parallax, music distinct from runs.

---

## 9. Inventory, Items & Hotbar

### 9.1 Inventory (pauses game)
- Tab/I launches `InventoryScene` and calls `scene.pause('GameScene')` + `physics.pause` — **hard pause**, timers included (storm timer must freeze: drive all gameplay timers off the game scene's clock, never `setTimeout`).
- Layout: left = paper-doll (weapon / armor / trinket ×2), center = 5×4 grid (20 slots), right = stats panel + glow/health readouts. Bottom: the 4 **hotbar slots**.
- Interactions: click-to-pick-up / click-to-place, right-click to use/equip, drag onto hotbar slot to assign, hover tooltips (name, rarity color, stats, flavor line — every item gets one line of worldbuilding).
- Rarity colors: Common grey / Fine teal / Sworn violet / Aurethian gold.

### 9.2 Hotbar (4 slots)
Always-visible HUD element (bottom center), keys 1–4, shows item icon + count + cooldown radial sweep. Usable in real time without opening inventory.

### 9.3 Item taxonomy (data-driven, `items.ts`)
- **Consumables** (hotbar): Glowdraught (restore 40 glow), Stormsalve (heal 35), Stoneskin tonic (3 s armor), Warding charm (next hit negated), Storm-in-a-jar (AoE knockback + lightning), Chorus whistle (reveals map POIs 10 s).
- **Equipment** (found in runs, run-scoped): weapon variants (base stats + 1–2 rolled affixes from a per-slot affix table), armor (armor + affix), trinkets (pure affix carriers, e.g. "+1 blessing choice at shrines", "lit shards decay 50% slower").
- **Materials/currency**: glowshards (dun/lit), Echo Fragments (auto-banked, not inventory), keys (Sunken Ruins), lore stones (auto-collected to codex).
- Affix pool ~25 entries with tier ranges; item generation = seeded rolls from level-scaled tables.

---

## 10. Visual Direction ("beautiful" is a requirement)

Base: 32 px tiles and characters (the Lucifer stack, §11), rendered at 2× camera zoom, `pixelArt: true` (crisp nearest-neighbor), `type: Phaser.WEBGL`. Beauty comes from **light, motion, and atmosphere** layered on modest pixel assets:

1. **Light2D everywhere**: every lit glowshard, pylon, crystal, ember, and the player's glow-charged body is a light source; ambient light color per biome; darkness deepens with depth.
2. **Particles as worldbuilding**: ambient mote systems (gleammotes drift golden near shrines, dreadmotes pool near elites, painmotes when hurt); storm rain (two parallax particle layers + streak wind); glow-breath when the player draws glow; leaf/silt drift per biome.
3. **Camera juice**: lerp-follow with look-ahead toward cursor, shake on heavy hits (magnitude-capped), flash on lightning, slow zoom pulse on Vow-speaking, bloom/vignette via Phaser post-FX pipelines.
4. **Palette discipline**: define 4 biome palettes up front (in `docs/DESIGN.md` + as constants); recolor asset packs to match (one-time script or manual Aseprite/GIMP pass) so mixed packs read as one game.
5. **Parallax sky**: cloud-shadow layer scrolling over the ground (large soft-alpha texture, multiply blend), aurora bands in the Haven, skyeels drifting in far background.
6. **Reactive world**: stoneblooms/snapvines animate on proximity; grass-silt sways (tile-swap animation); footstep dust puffs.
7. **UI as artifact**: panels styled as glowshard-inlaid stone (9-slice), pixel font, ornate order emblems (4 small emblem sprites), oath vignettes with letterboxing.
8. **Transitions**: storm-static wipe between levels; irising light on Waygate entry; death = color drain then shatter particles.

Asset sources: see §11 (research results — exact packs, URLs, licenses). All chosen packs must be CC0 or attribution-compatible with a public repo; attribution collected in `CREDITS.md`.

## 11. Asset Manifest (researched & license-verified 2026-08-18)

Every pack below was fetched and its license line read directly from the page. Primary art stack: **the "Lucifer" collection by Foozle** — a matched set of 32×32 top-down action-RPG assets, all CC0, all by one artist, in a dark rocky/ruined palette that fits the storm-wastes theme almost exactly. Everything ✅ is safe to commit to a public repo.

### Primary stack (Foozle "Lucifer", all CC0, 32×32, includes .ase sources)
| Role | Pack | URL |
|---|---|---|
| Terrain: wastes/plains | Lucifer Exterior Tileset | https://foozlecc.itch.io/lucifer-tileset-pack-1 |
| Terrain: ruins/interiors | Lucifer Dungeon Tileset | https://foozlecc.itch.io/lucifer-dungeon-tileset |
| Terrain: variant biome | Lucifer Desert Tileset | https://foozlecc.itch.io/lucifer-desert-tileset |
| Player base | Lucifer Sorceress (4-direction, 10 animations/direction) — recolor per order | https://foozlecc.itch.io/lucifer-sorceress |
| Enemies | Lucifer enemy packs (browse collection) | https://foozlecc.itch.io/foozle-all-assets-collection |
| Combat/pickup VFX | Lucifer Effects (~15 animated effects) | https://foozlecc.itch.io/lucifer-effects |
| HUD frames/bars | Lucifer RPG UI + Lucifer Pickups | https://foozlecc.itch.io/lucifer-rpg-ui · https://foozlecc.itch.io/lucifer-pickups |

License (quoted from pages): *"Creative Commons Zero, CC0 — This content is free to use and modify for all projects, including commercial projects."* No attribution required.

### Supplements
| Role | Pack | License | URL |
|---|---|---|---|
| Enemy breadth (30+ animated monsters, 9 bosses, 4-dir) + 37 music tracks + 100+ SFX | **Ninja Adventure** mega-pack (16×16 — upscale 2× or reserve for far-biome variants; audio is scale-independent) | ✅ CC0 | https://pixel-boy.itch.io/ninja-adventure-asset-pack |
| Extra dungeon fill + hero/monster frames | 0x72 DungeonTileset II | ✅ CC0 | https://0x72.itch.io/dungeontileset-ii |
| Inventory panel chrome (9-slice fantasy borders, 140 files) | Kenney Fantasy UI Borders | ✅ CC0 | https://kenney.nl/assets/fantasy-ui-borders |
| Item icons: 284 fantasy icons, 32×32 (weapons/armor/potions/status) | Shikashi's Fantasy Icons | ⚠️ CC-BY 4.0 — credit **"Matt Firth (shikashipx)"** and **"game-icons.net"** in CREDITS.md | https://shikashipx.itch.io/shikashis-fantasy-icons-pack |
| Big spell payoffs (20 effects, 100×100 frames) | CodeManu Free Pixel Effects | ⚠️ CC-BY 4.0 — credit in CREDITS.md | https://codemanu.itch.io/pixelart-effect-pack |
| Storm/glow/smoke particle textures (soft-alpha, for emitters where pixel fidelity doesn't matter) | Kenney Particle Pack | ✅ CC0 | https://kenney.nl/assets/particle-pack |
| SFX foley/impacts | Kenney RPG Audio (+ Impact/Interface packs) | ✅ CC0 | https://kenney.nl/assets/rpg-audio |
| Extra music: 7 mystical/ethereal tracks (Crysglade fit) | kmontesdev Fantasy Music | ✅ CC0 | https://kmontesdev.itch.io/7-fantasy-music-tracks |
| Extra music: 22 battle/ambient tracks | OGA "CC0 Fantasy Music & Sounds" collection | ✅ CC0 (verify per-track credits file on download) | https://opengameart.org/content/cc0-fantasy-music-sounds |
| Body/UI font (has bitmap PNG+JSON for Phaser BitmapText) | monogram by datagoblin | ✅ CC0 | https://datagoblin.itch.io/monogram |
| Alt body font | m5x7 / m3x6 by Daniel Linssen | ✅ CC0 | https://managore.itch.io/m5x7 |
| Title font | Press Start 2P | ⚠️ SIL OFL 1.1 — ship the OFL license text beside the font file | https://fonts.google.com/specimen/Press+Start+2P |

### Explicitly rejected (licenses forbid redistribution in a public repo — do NOT use)
Cainos "Pixel Art Top Down – Basic", Game Endeavor "Mystic Woods" (free tier), pimen spell effects, BDragon1727 effect packs. Treat Anokolisa packs, alkakrab music, and MonkeyImage's crystal cave tileset as **unresolved** (terms off-page or informal) — skip unless written permission is obtained.

### Crysglade biome note
No clean CC0 crystal-forest tileset exists. Build it by **recoloring Lucifer/Kenney rock tiles toward violet/teal** and layering Light2D point lights + Glow post-FX on crystal props — this was already the plan's visual approach (§10) and produces a more distinctive look than any stock pack.

### CREDITS.md must contain
CC-BY attributions (Shikashi ×2 lines, CodeManu), OFL text for Press Start 2P, and courtesy credits for all CC0 authors (Foozle, pixel-boy & AAA, 0x72, Kenney, datagoblin, Daniel Linssen, kmontesdev).

---

## 12. Architecture & Repository Layout

### 12.1 Repo tree
```
game/
├─ index.html
├─ vite.config.ts            # base: '/<repo>/'
├─ tsconfig.json             # strict
├─ package.json              # deps: phaser; dev: vite, typescript
├─ .github/workflows/deploy.yml
├─ docs/
│  └─ DESIGN.md              # this plan, copied in (step 0)
├─ CREDITS.md                # asset attributions
├─ public/assets/
│  ├─ tiles/  sprites/  vfx/  ui/  audio/  fonts/
├─ src/
│  ├─ main.ts                # Phaser.Game config (scale FIT, pixelArt, physics)
│  ├─ core/
│  │  ├─ rng.ts              # mulberry32 + xmur3 seeded RNG
│  │  ├─ events.ts           # typed global EventBus (mitt-style, hand-rolled)
│  │  ├─ save.ts             # localStorage load/save, SCHEMA_VERSION, migrate()
│  │  └─ input.ts            # InputMap abstraction (kbd+mouse now, pad later)
│  ├─ data/                  # ALL content is data, no logic
│  │  ├─ orders.ts  blessings.ts  items.ts  affixes.ts
│  │  ├─ enemies.ts  bosses.ts  biomes.ts  talents.ts
│  │  ├─ lore.ts  sigils.ts  dialogue.ts
│  ├─ world/
│  │  ├─ mapgen/             # pipeline steps as pure functions + index.ts orchestrator
│  │  │  ├─ cellular.ts  chasms.ts  connect.ts  pois.ts  decorate.ts  autotile.ts
│  │  ├─ storm.ts            # StormSystem (state machine: CALM→WARNING→STORM)
│  │  └─ tilemapBuilder.ts   # grid → Phaser tilemap layers
│  ├─ entities/
│  │  ├─ Player.ts  Enemy.ts  Boss.ts  Projectile.ts  Pickup.ts  NpcEcho.ts
│  │  └─ ai/steering.ts  ai/states.ts
│  ├─ systems/
│  │  ├─ combat.ts           # hitboxes, damage resolution, i-frames, hitstop
│  │  ├─ loot.ts  inventory.ts  progression.ts  blessingHooks.ts
│  │  └─ vfx.ts              # particle/light/shake helpers ("juice API")
│  ├─ scenes/
│  │  ├─ BootScene.ts  PreloadScene.ts  MenuScene.ts
│  │  ├─ HavenScene.ts  GameScene.ts  UIScene.ts        # UIScene runs parallel to Game
│  │  ├─ InventoryScene.ts   # pauses GameScene
│  │  ├─ PauseScene.ts  LevelUpScene.ts  VowScene.ts  DeathScene.ts  CodexScene.ts
│  └─ types.ts
└─ README.md                 # play link, screenshot, controls, credits pointer
```

### 12.2 Key architectural rules (for the implementing model)
- **Data-driven content**: every enemy, item, blessing, talent, biome, lore entry is a typed object in `src/data/`. Systems interpret data; adding content never means new system code. This is what makes "incredible amount of worldbuilding" maintainable.
- **Typed EventBus** for cross-system communication (`player:hit`, `enemy:killed`, `storm:phase`, `blessing:applied`...). Blessings/talents subscribe hooks; no system imports another system directly except through events + shared state object.
- **Scene separation is the pause mechanism**: `GameScene` (world) + `UIScene` (HUD, launched parallel). `InventoryScene`/`PauseScene`/`LevelUpScene` launch on top and pause `GameScene`. All gameplay timing uses scene clocks (`this.time`) so pause is total. **Never `setTimeout`/`Date.now` in gameplay.**
- **Object pooling** for projectiles, damage numbers, particles-adjacent sprites (Phaser groups with `get`/`killAndHide`).
- **RunState vs MetaState**: two distinct top-level state objects. `RunState` (seed, level, player build, inventory, vows, blessings) serialized on level transitions → mid-run resume after browser close. `MetaState` (fragments, talents, unlocks, codex, stats, sigil records) saved on every change. Both under one versioned localStorage key with `migrate()`.
- **Performance targets**: 60 fps on a mid laptop; cap live enemies ~40, projectiles pooled at 100, particle budgets per system; cull off-camera decor animations.

### 12.3 Save schema (sketch)
```ts
{ version: 1,
  meta: { fragments, unlockedOrders[], talents: {orderId: nodeIds[]},
          haven: {districtId: built}, codex: entryIds[], bestiary: enemyIds[],
          stats: {deepestLevel, runs, kills, deepestPerSigilCount...}, settings },
  run?: { seed, level, orderId, vowTier, blessings[], inventory, equipment,
          hotbar[4], stats, hp, glow }        // present only mid-run
}
```

---

## 13. Deployment (GitHub Pages, zero subscription)

1. Public repo (Pages is free only for public repos on free plans — name it e.g. `stormsworn`).
2. `vite.config.ts`: `base: '/stormsworn/'`.
3. `.github/workflows/deploy.yml`: on push to `main` → `actions/checkout` → `actions/setup-node` (Node 20) → `npm ci && npm run build` → `actions/upload-pages-artifact` (dist/) → `actions/deploy-pages`. Set repo Settings → Pages → Source: GitHub Actions.
4. Result: playable at `https://<user>.github.io/stormsworn/`. Total asset budget < ~25 MB for fast loads (Pages soft limits are far higher; keep audio compressed OGG).
5. **This pipeline is built FIRST** (Phase 0) so every subsequent phase is verifiable at the live URL.

---

## 14. Implementation Phases (ordered, each independently verifiable)

> Each phase ends with the game running (`npm run dev`) and deployable. Do not start a phase before the prior one's acceptance criteria pass.

**Phase 0 — Scaffold & pipeline** · Vite+TS+Phaser scaffold, ESLint, folder tree, BootScene→PreloadScene→MenuScene showing title, deploy workflow, live URL check. ✅ *Blank titled game loads on the Pages URL.*

**Phase 1 — Movement & world** · Seeded RNG, mapgen steps 1–3 + 7 for Shardplains, tilemapBuilder, Player entity (8-dir movement, dodge, camera follow+lookahead), collisions, minimap. ✅ *Walk a generated 60×60 map; new seed → new map; dodge feels snappy.*

**Phase 2 — Combat core** · Combat system (hitboxes, damage numbers, hitstop, knockback), Galewarden basic combo + both abilities + glow meter (debug-refill), 3 Shardplains enemies (skitterling melee rusher, shard-lobber ranged, hollow husk tank) with full AI state machines + telegraphs, death/drops, VFX pass 1. ✅ *A fight feels good: telegraphs readable, hits juicy, player can die (respawn at spawn for now).*

**Phase 3 — Loot, inventory, hotbar** · Item data + affix rolls, pickups, InventoryScene (hard pause verified — storm timer/enemies frozen), equipment stats application, hotbar with cooldowns, tooltips, rarity colors. ✅ *Find, equip, tooltip-inspect, and hotbar-use items; pause is total.*

**Phase 4 — Glow & Worldstorm** · Full glow economy (dun/lit, decay, draw-channel), StormSystem with all phases + full weather VFX (rain particles, lightning, light dimming, wind force), shelters, stonebloom/snapvine reactivity. ✅ *Surviving a storm in the open vs sheltered is a real decision; it looks dramatic.*

**Phase 5 — Run structure** · Pylons + Waygate objective, level transitions with size growth, level scaling, XP/level-ups with blessing choice UI (12 blessings minimum), Vow 2–3 with VowScene vignette + Vowblade, DeathScene with run summary + fragments math, seed entry. ✅ *A full run: L1 → deeper, bigger, harder; die; see summary.*

**Phase 6 — Meta & Haven** · Save system (both states, mid-run resume), HavenScene with run-start flow, talent tree UI + effects for Galewarden, first two Haven districts (Forge, Apothecary), sigil system (4 sigils), stats obelisk. ✅ *Die → Haven → spend fragments → next run is measurably different; refresh browser mid-run → resume.*

**Phase 7 — Content breadth** · Orders 2–4 (kits + unlock conditions + Haven dialogue), blessings to ~40, enemies to ~12 across biomes 2–3, biomes Crysglade + Sunken Ruins (mapgen variants: crystal lights, BSP rooms/keys), bosses 1–3, elite affixes. ✅ *Levels 1–9 fully distinct; 3 bosses beatable; every order playable.*

**Phase 8 — Depth & infinity** · Nullwastes + Nullstorm, boss 4, cycle mutators, remaining talents/districts/sigils, codex + bestiary + ~60 lore entries + Warden statue boons, Duskweaver-mirror boss polish. ✅ *Level 13+ cycling works; codex fills as you play.*

**Phase 9 — Beauty & release** · Light2D full pass, ambient mote systems, parallax skies, post-FX (bloom/vignette), transitions, audio (music per biome/Haven/storm + SFX pass), title screen art, balance playtest sweep, README with screenshots + play link, CREDITS.md complete. ✅ *It looks and sounds like a finished game at the public URL.*

---

## 15. Verification

- **Per phase**: run `npm run dev`, execute that phase's acceptance criteria manually; `npm run build && npm run preview` to catch base-path/asset issues; push and verify the live Pages URL.
- **Determinism check**: same seed twice → identical map (automatable: hash the generated grid in a small vitest suite for `mapgen/` and `rng.ts` — the only unit tests worth writing here).
- **Pause integrity check**: open inventory during a storm with enemies mid-attack; wait 60 s; close — storm timer and all entities must be exactly where they were.
- **Save check**: hard-refresh mid-run resumes; corrupting the localStorage JSON falls back gracefully to a fresh meta save (never a crash loop).
- **Performance**: Chrome devtools FPS meter ≥ 55 during a storm fight with 30+ enemies on a 120×120 map.

---

## Implementation Notes (added at build time, 2026-08-18)

The game was implemented per this plan with one deliberate adaptation:

- **All art and audio are generated procedurally at boot** (`src/gfx/textureFactory.ts`, `src/audio/sound.ts`) instead of importing the §11 asset packs — itch.io downloads require interactive browser authentication, and generated assets keep the repo 100% license-clean and self-contained. §11 remains a verified upgrade path: every listed pack was license-checked and can be dropped in later by replacing texture keys.
- Chasm tiles are solid colliders (bridges cross them) rather than lethal falls.
- Cycle mutators implemented: faster storms per cycle, elite-chance cap raised per cycle, larger packs, and "the Null watches" hunter spawns at cycle ≥ 1.
- Verified: mapgen determinism + POI reachability (16-test vitest suite), full run loop (pylons → waygate → descend → death → fragments), inventory hard-pause (storm timer drift ≤ 50 ms over 6 s), 69–77 FPS on an M1 Pro during a 38-enemy storm fight.
