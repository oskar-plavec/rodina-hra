import Phaser from "phaser";
import boardData from "../data/board.json";
import family from "../data/family.json";
import { S } from "../data/strings.cs";
import { GameState, Player, Tile, rollDie } from "../game/GameState";
import { Action, onAction } from "../input/Controls";
import { Sfx } from "../audio/Sfx";
import { addText, hexColor, isTouch, shade } from "../ui/theme";
import { BOARD_ART_KEY, addPoolShimmer } from "../ui/HouseArt";

const TILE_R = 44;
const DIE = { x: 1740, y: 925, size: 120 };

interface Pawn {
  outer: Phaser.GameObjects.Container;
  inner: Phaser.GameObjects.Container;
  bounce?: Phaser.Tweens.Tween;
}

function dashedLine(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, dash = 18, gap = 12) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  for (let d = 0; d < len; d += dash + gap) {
    const e = Math.min(d + dash, len);
    g.lineBetween(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
  }
}

export class GameScene extends Phaser.Scene {
  private state!: GameState;
  private pawns: Pawn[] = [];
  private busy = false;
  private quitArmed = false;

  private chipGfx!: Phaser.GameObjects.Graphics;
  private chipOverlay!: Phaser.GameObjects.Graphics;
  private dieIdle?: Phaser.Tweens.Tween;
  private chipTexts: Phaser.GameObjects.Text[] = [];
  private message!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private dieGfx!: Phaser.GameObjects.Graphics;
  private dieBox!: Phaser.GameObjects.Container;
  private dieQuestion!: Phaser.GameObjects.Text;

  constructor() {
    super("Game");
  }

  create(data: { members: string[] }) {
    const tiles = boardData.tiles as Tile[];
    const players: Player[] = data.members.map((id) => {
      const m = family.find((f) => f.id === id)!;
      return { ...m, position: 0, skipNext: false, history: [], returning: false };
    });
    this.state = new GameState(tiles, players);
    this.busy = false;
    this.quitArmed = false;
    this.pawns = [];
    this.chipTexts = [];

    // --- artwork ---
    if (this.textures.exists("board-bg")) {
      this.add.image(960, 540, "board-bg").setDisplaySize(1920, 1080);
    } else {
      this.add.image(960, 540, BOARD_ART_KEY);
      addPoolShimmer(this);
      this.addRoomLabels();
    }
    this.drawTrack(tiles);

    // --- pawns ---
    players.forEach((p, i) => this.pawns.push(this.createPawn(p, i)));

    // --- HUD ---
    this.buildHud(players);
    this.buildDie();
    this.updateTurn(true);

    onAction(this, (a) => this.handle(a));
    this.input.on("pointerdown", (_p: Phaser.Input.Pointer, over: unknown[]) => {
      if (over.length === 0) this.handle("ok"); // a tap anywhere (except on a button) rolls the die
    });
    if (isTouch) this.buildTouchButtons();
  }

  // ------------------------------------------------------------------ art

  private addRoomLabels() {
    const label = (x: number, y: number, t: string, size = 24, angle = 0, color = "#4a3b2c") =>
      addText(this, x, y, t, { fontSize: `${size}px`, color, fontStyle: "bold" }).setOrigin(0.5).setAlpha(0.55).setAngle(angle);
    label(68, 400, "PŘEDSÍŇ", 24, -90);
    label(225, 690, "WC", 24);
    label(540, 205, "KUCHYŇ");
    label(671, 262, "NAHORU", 22, -90, "#ffffff").setAlpha(0.9);
    label(781, 262, "DOLŮ (SKLEP)", 20, -90, "#ffffff").setAlpha(0.9);
    label(1255, 955, "HLAVNÍ POKOJ", 28);
    label(1030, 318, "Máma stůl", 20, -90, "#ffffff").setAlpha(0.9);
    label(1055, 975, "Dáda stůl", 20, 0, "#ffffff").setAlpha(0.9);
    label(1440, 975, "Táta stůl", 20, 0, "#ffffff").setAlpha(0.9);
    label(1310, 138, "TV na zdi", 20, 0, "#4a3b2c").setAlpha(0.8);
    label(1180, 395, "GAUČ", 22, 0, "#ffffff").setAlpha(0.9);
    label(1434, 268, "GAUČ", 18, -90, "#ffffff").setAlpha(0.9);
    label(535, 790, "STŮL", 26, 0, "#ffffff").setAlpha(0.7);
    label(1715, 345, "BAZÉN", 34, 0, "#0b5b7a").setAlpha(0.9);
    label(1715, 150, "ZAHRADA", 30, 0, "#e8f5e9").setAlpha(0.8);
    label(15, 560, "ULICE", 20, -90, "#ffffff").setAlpha(0.8);
  }

