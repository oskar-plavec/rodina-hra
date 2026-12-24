// Keyboard / Android TV remote abstraction. A TV remote's D-pad sends arrow keys,
// OK sends Enter, Back sends Escape/Backspace (browser dependent).
import Phaser from "phaser";

export type Action = "left" | "right" | "up" | "down" | "ok" | "back";

const KEYMAP: Record<string, Action> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  Enter: "ok",
  " ": "ok",
  Escape: "back",
  Backspace: "back",
};

/** Call handler(action) whenever a mapped key is pressed. Returns an unsubscribe fn. */
export function onAction(scene: Phaser.Scene, handler: (a: Action) => void): () => void {
  const listener = (e: KeyboardEvent) => {
    const a = KEYMAP[e.key];
    if (a) {
      e.preventDefault();
      handler(a);
    }
  };
  window.addEventListener("keydown", listener);
  const off = () => window.removeEventListener("keydown", listener);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  return off;
}
