import Phaser from "phaser";
import { S } from "../data/strings.cs";
import { onAction } from "../input/Controls";
import { addText, hexColor, isTouch, shade } from "../ui/theme";

export class WinScene extends Phaser.Scene {
  constructor() {
    super("Win");
  }

  create(data: { name: string; color: string; portrait: string | null }) {
    const col = hexColor(data.color);
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1b4d6b, 0x1b4d6b, 0x0b1822, 0x0b1822, 1).fillRect(0, 0, 1920, 1080);

    // confetti
    const palette = [0xff6b9a, 0xffd166, 0x06d6a0, 0x4cc9f0, 0xc792ea, 0xff9f43];
    for (let i = 0; i < 110; i++) {
      const piece = this.add.rectangle(Math.random() * 1920, -40 - Math.random() * 900, 14, 24, palette[i % palette.length]);
      piece.setAngle(Math.random() * 360);
      this.tweens.add({
        targets: piece,
        y: 1160,
        x: piece.x + (Math.random() - 0.5) * 300,
        angle: piece.angle + 360 * (Math.random() > 0.5 ? 1 : -1),
        duration: 3500 + Math.random() * 3500,
        delay: Math.random() * 1500,
        repeat: -1,
      });
    }

    // winner badge
    this.add.circle(960, 360, 150, 0x000000, 0.3).setPosition(964, 370);
    if (data.portrait && this.textures.exists(data.portrait)) {
      this.add.image(960, 360, data.portrait).setDisplaySize(290, 290);
      this.add.circle(960, 360, 148).setStrokeStyle(12, col);
    } else {
      this.add.circle(960, 360, 145, col).setStrokeStyle(12, shade(col, 0.5));
      addText(this, 960, 360, data.name.charAt(0).toUpperCase(), { fontSize: "170px", color: "#ffffff", fontStyle: "bold", stroke: "#00000066", strokeThickness: 10 }).setOrigin(0.5);
    }
    const title = addText(this, 960, 640, S.wins(data.name), { fontSize: "120px", color: "#ffd166", fontStyle: "bold", stroke: "#7a4b00", strokeThickness: 12 })
      .setOrigin(0.5)
      .setShadow(0, 8, "#000000", 12, true, true);
    this.tweens.add({ targets: title, scale: { from: 0.8, to: 1 }, duration: 600, ease: "Back.easeOut" });
    addText(this, 960, 770, S.winSub, { fontSize: "56px", color: "#ffffff" }).setOrigin(0.5);
    const again = addText(this, 960, 930, isTouch ? S.playAgainTouch : S.playAgain, { fontSize: "56px", color: "#9fe8d3", fontStyle: "bold" }).setOrigin(0.5);
    this.tweens.add({ targets: again, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });

    onAction(this, (a) => {
      if (a === "ok") this.scene.start("Menu");
    });
    this.input.on("pointerdown", () => this.scene.start("Menu"));
  }
}
