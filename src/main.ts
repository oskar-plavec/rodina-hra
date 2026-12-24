import Phaser from "phaser";
import { BootScene } from "./scenes/BootScene";
import { MenuScene } from "./scenes/MenuScene";
import { GameScene } from "./scenes/GameScene";
import { WinScene } from "./scenes/WinScene";
import { Sfx } from "./audio/Sfx";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 1920,
  height: 1080,
  backgroundColor: "#1d2b3a",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, MenuScene, GameScene, WinScene],
});

// Dev-only hook for automated visual checks (stripped from production builds).
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;

// Browsers only allow audio after a user gesture.
const unlock = () => Sfx.unlock();
window.addEventListener("keydown", unlock);
window.addEventListener("pointerdown", unlock);

// Global shortcuts: M = mute, F = fullscreen.
window.addEventListener("keydown", (e) => {
  if (e.key === "m" || e.key === "M") Sfx.toggleMute();
  if (e.key === "f" || e.key === "F") game.scale.toggleFullscreen();
});
