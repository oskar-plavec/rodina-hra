// Pure game logic - no Phaser imports, so it can be unit-tested.
// The board is a graph: each tile has 1+ successors (`next`). More than one = a detour fork.

export type TileType = "normal" | "back" | "skip" | "again" | "jump" | "detour" | "finish";

export interface Tile {
  x: number;
  y: number;
  type: TileType;
  value?: number; // back: steps, jump/detour: target tile index
  text?: string; // Czech flavour text
  onlyFromSpur?: boolean; // detour that only triggers when the player arrives straight from a spur (otherwise a normal tile)
  wait?: boolean; // landing here also makes the player miss their next turn (e.g. jump + wait = teleport and watch TV)
  next?: number[]; // successors; default [index + 1]; empty/absent on the last tile
  // Out-and-back spur (dead-end side route walked there and back over the SAME tiles):
  spur?: boolean; // tile belongs to a spur
  inn?: number; // the tile one step closer to the entrance; for the first spur tile, the main-route tile to rejoin
}

export interface Player {
  id: string;
  name: string;
  color: string;
  portrait: string | null;
  position: number;
  skipNext: boolean;
  history: number[]; // main-route tiles visited before the current one (used for "back"; spur tiles are not recorded)
  returning: boolean; // on a spur: walking back towards the entrance
}

export type StepResult =
  | { kind: "moved"; from: number; to: number }
  | { kind: "choose"; at: number; options: number[] }
  | { kind: "done" };

export interface MoveResult {
  playerIndex: number;
  landed: number; // tile reached by the dice
  final: number; // tile after special effect
  tile: Tile; // the tile landed on
  extraTurn: boolean;
  skipped: boolean; // player will skip their next turn
  won: boolean;
}

export class GameState {
  current = 0;
  winner: number | null = null;
  private remaining = 0;
  private lastFrom = -1; // tile the last step started from

  constructor(
    public readonly tiles: Tile[],
    public readonly players: Player[],
  ) {}

  successors(i: number): number[] {
    const t = this.tiles[i];
    if (t.next) return t.next;
    return i < this.tiles.length - 1 ? [i + 1] : [];
  }

  get currentPlayer(): Player {
    return this.players[this.current];
  }

  /** Start moving the current player `roll` tiles. Then call step() until it returns "done". */
  beginMove(roll: number) {
    this.remaining = roll;
    this.lastFrom = -1;
  }

  /** Advance one tile, or report that the player must choose at a fork. */
  step(): StepResult {
    if (this.remaining <= 0) return { kind: "done" };
    const p = this.currentPlayer;
    const here = this.tiles[p.position];
    if (here.spur) {
      // Walk out to the end of the spur, bounce, and walk back over the same tiles.
      const outs = here.next ?? [];
      if (!p.returning && outs.length > 0) return this.moveTo(outs[0]);
      p.returning = true;
      return this.moveTo(here.inn!);
    }
    const opts = this.successors(p.position);
    if (opts.length === 0) {
      this.remaining = 0;
      return { kind: "done" };
    }
    if (opts.length > 1) return { kind: "choose", at: p.position, options: opts };
    return this.moveTo(opts[0]);
  }

  /** Resolve a fork chosen by the player. */
  choose(tile: number): StepResult {
    const opts = this.successors(this.currentPlayer.position);
    if (!opts.includes(tile)) throw new Error(`Tile ${tile} is not a valid choice`);
    return this.moveTo(tile);
  }

  private moveTo(tile: number): StepResult {
    const p = this.currentPlayer;
    const from = p.position;
    this.lastFrom = from;
    if (!this.tiles[from].spur) p.history.push(from);
    p.position = tile;
    if (!this.tiles[tile].spur) p.returning = false; // left the spur
    this.remaining--;
    return { kind: "moved", from, to: tile };
  }

  /** Apply the effect of the tile the player stopped on. Does not advance the turn. */
  resolve(): MoveResult {
    const p = this.currentPlayer;
    const landed = p.position;
    const tile = this.tiles[landed];
    let extraTurn = false;
    let skipped = false;

    switch (tile.type) {
      case "back": {
        // Walk back along the route actually taken.
        let n = tile.value ?? 0;
        while (n-- > 0 && p.history.length > 0) p.position = p.history.pop()!;
        break;
      }
      case "jump":
      case "detour": // mandatory detour: landing here forces the player onto the side route (value = its first tile)
        if (tile.type === "detour" && tile.onlyFromSpur && !this.tiles[this.lastFrom]?.spur) break; // arrived from the main route: normal tile
        p.position = Math.min(Math.max(0, tile.value ?? landed), this.tiles.length - 1);
        p.history.push(landed);
        p.returning = false;
        break;
      case "skip":
        skipped = true;
        p.skipNext = true;
        break;
      case "again":
        extraTurn = true;
        break;
    }
    if (tile.wait) {
      skipped = true;
      p.skipNext = true;
    }

    const won = this.tiles[p.position].type === "finish";
    if (won) this.winner = this.current;
    return { playerIndex: this.current, landed, final: p.position, tile, extraTurn, skipped, won };
  }

  /** Convenience (tests / AI): full move, picking forks with `chooser` (default: first option). */
  applyRoll(roll: number, chooser: (options: number[]) => number = (o) => o[0]): MoveResult {
    this.beginMove(roll);
    for (;;) {
      const s = this.step();
      if (s.kind === "done") break;
      if (s.kind === "choose") this.choose(chooser(s.options));
    }
    return this.resolve();
  }

  /**
   * Move to the next player. Players flagged skipNext lose their turn (flag is cleared).
   * Returns indices of players whose turn was skipped.
   */
  nextTurn(): number[] {
    const skippedPlayers: number[] = [];
    for (let i = 0; i < this.players.length; i++) {
      this.current = (this.current + 1) % this.players.length;
      const p = this.players[this.current];
      if (p.skipNext) {
        p.skipNext = false;
        skippedPlayers.push(this.current);
        continue;
      }
      break;
    }
    return skippedPlayers;
  }
}

export function rollDie(rng: () => number = Math.random): number {
  return 1 + Math.floor(rng() * 6);
}
