import Phaser from "phaser";
import family from "../data/family.json";
import { S } from "../data/strings.cs";
import { onAction } from "../input/Controls";
import { Sfx } from "../audio/Sfx";
import { addText, hexColor, isTouch, shade } from "../ui/theme";

const COLS = 4;
const CARD_W = 380;
const CARD_H = 210;
const START_INDEX = family.length; // cursor position of the start button
const STORE_KEY = "rodina.selected";

function loadSelection(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as string[] | null;
    const valid = saved?.filter((id) => family.some((m) => m.id === id));
    if (valid && valid.length >= 2) return new Set(valid);
  } catch {
    /* ignore */
  }
  return new Set(family.map((m) => m.id)); // everyone by default
}

export class MenuScene extends Phaser.Scene {
  private selected = loadSelection();
  private cursor = 0;
  private gfx!: Phaser.GameObjects.Graphics;
  private marks: Phaser.GameObjects.Text[] = [];
  private startText!: Phaser.GameObjects.Text;
  private warn!: Phaser.GameObjects.Text;

  constructor() {
    super("Menu");
  }

  private cardPos(i: number) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    return { x: 960 + (col - (COLS - 1) / 2) * (CARD_W + 30), y: 440 + row * (CARD_H + 30) };
  }

  create() {
    this.marks = [];
    this.cursor = 0;
    // background
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x16324a, 0x16324a, 0x0b1822, 0x0b1822, 1).fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 40; i++) {
      bg.fillStyle(0xffffff, 0.03 + Math.random() * 0.04).fillCircle(Math.random() * 1920, Math.random() * 1080, 20 + Math.random() * 80);
    }

    addText(this, 960, 95, S.title, { fontSize: "104px", color: "#ffd166", fontStyle: "bold", stroke: "#7a4b00", strokeThickness: 10 })
      .setOrigin(0.5)
      .setShadow(0, 8, "#000000", 12, true, true);
    addText(this, 960, 200, S.whoPlays, { fontSize: "58px", color: "#ffffff" }).setOrigin(0.5);
    this.gfx = this.add.graphics();

    family.forEach((m, i) => {
      const { x, y } = this.cardPos(i);
      const key = `portrait-${m.id}`;
      const col = hexColor(m.color);
      this.add.circle(x, y - 28, 58, 0x000000, 0.3).setPosition(x + 3, y - 22);
      if (m.portrait && this.textures.exists(key)) {
        this.add.image(x, y - 28, key).setDisplaySize(112, 112);
      } else {
        this.add.circle(x, y - 28, 56, col).setStrokeStyle(6, shade(col, 0.4));
        addText(this, x, y - 28, m.name.charAt(0).toUpperCase(), { fontSize: "62px", color: "#ffffff", fontStyle: "bold", stroke: "#00000066", strokeThickness: 6 }).setOrigin(0.5);
      }
      addText(this, x, y + 62, m.name, { fontSize: "46px", color: "#ffffff", fontStyle: "bold" }).setOrigin(0.5);
      this.marks.push(addText(this, x + CARD_W / 2 - 44, y - CARD_H / 2 + 36, "", { fontSize: "56px", color: "#06d6a0", fontStyle: "bold" }).setOrigin(0.5));
    });

    this.startText = addText(this, 960, 890, S.start, { fontSize: "70px", color: "#ffffff", fontStyle: "bold" }).setOrigin(0.5);
    this.warn = addText(this, 960, 975, "", { fontSize: "42px", color: "#ff8a80" }).setOrigin(0.5);
    addText(this, 960, 1035, isTouch ? S.hintMenuTouch : S.hintMenu, { fontSize: "34px", color: "#9fb3c4" }).setOrigin(0.5);
    this.refresh();

    // mouse / touch: tap a card to toggle it, tap the big button to start
    family.forEach((_, i) => {
      const { x, y } = this.cardPos(i);
      this.add.zone(x, y, CARD_W, CARD_H).setInteractive().on("pointerdown", () => {
        this.cursor = i;
        this.handle("ok");
      });
    });
    this.add.zone(960, 890, 540, 112).setInteractive().on("pointerdown", () => {
      this.cursor = START_INDEX;
      this.handle("ok");
    });

    onAction(this, (a) => this.handle(a));
  }

  private handle(a: string) {
    const n = family.length;
    const c = this.cursor;
    if (c === START_INDEX) {
      if (a === "up") this.cursor = n - 1;
      if (a === "ok") return this.tryStart();
    } else {
      if (a === "left") this.cursor = c % COLS === 0 ? Math.min(c + COLS - 1, n - 1) : c - 1;
      if (a === "right") this.cursor = c % COLS === COLS - 1 || c === n - 1 ? c - (c % COLS) : c + 1;
      if (a === "up" && c >= COLS) this.cursor = c - COLS;
      if (a === "down") this.cursor = c + COLS < n ? c + COLS : START_INDEX;
      if (a === "ok") {
        const id = family[c].id;
        if (this.selected.has(id)) this.selected.delete(id);
        else this.selected.add(id);
      }
    }
    Sfx.click();
    this.warn.setText("");
    this.refresh();
  }

  private tryStart() {
    if (this.selected.size < 2) {
      this.warn.setText(S.needTwo);
      return;
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify([...this.selected]));
    } catch {
      /* ignore */
    }
    Sfx.land();
    this.scene.start("Game", { members: family.filter((m) => this.selected.has(m.id)).map((m) => m.id) });
  }

  private refresh() {
    this.gfx.clear();
    family.forEach((m, i) => {
      const { x, y } = this.cardPos(i);
      const on = this.selected.has(m.id);
      const color = hexColor(m.color);
      this.gfx.fillStyle(0x000000, 0.3).fillRoundedRect(x - CARD_W / 2 + 4, y - CARD_H / 2 + 8, CARD_W, CARD_H, 26);
      this.gfx.fillStyle(on ? 0x2b4a66 : 0x16222e, 1).fillRoundedRect(x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H, 26);
      this.gfx.lineStyle(on ? 8 : 3, on ? color : 0x3d5266, 1).strokeRoundedRect(x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H, 26);
      if (this.cursor === i) {
        this.gfx.lineStyle(8, 0xffffff, 1).strokeRoundedRect(x - CARD_W / 2 - 12, y - CARD_H / 2 - 12, CARD_W + 24, CARD_H + 24, 34);
      }
      this.marks[i].setText(on ? "✔" : "");
    });
    const onStart = this.cursor === START_INDEX;
    this.gfx.fillStyle(onStart ? 0x1f8a70 : 0x18405a, 1).fillRoundedRect(960 - 270, 890 - 56, 540, 112, 36);
    if (onStart) this.gfx.lineStyle(8, 0xffffff, 1).strokeRoundedRect(960 - 282, 890 - 68, 564, 136, 44);
    this.startText.setColor(onStart ? "#ffffff" : "#d9e6ef");
  }
}
