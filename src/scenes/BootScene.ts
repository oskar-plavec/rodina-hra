import Phaser from "phaser";
import family from "../data/family.json";
import { buildBoardTexture } from "../ui/HouseArt";

/** Loads portraits (if configured), optional board art, builds the procedural artwork, then starts the menu. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload() {
    this.load.on("loaderror", (f: Phaser.Loader.File) => console.warn("Missing asset:", f.src));
    for (const m of family) {
      if (m.portrait) this.load.image(`portrait-${m.id}`, `assets/family/${m.portrait}`);
    }
  }

  async create() {
    // Optional hand-made board art: public/assets/board/background.png (1920x1080).
    // Dev servers answer unknown paths with index.html, so check the content type first.
    try {
      const res = await fetch("assets/board/background.png", { method: "HEAD" });
      if (res.ok && (res.headers.get("content-type") ?? "").startsWith("image/")) {
        await new Promise<void>((resolve) => {
          this.load.image("board-bg", "assets/board/background.png");
          this.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
          this.load.start();
        });
      }
    } catch {
      /* no custom background, use the procedural one */
    }
    if (!this.textures.exists("board-bg")) buildBoardTexture(this);
    this.scene.start("Menu");
  }
}
