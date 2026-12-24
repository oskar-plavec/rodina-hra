import Phaser from "phaser";

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, Arial, sans-serif';

export const COLORS = {
  ink: "#2b2118",
  cream: "#fff6dc",
  gold: "#ffd166",
  panel: 0x101c28,
  panelLight: 0x1f3347,
  wall: 0x4a3b2c,
};

/** True on phones/tablets (touch as the main input). `?touch` in the URL forces it for testing. */
export const isTouch: boolean =
  typeof window !== "undefined" &&
  (window.location.search.includes("touch") || (window.matchMedia?.("(pointer: coarse)").matches ?? false));

/** Text with the shared font. All scene text should go through this. */
export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, { fontFamily: FONT, ...style });
}

export function hexColor(c: string): number {
  return Phaser.Display.Color.HexStringToColor(c).color;
}

export function shade(color: number, amount: number): number {
  // amount > 0 lightens, < 0 darkens (-1..1)
  const c = Phaser.Display.Color.IntegerToColor(color);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  return Phaser.Display.Color.GetColor(f(c.red), f(c.green), f(c.blue));
}