  /** Draws the stone path and stepping stones once into a texture (cheap to render every frame, even on a TV). */
  private drawTrack(tiles: Tile[]) {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const edges: Array<[number, number]> = [];
    tiles.forEach((t, i) => {
      for (const n of this.state.successors(i)) edges.push([i, n]);
      if (t.spur && t.inn !== undefined && !tiles[t.inn].spur) edges.push([i, t.inn]);
    });
    // stone path: dark rim, then light fill
    g.lineStyle(30, 0x5a4632, 0.35);
    edges.forEach(([a, b]) => g.lineBetween(tiles[a].x, tiles[a].y + 3, tiles[b].x, tiles[b].y + 3));
    g.lineStyle(20, 0xf6ecd2, 0.95);
    edges.forEach(([a, b]) => g.lineBetween(tiles[a].x, tiles[a].y, tiles[b].x, tiles[b].y));

    // dashed purple link from each detour trigger to where it sends you
    g.lineStyle(8, 0x7e57c2, 0.95);
    tiles.forEach((t) => {
      if ((t.type === "detour" || t.type === "jump") && !t.onlyFromSpur && t.value !== undefined) {
        dashedLine(g, t.x, t.y, tiles[t.value].x, tiles[t.value].y);
      }
    });

    // stepping stones
    tiles.forEach((t, i) => {
      const base =
        t.type === "detour" && !t.onlyFromSpur ? 0x9d6bff
        : t.type === "finish" ? 0x4cc9f0
        : t.type === "skip" ? 0xff8a65
        : t.type === "jump" ? 0x4dd0e1
        : i === 0 ? 0x66d36e
        : t.spur ? 0xffd8a1
        : 0xf7e8aa;
      const r = t.type === "finish" ? TILE_R + 10 : TILE_R;
      g.fillStyle(0x000000, 0.3).fillCircle(t.x + 3, t.y + 6, r);
      g.fillStyle(shade(base, -0.45), 1).fillCircle(t.x, t.y, r);
      g.fillStyle(base, 1).fillCircle(t.x, t.y, r - 5);
      g.fillStyle(0xffffff, 0.35).fillEllipse(t.x - r * 0.2, t.y - r * 0.35, r * 1.1, r * 0.6);
      if (t.type === "skip") {
        // pause symbol: you wait one turn
        g.fillStyle(0xffffff, 1).fillRoundedRect(t.x - 16, t.y - 18, 12, 36, 3).fillRoundedRect(t.x + 4, t.y - 18, 12, 36, 3);
      }
      if (t.type === "jump") {
        // little TV: you get teleported to the couch
        g.fillStyle(0x263238, 1).fillRoundedRect(t.x - 22, t.y - 16, 44, 30, 5);
        g.fillStyle(0x80deea, 1).fillRect(t.x - 17, t.y - 11, 34, 20);
        g.fillStyle(0x263238, 1).fillRect(t.x - 10, t.y + 15, 20, 4);
      }
      if (t.type === "detour" && !t.onlyFromSpur && t.value !== undefined) {
        // white arrow pointing to where the detour leads
        const target = tiles[t.value];
        const ang = Math.atan2(target.y - t.y, target.x - t.x);
        g.fillStyle(0xffffff, 1).fillTriangle(
          t.x + Math.cos(ang) * 22,
          t.y + Math.sin(ang) * 22,
          t.x + Math.cos(ang + 2.5) * 20,
          t.y + Math.sin(ang + 2.5) * 20,
          t.x + Math.cos(ang - 2.5) * 20,
          t.y + Math.sin(ang - 2.5) * 20,
        );
      }
    });
    if (this.textures.exists("track-art")) this.textures.remove("track-art");
    g.generateTexture("track-art", 1920, 1080);
    g.destroy();
    this.add.image(960, 540, "track-art").setDepth(2);

    addText(this, tiles[0].x, tiles[0].y + 62, "START", { fontSize: "26px", color: "#ffffff", fontStyle: "bold", stroke: "#1b5e20", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(3);
    const finish = tiles.find((t) => t.type === "finish");
    if (finish) {
      addText(this, finish.x, finish.y, "CÍL", { fontSize: "30px", color: "#06496a", fontStyle: "bold" }).setOrigin(0.5).setDepth(3);
    }
  }

  // ------------------------------------------------------------------ pawns

  private pawnPos(tileIndex: number, playerIndex: number) {
    const t = this.state.tiles[tileIndex];
    const n = this.state.players.length;
    // spread pawns on a ring so everybody on a tile stays visible
    const angle = -Math.PI / 2 + (playerIndex / n) * Math.PI * 2;
    const ring = n <= 3 ? 16 : n <= 6 ? 28 : 31;
    return { x: t.x + Math.cos(angle) * ring, y: t.y + Math.sin(angle) * ring };
  }

  private createPawn(p: Player, index: number): Pawn {
    const pos = this.pawnPos(0, index);
    const r = this.state.players.length > 6 ? 14 : this.state.players.length > 3 ? 16 : 20;
    const outer = this.add.container(pos.x, pos.y).setDepth(10);
    const color = hexColor(p.color);
    const shadow = this.add.ellipse(2, r * 0.9, r * 2, r * 0.8, 0x000000, 0.35);
    const inner = this.add.container(0, 0);
    const key = `portrait-${p.id}`;
    if (p.portrait && this.textures.exists(key)) {
      inner.add(this.add.image(0, 0, key).setDisplaySize(r * 2.2, r * 2.2));
      inner.add(this.add.circle(0, 0, r + 1).setStrokeStyle(5, color));
    } else {
      inner.add(this.add.circle(0, 0, r, color).setStrokeStyle(4, 0xffffff));
      inner.add(this.add.circle(-r * 0.3, -r * 0.35, r * 0.35, 0xffffff, 0.3));
      inner.add(
        addText(this, 0, 0, p.name.charAt(0).toUpperCase(), { fontSize: `${Math.round(r * 1.2)}px`, color: "#ffffff", fontStyle: "bold", stroke: "#00000088", strokeThickness: 4 }).setOrigin(0.5),
      );
    }
    outer.add([shadow, inner]);
    return { outer, inner };
  }

  private setActivePawn(index: number) {
    this.pawns.forEach((pw, i) => {
      pw.bounce?.stop();
      pw.bounce = undefined;
      pw.inner.y = 0;
      pw.outer.setDepth(i === index ? 20 : 10);
      pw.outer.setScale(i === index ? 1.3 : 1);
    });
    const active = this.pawns[index];
    active.bounce = this.tweens.add({ targets: active.inner, y: -8, duration: 420, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  }

  // ------------------------------------------------------------------ HUD

  private buildHud(players: Player[]) {
    const bar = this.add.graphics().setDepth(30);
    bar.fillStyle(0x0d1822, 0.92).fillRect(0, 0, 1920, 88);
    bar.fillStyle(0x0d1822, 0.92).fillRect(0, 1008, 1920, 72);
    this.chipGfx = this.add.graphics().setDepth(31);
    this.chipOverlay = this.add.graphics().setDepth(34);
    const n = players.length;
    const w = Math.min(230, Math.floor(1860 / n));
    players.forEach((p, i) => {
      const x = 30 + i * w;
      const t = addText(this, x + 54, 44, p.name, { fontSize: n > 6 ? "30px" : "36px", color: "#ffffff", fontStyle: "bold" })
        .setOrigin(0, 0.5)
        .setDepth(32);
      this.chipTexts.push(t);
      const key = `portrait-${p.id}`;
      if (p.portrait && this.textures.exists(key)) {
        this.add.image(x + 22, 44, key).setDisplaySize(40, 40).setDepth(33); // photo instead of the plain colour dot
      }
    });
    this.message = addText(this, 40, 1044, "", { fontSize: "40px", color: "#ffe9a8", fontStyle: "bold", wordWrap: { width: 1250 } })
      .setOrigin(0, 0.5)
      .setDepth(32);
    this.hint = addText(this, 1880, 1044, isTouch ? S.rollHintTouch : S.rollHint, { fontSize: "34px", color: "#b8c7d4" }).setOrigin(1, 0.5).setDepth(32);
  }

  /** On-screen buttons for phones (no Esc / F keys there). */
  private buildTouchButtons() {
    const button = (x: number, w: number, draw: (g: Phaser.GameObjects.Graphics) => void, onTap: () => void) => {
      const g = this.add.graphics().setDepth(40);
      g.fillStyle(0x1f3347, 1).fillRoundedRect(x - w / 2, 12, w, 64, 16);
      g.lineStyle(3, 0x9fb3c4, 1).strokeRoundedRect(x - w / 2, 12, w, 64, 16);
      draw(g);
      this.add.zone(x, 44, w, 64).setInteractive().setDepth(41).on("pointerdown", onTap);
    };
    // fullscreen
    button(1650, 90, (g) => {
      g.lineStyle(5, 0xffffff, 1);
      const c = 1650, m = 44, d = 16;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        g.lineBetween(c + sx * d, m + sy * d, c + sx * d, m + sy * (d - 12));
        g.lineBetween(c + sx * d, m + sy * d, c + sx * (d - 12), m + sy * d);
      });
    }, () => this.scale.toggleFullscreen());
    // back to menu (needs a second tap to confirm)
    button(1790, 170, () => undefined, () => this.handle("back"));
    addText(this, 1790, 44, S.menuBtn, { fontSize: "34px", color: "#ffffff", fontStyle: "bold" }).setOrigin(0.5).setDepth(41);
  }

  private refreshChips() {
    const players = this.state.players;
    const n = players.length;
    const w = Math.min(230, Math.floor(1860 / n));
    this.chipGfx.clear();
    this.chipOverlay.clear();
    players.forEach((p, i) => {
      const x = 30 + i * w;
      const active = i === this.state.current;
      const col = hexColor(p.color);
      if (active) {
        this.chipGfx.fillStyle(col, 0.35).fillRoundedRect(x - 8, 8, w - 8, 72, 18);
        this.chipGfx.lineStyle(5, 0xffffff, 1).strokeRoundedRect(x - 8, 8, w - 8, 72, 18);
      }
      this.chipGfx.fillStyle(col, 1).fillCircle(x + 22, 44, 20);
      this.chipOverlay.lineStyle(4, col, 1).strokeCircle(x + 22, 44, 21);
      if (!active) this.chipOverlay.fillStyle(0x0d1822, 0.35).fillCircle(x + 22, 44, 20);
      this.chipTexts[i].setAlpha(active ? 1 : 0.65);
      if (p.skipNext) {
        // pause bars on the colour dot: this player misses their next turn
        this.chipOverlay.fillStyle(0x000000, 0.45).fillCircle(x + 22, 44, 20);
        this.chipOverlay.fillStyle(0xffffff, 1).fillRect(x + 14, 35, 6, 18).fillRect(x + 25, 35, 6, 18);
      }
      this.chipTexts[i].setText(p.name);
    });
  }

  private buildDie() {
    this.dieBox = this.add.container(DIE.x, DIE.y).setDepth(25);
    this.dieGfx = this.add.graphics();
    this.dieQuestion = addText(this, 0, 0, "?", { fontSize: "80px", color: "#33425b", fontStyle: "bold" }).setOrigin(0.5);
    this.dieBox.add([this.dieGfx, this.dieQuestion]);
    this.drawDie(0);
  }

  private drawDie(face: number) {
    const s = DIE.size / 2;
    const g = this.dieGfx;
    g.clear();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-s + 4, -s + 8, DIE.size, DIE.size, 24);
    g.fillStyle(0xfdfdfd, 1).fillRoundedRect(-s, -s, DIE.size, DIE.size, 24);
    g.lineStyle(4, 0xb0bec5, 1).strokeRoundedRect(-s, -s, DIE.size, DIE.size, 24);
    this.dieQuestion.setVisible(face === 0);
    const o = 28;
    const spots: Record<number, Array<[number, number]>> = {
      1: [[0, 0]],
      2: [[-o, -o], [o, o]],
      3: [[-o, -o], [0, 0], [o, o]],
      4: [[-o, -o], [o, -o], [-o, o], [o, o]],
      5: [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]],
      6: [[-o, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [o, o]],
    };
    g.fillStyle(0x263238, 1);
    (spots[face] ?? []).forEach(([dx, dy]) => g.fillCircle(dx, dy, 10));
  }

  private async rollDiceAnimation(final: number) {
    Sfx.roll();
    for (let i = 0; i < 9; i++) {
      this.drawDie(1 + Math.floor(Math.random() * 6));
      this.dieBox.setAngle((Math.random() - 0.5) * 40);
      this.dieBox.setScale(1 + Math.random() * 0.12);
      await this.delay(70);
    }
    this.dieBox.setAngle(0);
    this.drawDie(final);
    this.tweens.add({ targets: this.dieBox, scale: { from: 1.25, to: 1 }, duration: 250, ease: "Back.easeOut" });
  }

  private say(text: string) {
    this.message.setText(text);
  }

  private updateTurn(initial = false) {
    const p = this.state.currentPlayer;
    this.refreshChips();
    this.setActivePawn(this.state.current);
    this.hint.setText(isTouch ? S.rollHintTouch : S.rollHint);
    this.dieIdle?.stop();
    this.dieBox.setScale(1);
    this.dieIdle = this.tweens.add({ targets: this.dieBox, scale: 1.08, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    if (initial) this.say(`${S.turn(p.name)}   ·   ${S.detourHint}`);
  }

  // ------------------------------------------------------------------ input / flow

  private handle(a: Action) {
    if (a === "back") {
      if (this.quitArmed) {
        this.scene.start("Menu");
      } else {
        this.quitArmed = true;
        this.say(isTouch ? S.quitConfirmTouch : S.quitConfirm);
        this.time.delayedCall(3000, () => {
          this.quitArmed = false;
        });
      }
      return;
    }
    this.quitArmed = false;
    if (a === "ok" && !this.busy) void this.takeTurn();
  }

  private tween(target: object, x: number, y: number, duration: number) {
    return new Promise<void>((res) =>
      this.tweens.add({ targets: target, x, y, duration, ease: "Sine.easeInOut", onComplete: () => res() }),
    );
  }

  private tween2(target: object, props: Record<string, number>, duration: number) {
    return new Promise<void>((res) =>
      this.tweens.add({ targets: target, ...props, duration, ease: "Sine.easeInOut", onComplete: () => res() }),
    );
  }

  private delay(ms: number) {
    return new Promise<void>((res) => this.time.delayedCall(ms, () => res()));
  }

  private async hopTo(index: number, tile: number) {
    const pawn = this.pawns[index];
    const pos = this.pawnPos(tile, index);
    pawn.bounce?.stop();
    pawn.bounce = undefined;
    pawn.inner.y = 0;
    Sfx.step();
    this.tweens.add({ targets: pawn.inner, y: -22, duration: 110, yoyo: true, ease: "Sine.easeOut" });
    await this.tween(pawn.outer, pos.x, pos.y, 230);
  }

  private async takeTurn() {
    this.busy = true;
    const idx = this.state.current;
    const player = this.state.players[idx];
    const forced = import.meta.env.DEV ? (window as unknown as { __nextRoll?: number }).__nextRoll : undefined; // dev-only test hook
    const roll = forced ?? rollDie();
    this.hint.setText("");
    this.dieIdle?.stop();
    this.dieBox.setScale(1);
    this.say(S.turn(player.name));

    await this.rollDiceAnimation(roll);
    this.say(S.rolled(player.name, roll));
    await this.delay(250);

    this.state.beginMove(roll);
    for (;;) {
      let s = this.state.step();
      if (s.kind === "done") break;
      if (s.kind === "choose") s = this.state.choose(s.options[0]); // optional forks are unused on the current board
      if (s.kind === "moved") await this.hopTo(idx, s.to);
    }

    const result = this.state.resolve();
    Sfx.land();
    if (result.skipped) Sfx.wait();
    const untriggered = result.tile.type === "detour" && result.final === result.landed; // conditional detour that did not fire
    if (result.tile.text && !untriggered) {
      this.say(`${player.name}: ${result.tile.text}`);
      await this.delay(result.tile.type === "detour" ? 1300 : 1100);
    }
    if (result.final !== result.landed) {
      if (result.tile.type === "detour" || result.tile.type === "jump") Sfx.detour();
      const pos = this.pawnPos(result.final, idx);
      const pawn = this.pawns[idx].outer;
      if (result.tile.type === "jump") {
        // teleport: shrink, reappear on the target tile
        const full = pawn.scaleX;
        await this.tween2(pawn, { scale: 0.05 }, 280);
        pawn.setPosition(pos.x, pos.y);
        await this.tween2(pawn, { scale: full }, 320);
      } else {
        await this.tween(pawn, pos.x, pos.y, 750);
      }
    }

    if (result.won) {
      Sfx.win();
      await this.delay(900);
      this.scene.start("Win", { name: player.name, color: player.color, portrait: player.portrait ? `portrait-${player.id}` : null });
      return;
    }

    const skipped = result.extraTurn ? [] : this.state.nextTurn();
    this.updateTurn();
    if (skipped.length) this.say(skipped.map((i) => S.skipped(this.state.players[i].name)).join(" "));
    else this.say(S.turn(this.state.currentPlayer.name));
    this.busy = false;
  }
}
