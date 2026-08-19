import Phaser from 'phaser';
import { G } from './core/state';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { MenuScene } from './scenes/MenuScene';
import { HavenScene } from './scenes/HavenScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { InventoryScene } from './scenes/InventoryScene';
import { PauseScene } from './scenes/PauseScene';
import { LevelUpScene } from './scenes/LevelUpScene';
import { VowScene } from './scenes/VowScene';
import { DeathScene } from './scenes/DeathScene';

G.load();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.WEBGL,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#07060d',
  pixelArt: true,
  render: { maxLights: 64 },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  disableContextMenu: true,
  scene: [
    BootScene, PreloadScene, MenuScene, HavenScene,
    GameScene, UIScene, InventoryScene, PauseScene,
    LevelUpScene, VowScene, DeathScene,
  ],
};

new Phaser.Game(config);
