// Procedural artwork for the board: garden, house (floor plan from the user's sketch) and pool.
// Baked once into a texture ("board-art"). Replace by public/assets/board/background.png if you have real art.
import Phaser from "phaser";
import { COLORS } from "./theme";

export const BOARD_ART_KEY = "board-art";

// Layout constants (1920x1080 logical canvas). Left = street, right = pool side.
export const HOUSE = { x: 40, y: 100, w: 1460, h: 900 };
export const POOL = { cx: 1715, cy: 540, w: 300, h: 320 };

type G = Phaser.GameObjects.Graphics;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function woodFloor(g: G, x: number, y: number, w: number, h: number, base: number, seed: number) {
  const r = rng(seed);
  const plank = 34;
  for (let py = y, row = 0; py < y + h; py += plank, row++) {
    const hh = Math.min(plank, y + h - py);
    const tint = (r() - 0.5) * 0.12;
    g.fillStyle(tint >= 0 ? lighten(base, tint) : lighten(base, tint), 1).fillRect(x, py, w, hh);
    g.lineStyle(2, 0x000000, 0.14).lineBetween(x, py, x + w, py);
    // joints
    let jx = x + r() * 120 + (row % 2) * 70;
    while (jx < x + w) {
      g.lineStyle(2, 0x000000, 0.12).lineBetween(jx, py, jx, py + hh);
      jx += 160 + r() * 120;
    }
  }
}

function lighten(color: number, amt: number): number {
  const rr = (color >> 16) & 255;
  const gg = (color >> 8) & 255;
  const bb = color & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return (f(rr) << 16) | (f(gg) << 8) | f(bb);
}

function checker(g: G, x: number, y: number, w: number, h: number, size: number, c1: number, c2: number) {
  for (let py = 0; py * size < h; py++) {
    for (let px = 0; px * size < w; px++) {
      g.fillStyle((px + py) % 2 === 0 ? c1 : c2, 1).fillRect(
        x + px * size,
        y + py * size,
        Math.min(size, w - px * size),
        Math.min(size, h - py * size),
      );
    }
  }
}

function tree(g: G, x: number, y: number, r: number) {
  g.fillStyle(0x000000, 0.25).fillEllipse(x + r * 0.25, y + r * 0.35, r * 2.1, r * 1.8);
  g.fillStyle(0x2e7d32, 1).fillCircle(x, y, r);
  g.fillStyle(0x388e3c, 1).fillCircle(x - r * 0.2, y - r * 0.2, r * 0.8);
  g.fillStyle(0x4caf50, 0.9).fillCircle(x - r * 0.35, y - r * 0.35, r * 0.45);
}

function chair(g: G, x: number, y: number, color = 0x7a5a3a) {
  g.fillStyle(0x000000, 0.2).fillCircle(x + 2, y + 3, 17);
  g.fillStyle(color, 1).fillCircle(x, y, 16);
  g.fillStyle(lighten(color, 0.2), 1).fillCircle(x - 2, y - 2, 10);
}

function desk(g: G, x: number, y: number, w: number, h: number) {
  g.fillStyle(0x000000, 0.22).fillRect(x + 4, y + 5, w, h);
  g.fillStyle(0x8a6540, 1).fillRect(x, y, w, h);
  g.fillStyle(0xa57a4c, 1).fillRect(x + 3, y + 3, w - 6, h - 6);
  g.lineStyle(2, 0x6b4a2c, 1).strokeRect(x, y, w, h);
}

