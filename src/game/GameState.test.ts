import { describe, expect, it } from "vitest";
import { GameState, Player, Tile, rollDie } from "./GameState";

const mk = (types: Array<Partial<Tile> & { type: Tile["type"] }>): Tile[] =>
  types.map((t, i) => ({ x: i, y: 0, ...t }));

const players = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`, name: `P${i}`, color: "#fff", portrait: null, position: 0, skipNext: false, history: [], returning: false,
  }));

const line = (n: number): Tile[] =>
  mk([...Array(n - 1).fill({ type: "normal" }), { type: "finish" }]);

describe("GameState", () => {
  it("moves forward on normal tiles", () => {
    const g = new GameState(line(10), players(2));
    expect(g.applyRoll(3).final).toBe(3);
  });

  it("goes back along the route on a back tile", () => {
    const tiles = mk([{ type: "normal" }, { type: "normal" }, { type: "normal" }, { type: "back", value: 2 }, { type: "finish" }]);
    const g = new GameState(tiles, players(2));
    expect(g.applyRoll(3).final).toBe(1);
  });

  it("jumps on a jump tile", () => {
    const tiles = mk([{ type: "normal" }, { type: "jump", value: 3 }, { type: "normal" }, { type: "normal" }, { type: "finish" }]);
    const g = new GameState(tiles, players(2));
    expect(g.applyRoll(1).final).toBe(3);
  });

  it("an onlyFromSpur detour triggers only when arriving from a spur", () => {
    const tiles = mk([
      { type: "normal" }, // 0
      { type: "detour", value: 3 }, // 1: enter the spur
      { type: "detour", value: 3, onlyFromSpur: true }, // 2: after the spur
      { type: "normal", next: [4], spur: true, inn: 2 }, // 3
      { type: "normal", next: [], spur: true, inn: 3 }, // 4
      { type: "normal" },
    ]);
    tiles[2].next = [5];
    const a = new GameState(tiles, players(1));
    expect(a.applyRoll(2).final).toBe(2); // walked past tile 1, straight onto tile 2: normal
    const b = new GameState(tiles, players(1));
    expect(b.applyRoll(1).final).toBe(3); // landed on 1 -> spur start
    expect(b.applyRoll(3).final).toBe(3); // 3 -> 4 -> 3 -> 2 (arrives from the spur) -> detour again
  });

  it("jump + wait teleports the player and makes them miss the next turn", () => {
    const tiles = mk([{ type: "normal" }, { type: "jump", value: 4, wait: true }, { type: "normal" }, { type: "normal" }, { type: "normal", next: [2] }, { type: "finish" }]);
    const g = new GameState(tiles, players(2));
    const r = g.applyRoll(1);
    expect(r.final).toBe(4);
    expect(r.skipped).toBe(true);
    expect(g.nextTurn()).toEqual([]); // P1 plays
    expect(g.nextTurn()).toEqual([0]); // P0 is skipped once, P1 plays again
  });

  it("grants an extra turn on an again tile", () => {
    const tiles = mk([{ type: "normal" }, { type: "again" }, { type: "finish" }]);
    const g = new GameState(tiles, players(2));
    expect(g.applyRoll(1).extraTurn).toBe(true);
  });

  it("skips a turn after landing on a skip tile", () => {
    const tiles = mk([{ type: "normal" }, { type: "skip" }, { type: "normal" }, { type: "finish" }]);
    const g = new GameState(tiles, players(2));
    g.applyRoll(1);
    expect(g.nextTurn()).toEqual([]);
    expect(g.current).toBe(1);
    expect(g.nextTurn()).toEqual([0]);
    expect(g.current).toBe(1);
  });

  it("wins when reaching or overshooting the finish", () => {
    const g = new GameState(line(3), players(2));
    const r = g.applyRoll(6);
    expect(r.won).toBe(true);
    expect(g.winner).toBe(0);
  });

  it("rollDie returns 1..6", () => {
    expect(rollDie(() => 0)).toBe(1);
    expect(rollDie(() => 0.999)).toBe(6);
  });
});

describe("mandatory detours", () => {
  // 0 -> 1(detour to 4) -> 2 -> 3 -> 6 ; side route 4 -> 5 -> 3 ; 6 finish
  const tiles = () =>
    mk([
      { type: "normal" },
      { type: "detour", value: 4 },
      { type: "normal" },
      { type: "normal", next: [6] },
      { type: "normal", next: [5] },
      { type: "normal", next: [3] },
      { type: "finish", next: [] },
    ]);

  it("forces the player onto the detour when landing on the trigger tile", () => {
    const g = new GameState(tiles(), players(2));
    const r = g.applyRoll(1);
    expect(r.landed).toBe(1);
    expect(r.final).toBe(4);
    expect(g.players[0].position).toBe(4);
  });

  it("continues along the detour on the next roll and rejoins the main path", () => {
    const g = new GameState(tiles(), players(2));
    g.applyRoll(1);
    expect(g.applyRoll(2).final).toBe(3);
  });

  it("does not force a detour when only passing over the trigger tile", () => {
    const g = new GameState(tiles(), players(2));
    expect(g.applyRoll(2).final).toBe(2);
  });
});

describe("forks (player choice)", () => {
  // 0 -> 1 -> (2 main | 4 detour); 2 -> 3 -> 5 ; 4 -> 5 ; 5 finish
  const forked = () =>
    mk([
      { type: "normal" },
      { type: "normal", next: [2, 4] },
      { type: "normal", next: [3] },
      { type: "normal", next: [5] },
      { type: "normal", next: [5] },
      { type: "finish" },
    ]);

  it("asks for a choice at a fork and not before", () => {
    const g = new GameState(forked(), players(2));
    g.beginMove(3);
    expect(g.step()).toEqual({ kind: "moved", from: 0, to: 1 });
    expect(g.step()).toEqual({ kind: "choose", at: 1, options: [2, 4] });
  });

  it("follows the chosen branch", () => {
    const g = new GameState(forked(), players(2));
    g.beginMove(3);
    g.step();
    g.step();
    g.choose(4);
    expect(g.step()).toEqual({ kind: "moved", from: 4, to: 5 });
    expect(g.resolve().won).toBe(true);
  });

  it("rejects an invalid choice", () => {
    const g = new GameState(forked(), players(2));
    g.beginMove(3);
    g.step();
    g.step();
    expect(() => g.choose(3)).toThrow();
  });

  it("does not ask for a choice when the move ends on the fork tile", () => {
    const g = new GameState(forked(), players(2));
    g.beginMove(1);
    g.step();
    expect(g.step()).toEqual({ kind: "done" });
  });

  it("back follows the detour actually taken", () => {
    const tiles = forked();
    tiles[4] = { ...tiles[4], type: "back", value: 2 };
    const g = new GameState(tiles, players(2));
    const r = g.applyRoll(2, () => 4); // 0->1->4 (choose detour) lands on back 2
    expect(r.final).toBe(0);
  });
});

describe("out-and-back spurs", () => {
  // main: 0 -> 1(detour into spur) -> 2 -> 3 -> 4(finish). spur: 5 -> 6 -> 7 (dead end); returns to main tile 2.
  const tiles = () =>
    mk([
      { type: "normal" },
      { type: "detour", value: 5 },
      { type: "normal" },
      { type: "normal" },
      { type: "finish", next: [] },
      { type: "normal", spur: true, next: [6], inn: 2 },
      { type: "normal", spur: true, next: [7], inn: 5 },
      { type: "normal", spur: true, next: [], inn: 6 },
    ]);

  it("walks out to the end, bounces, and returns over the same tiles", () => {
    const g = new GameState(tiles(), players(2));
    g.applyRoll(1); // lands on detour -> placed on spur tile 5
    expect(g.players[0].position).toBe(5);
    expect(g.applyRoll(2).final).toBe(7); // 5 -> 6 -> 7 (end)
    expect(g.applyRoll(2).final).toBe(5); // bounce: 7 -> 6 -> 5
    expect(g.players[0].returning).toBe(true);
  });

  it("leaves the spur onto the main route and carries on", () => {
    const g = new GameState(tiles(), players(2));
    g.applyRoll(1);
    // from 5: out 6, out 7, back 6, back 5, exit to 2, then 3
    expect(g.applyRoll(6).final).toBe(3);
    expect(g.players[0].returning).toBe(false);
  });

  it("a short roll stays on the spur", () => {
    const g = new GameState(tiles(), players(2));
    g.applyRoll(1);
    expect(g.applyRoll(1).final).toBe(6);
  });
});
