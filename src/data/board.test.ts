import { describe, expect, it } from "vitest";
import board from "./board.json";
import { GameState, Player, Tile } from "../game/GameState";

const tiles = board.tiles as Tile[];
const gs = () => new GameState(tiles, [] as Player[]);

describe("board.json", () => {
  it("has valid successor and jump targets", () => {
    const g = gs();
    tiles.forEach((t, i) => {
      for (const n of g.successors(i)) expect(n).toBeGreaterThanOrEqual(0), expect(n).toBeLessThan(tiles.length);
      if (t.type === "jump" || t.type === "detour") {
        expect(t.value).toBeDefined();
        expect(t.value).toBeLessThan(tiles.length);
      }
    });
  });

  it("has exactly one finish tile and every tile can reach it", () => {
    const g = gs();
    const finishes = tiles.map((t, i) => (t.type === "finish" ? i : -1)).filter((i) => i >= 0);
    expect(finishes).toHaveLength(1);
    const reach = (from: number, seen = new Set<number>()): boolean => {
      if (from === finishes[0]) return true;
      if (seen.has(from)) return false;
      seen.add(from);
      const t = tiles[from];
      const nbrs = [...g.successors(from), ...(t.spur && t.inn !== undefined ? [t.inn] : [])];
      return nbrs.some((n) => reach(n, seen));
    };
    tiles.forEach((_, i) => expect(reach(i), `tile ${i} cannot reach finish`).toBe(true));
  });

  it("all tiles are reachable from start (including via detours)", () => {
    const g = gs();
    const seen = new Set<number>();
    const walk = (i: number) => {
      if (seen.has(i)) return;
      seen.add(i);
      g.successors(i).forEach(walk);
      const t = tiles[i];
      if ((t.type === "detour" || t.type === "jump") && t.value !== undefined) walk(t.value);
    };
    walk(0);
    expect(seen.size).toBe(tiles.length);
  });

  it("keeps tiles from overlapping (radius 44 => centres >= 88 apart)", () => {
    for (let a = 0; a < tiles.length; a++)
      for (let b = a + 1; b < tiles.length; b++) {
        const d = Math.hypot(tiles[a].x - tiles[b].x, tiles[a].y - tiles[b].y);
        expect(d, `tiles ${a} and ${b}`).toBeGreaterThanOrEqual(88);
      }
  });

  it("spurs are well-formed (inn set, no back/detour/jump tiles inside)", () => {
    tiles.forEach((t, i) => {
      if (!t.spur) return;
      expect(t.inn, `spur tile ${i}`).toBeDefined();
      expect(["back", "detour", "jump", "finish"]).not.toContain(t.type);
    });
  });
});