export function buildBoardTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(BOARD_ART_KEY)) scene.textures.remove(BOARD_ART_KEY);
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const r = rng(7);

  // ---------- garden ----------
  g.fillStyle(0x4a9a4f, 1).fillRect(0, 0, 1920, 1080);
  for (let i = 0; i < 90; i++) {
    g.fillStyle(r() > 0.5 ? 0x56a85a : 0x3f8a45, 0.5).fillEllipse(r() * 1920, r() * 1080, 80 + r() * 160, 40 + r() * 80);
  }
  for (let i = 0; i < 700; i++) {
    const gx = r() * 1920;
    const gy = r() * 1080;
    g.lineStyle(2, r() > 0.5 ? 0x62b866 : 0x387a3e, 0.8).lineBetween(gx, gy, gx + (r() - 0.5) * 6, gy - 6 - r() * 6);
  }
  // street on the left
  g.fillStyle(0x4b4f55, 1).fillRect(0, 0, 30, 1080);
  g.fillStyle(0xd9c24a, 1);
  for (let y = 20; y < 1080; y += 70) g.fillRect(13, y, 4, 36);
  g.fillStyle(0xbfbfbf, 1).fillRect(30, 0, 10, 1080); // pavement

  // ---------- yard decorations ----------
  [
    [1575, 150, 52],
    [1840, 120, 60],
    [1880, 300, 44],
    [1585, 960, 50],
    [1860, 970, 58],
    [1530, 1050, 38],
  ].forEach(([x, y, rad]) => tree(g, x, y, rad));
  // flower patches
  const flowers = [0xff6b9a, 0xffd166, 0xffffff, 0xff9f43, 0xc792ea];
  [
    [1560, 280],
    [1590, 840],
    [1830, 800],
    [1650, 245],
    [1800, 880],
  ].forEach(([fx, fy]) => {
    g.fillStyle(0x2e6e36, 0.6).fillEllipse(fx, fy, 120, 60);
    for (let i = 0; i < 16; i++) {
      g.fillStyle(flowers[Math.floor(r() * flowers.length)], 1).fillCircle(fx + (r() - 0.5) * 100, fy + (r() - 0.5) * 46, 5);
    }
  });
  // hedge along the house
  for (let y = 120; y < 430; y += 34) g.fillStyle(0x2f7a38, 1).fillCircle(1522, y, 18);
  for (let y = 670; y < 990; y += 34) g.fillStyle(0x2f7a38, 1).fillCircle(1522, y, 18);

  // ---------- pool ----------
  const px = POOL.cx - POOL.w / 2;
  const py = POOL.cy - POOL.h / 2;
  g.fillStyle(0x000000, 0.25).fillRoundedRect(px - 14, py - 8, POOL.w + 36, POOL.h + 36, 40);
  g.fillStyle(0xe9e2d2, 1).fillRoundedRect(px - 24, py - 24, POOL.w + 48, POOL.h + 48, 38); // stone edge
  g.lineStyle(3, 0xbdb5a2, 1).strokeRoundedRect(px - 24, py - 24, POOL.w + 48, POOL.h + 48, 38);
  g.fillStyle(0x2aa7d6, 1).fillRoundedRect(px, py, POOL.w, POOL.h, 24);
  g.fillGradientStyle(0x6fdcf7, 0x6fdcf7, 0x1c86c6, 0x1c86c6, 1).fillRoundedRect(px + 6, py + 6, POOL.w - 12, POOL.h - 12, 20);
  g.lineStyle(2, 0xffffff, 0.18);
  for (let y = py + 40; y < py + POOL.h - 20; y += 40) g.lineBetween(px + 14, y, px + POOL.w - 14, y);
  for (let x = px + 40; x < px + POOL.w - 20; x += 40) g.lineBetween(x, py + 14, x, py + POOL.h - 14);
  // ladder
  g.lineStyle(5, 0xcfd8dc, 1);
  g.beginPath().moveTo(px - 8, py + 60).lineTo(px + 22, py + 60).strokePath();
  g.beginPath().moveTo(px - 8, py + 90).lineTo(px + 22, py + 90).strokePath();
  g.lineStyle(5, 0xcfd8dc, 1).strokeCircle(px - 8, py + 75, 15);
  // loungers
  [[px + POOL.w + 22, py + 40], [px + POOL.w + 22, py + 240]].forEach(([lx, ly]) => {
    g.fillStyle(0x000000, 0.2).fillRoundedRect(lx - 14, ly - 40, 32, 100, 8);
    g.fillStyle(0xfff3c4, 1).fillRoundedRect(lx - 16, ly - 44, 32, 100, 8);
    g.fillStyle(0xff8a65, 1).fillRoundedRect(lx - 16, ly - 44, 32, 24, 8);
  });

  // ---------- house ----------
  const { x: hx, y: hy, w: hw, h: hh } = HOUSE;
  g.fillStyle(0x000000, 0.3).fillRect(hx + 12, hy + 12, hw, hh);

  // floors
  woodFloor(g, 275, 424, 561, 576, 0xd9b98c, 11); // dining + under-stairs corridor
  checker(g, 275, 100, 341, 324, 54, 0xf3ecda, 0xd8cdb2); // kitchen
  woodFloor(g, 836, 480, 664, 520, 0xcd9f6b, 23); // main room
  woodFloor(g, 1059, 100, 441, 380, 0xc9a06f, 31); // TV area
  g.fillStyle(0xb9c4b3, 1).fillRect(836, 100, 223, 380); // Mum's office carpet
  for (let i = 0; i < 160; i++) g.fillStyle(0xa8b4a2, 0.6).fillRect(836 + r() * 223, 100 + r() * 380, 3, 3);
  checker(g, 40, 100, 235, 545, 60, 0xd6ccb4, 0xc6bba2); // hall
  checker(g, 40, 645, 235, 355, 44, 0xe6f0f5, 0xc4d9e4); // WC
  // stairs: two flights side by side - left goes UP, right goes DOWN to the basement
  const flight = (fx: number, up: boolean) => {
    g.fillStyle(up ? 0xcbbd9d : 0x9b8f78, 1).fillRect(fx, 100, 110, 324);
    for (let sy = 100, i = 0; sy < 424; sy += 27, i++) {
      const light = up ? (i % 2 ? 0xd7caab : 0xc2b393) : i % 2 ? 0xa59a82 : 0x8f846d;
      g.fillStyle(light, 1).fillRect(fx, sy, 110, 27);
      g.lineStyle(2, 0x6b5a45, 0.7).lineBetween(fx, sy, fx + 110, sy);
    }
    // direction arrow
    g.fillStyle(0xffffff, 0.85);
    g.fillTriangle(fx + 55, 340, fx + 30, 375, fx + 80, 375); // both flights point away from the entrance
    g.fillStyle(0x6b4a2c, 1).fillRect(fx, 424, 110, 8); // railing
  };
  flight(616, true);
  flight(726, false);
  g.fillStyle(0x6b4a2c, 1).fillRect(724, 100, 4, 324); // divider between the flights
  g.fillStyle(0x6b4a2c, 1).fillRect(616, 100, 6, 324);

  // rugs
  g.fillStyle(0xa8503f, 0.55).fillRoundedRect(98, 130, 104, 440, 12);
  g.lineStyle(3, 0xf1dfc0, 0.6).strokeRoundedRect(106, 138, 88, 424, 10);
  g.fillStyle(0x5f86a0, 0.45).fillRoundedRect(1085, 215, 340, 215, 24);
  g.lineStyle(4, 0xeaf2f7, 0.5).strokeRoundedRect(1095, 225, 320, 195, 18);

  // kitchen
  g.fillStyle(0x000000, 0.2).fillRect(282, 108, 330, 50);
  g.fillStyle(0xe8e3d8, 1).fillRect(278, 104, 330, 46);
  g.fillStyle(0x9b9488, 1).fillRect(278, 104, 330, 8);
  g.fillStyle(0xb8ccd8, 1).fillRoundedRect(330, 116, 70, 26, 6); // sink
  g.fillStyle(0x7f8c93, 1).fillCircle(365, 129, 5);
  g.fillStyle(0x3a3a3a, 1).fillRect(470, 114, 100, 30); // hob
  [[488, 122], [488, 136], [520, 122], [520, 136], [552, 122], [552, 136]].forEach(([cx, cy]) =>
    g.lineStyle(2, 0xbdbdbd, 1).strokeCircle(cx, cy, 6));
  g.fillStyle(0xdde3e6, 1).fillRoundedRect(282, 160, 54, 86, 6); // fridge
  g.lineStyle(2, 0x9aa5ab, 1).strokeRoundedRect(282, 160, 54, 86, 6);
  g.lineBetween(282, 196, 336, 196);
  g.fillStyle(0x9aa5ab, 1).fillRect(328, 170, 3, 20).fillRect(328, 204, 3, 28);

  // dining table + chairs
  [[430, 700], [545, 700], [655, 700], [430, 880], [545, 880], [655, 880], [340, 790], [735, 790]].forEach(([cx, cy]) =>
    chair(g, cx, cy, 0x8a6a45));
  desk(g, 363, 725, 343, 128);
  g.fillStyle(0xb98b58, 1).fillRect(366, 728, 337, 122);
  [[420, 750], [535, 750], [650, 750], [420, 828], [535, 828], [650, 828]].forEach(([cx, cy]) => {
    g.fillStyle(0xffffff, 1).fillCircle(cx, cy, 13);
    g.lineStyle(2, 0xcfd8dc, 1).strokeCircle(cx, cy, 8);
  });
  g.fillStyle(0xe57373, 1).fillRoundedRect(505, 780, 60, 20, 8); // table runner / bowl

  // Mum's office
  g.fillStyle(0x6b4a2c, 1).fillRect(846, 104, 190, 26); // bookshelf
  const books = [0xc0392b, 0x2980b9, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22];
  for (let i = 0; i < 21; i++) g.fillStyle(books[i % books.length], 1).fillRect(850 + i * 8.9, 108, 6, 18);
  desk(g, 1000, 210, 59, 215);
  g.fillStyle(0x2b2b2b, 1).fillRect(1006, 292, 28, 36); // laptop base
  g.fillStyle(0x7fb3d5, 1).fillRect(1009, 296, 22, 28);
  g.fillStyle(0xffffff, 1).fillRect(1042, 240, 10, 14); // coffee mug / papers
  chair(g, 972, 318, 0x5b6b7a);

  // TV mounted flat on the top wall
  g.fillStyle(0x000000, 0.3).fillRoundedRect(1214, 106, 205, 14, 4);
  g.fillStyle(0x15151a, 1).fillRoundedRect(1210, 102, 205, 14, 4);
  g.fillStyle(0x4e6a8a, 1).fillRect(1216, 105, 193, 5);
  // sofa 1 (purple, the big one): faces the TV (north), its back is towards the south
  const sx = 1137, sy = 250;
  g.fillStyle(0x000000, 0.25).fillRoundedRect(sx + 6, sy + 7, 250, 88, 20);
  g.fillStyle(0x6f4d82, 1).fillRoundedRect(sx, sy, 250, 88, 20);
  g.fillStyle(0x8e6b9e, 1).fillRoundedRect(sx + 10, sy + 7, 230, 52, 13);
  [15, 91, 167].forEach((dx) => g.fillStyle(0xa58ab4, 1).fillRoundedRect(sx + dx, sy + 11, 68, 44, 11));
  g.fillStyle(0x5f4272, 1).fillRoundedRect(sx, sy, 20, 80, 9).fillRoundedRect(sx + 230, sy, 20, 80, 9);
  g.fillStyle(0x5f4272, 1).fillRoundedRect(sx + 10, sy + 61, 230, 25, 11);
  // sofa 2 (blue, smaller): against the right wall, back turned towards the garden, facing west
  const bx = 1408, by = 190, bw = 80, bh = 156;
  g.fillStyle(0x000000, 0.25).fillRoundedRect(bx + 6, by + 7, bw, bh, 16);
  g.fillStyle(0x5a6f8a, 1).fillRoundedRect(bx, by, bw, bh, 16);
  g.fillStyle(0x7d93b0, 1).fillRoundedRect(bx + 4, by + 11, bw - 26, bh - 22, 12);
  g.fillStyle(0x47596f, 1).fillRoundedRect(bx + bw - 20, by, 20, bh, 10);
  // plants
  [[1470, 140], [865, 455]].forEach(([cx, cy]) => {
    g.fillStyle(0x000000, 0.2).fillCircle(cx + 3, cy + 4, 22);
    g.fillStyle(0xb5651d, 1).fillCircle(cx, cy, 14);
    g.fillStyle(0x2e7d32, 1).fillCircle(cx - 8, cy - 6, 14).fillCircle(cx + 9, cy - 4, 13).fillCircle(cx, cy + 8, 12);
  });

  // desks (Dáda, Táta)
  chair(g, 1055, 862, 0x6a8f6a);
  desk(g, 980, 890, 150, 110);
  g.fillStyle(0x1f1f24, 1).fillRect(1030, 900, 52, 9).fillRect(1052, 909, 8, 10);
  chair(g, 1440, 850, 0x6a7fa0);
  desk(g, 1380, 880, 120, 120);
  g.fillStyle(0x1f1f24, 1).fillRect(1415, 890, 52, 9).fillRect(1437, 899, 8, 10);

  // WC
  g.fillStyle(0x000000, 0.18).fillRoundedRect(215, 945, 44, 30, 6);
  g.fillStyle(0xffffff, 1).fillRoundedRect(212, 940, 44, 30, 6); // tank
  g.fillStyle(0xf5f5f5, 1).fillEllipse(234, 905, 40, 52);
  g.lineStyle(3, 0xcfd8dc, 1).strokeEllipse(234, 905, 40, 52);
  g.fillStyle(0xffffff, 1).fillRoundedRect(46, 940, 44, 40, 8); // sink
  g.fillStyle(0xb8ccd8, 1).fillCircle(68, 960, 12);

  // ---------- walls (one continuous line hall+WC, door gaps) ----------
  const wall = COLORS.wall;
  g.lineStyle(10, wall, 1);
  g.strokeRect(hx, hy, hw, hh);
  g.lineBetween(275, 100, 275, 490);
  g.lineBetween(275, 625, 275, 1000);
  g.lineBetween(40, 645, 90, 645);
  g.lineBetween(220, 645, 275, 645);
  g.lineBetween(836, 690, 836, 1000);
  g.lineBetween(1059, 100, 1059, 480);
  // overwrite outer wall where the garden door is
  g.lineStyle(14, 0x4a9a4f, 1).lineBetween(1500, 460, 1500, 620);
  g.lineStyle(4, 0xbfe6ff, 1).lineBetween(1500, 460, 1500, 620);
  g.lineStyle(4, 0xffffff, 1).lineBetween(1494, 460, 1494, 620);
  g.lineStyle(3, 0xffffff, 1).lineBetween(1494, 540, 1506, 540);
  // front door on the street side
  g.fillStyle(0x7a4a24, 1).fillRect(32, 100, 16, 100);
  g.fillStyle(0xe9c46a, 1).fillCircle(42, 150, 4);
  g.fillStyle(0xb5651d, 1).fillRoundedRect(46, 215, 60, 26, 6); // door mat
  // interior doors (swing arcs)
  g.lineStyle(3, 0x8a6a45, 0.8);
  g.beginPath().arc(275, 625, 70, Math.PI * 1.5, Math.PI * 2, false).strokePath();
  g.lineBetween(275, 625, 275, 555);
  g.beginPath().arc(90, 645, 70, 0, Math.PI * 0.5, false).strokePath();
  g.lineBetween(90, 645, 160, 645);
  // windows
  const win = (x: number, y: number, w: number, h: number) => {
    g.fillStyle(0xbfe6ff, 1).fillRect(x, y, w, h);
    g.lineStyle(3, 0xffffff, 1).strokeRect(x, y, w, h);
    if (w > h) g.lineBetween(x + w / 2, y, x + w / 2, y + h);
    else g.lineBetween(x, y + h / 2, x + w, y + h / 2);
  };
  win(330, 94, 130, 14);
  win(880, 94, 110, 14);
  win(400, 992, 150, 14);
  win(1160, 992, 160, 14);
  win(34, 800, 14, 120);

  g.generateTexture(BOARD_ART_KEY, 1920, 1080);
  g.destroy();
}

/** Animated shimmer on the pool water. Call once after adding the art image. */
export function addPoolShimmer(scene: Phaser.Scene) {
  const px = POOL.cx - POOL.w / 2;
  const py = POOL.cy - POOL.h / 2;
  for (let i = 0; i < 16; i++) {
    const sx = px + 24 + Math.random() * (POOL.w - 48);
    const sy = py + 24 + Math.random() * (POOL.h - 48);
    const s = scene.add.ellipse(sx, sy, 30 + Math.random() * 40, 6, 0xffffff, 0.35).setDepth(0.5);
    scene.tweens.add({
      targets: s,
      x: sx + (Math.random() - 0.5) * 30,
      alpha: { from: 0.05, to: 0.45 },
      duration: 1200 + Math.random() * 1600,
      yoyo: true,
      repeat: -1,
      delay: Math.random() * 1500,
      ease: "Sine.easeInOut",
    });
  }
}
