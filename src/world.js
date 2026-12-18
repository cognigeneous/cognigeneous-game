// Seeded asteroid cross-section. Same seed, same map.
import {
  BASE_X0,
  BASE_X1,
  BASE_Y0,
  BASE_Y1,
  MAP_H,
  MAP_SEED,
  MAP_W,
  PAD_X0,
  PAD_X1,
  SURFACE_ROW,
  TILE,
  PLAYER_H,
} from "./config.js";
import { ELEMENTS } from "./data/elements.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTile(t, el = null, tier = 0) {
  return { t, el, tier };
}

function rockTier(depth) {
  if (depth < 22) return 0;
  if (depth < 48) return 1;
  return 2;
}

export function maxDepth() {
  return MAP_H - SURFACE_ROW - 2;
}

function rollOre(depth, rng) {
  let roll = rng();
  for (let i = 0; i < ELEMENTS.length; i++) {
    const el = ELEMENTS[i];
    if (depth < el.depthMin || depth > el.depthMax) continue;
    roll -= el.chance;
    if (roll < 0) return el;
  }
  return null;
}

function terrainAt(x, y, rng) {
  if (x === 0 || x === MAP_W - 1 || y === MAP_H - 1) return makeTile("bedrock");

  const inBase =
    x >= BASE_X0 && x < BASE_X1 && y >= BASE_Y0 && y < BASE_Y1;
  if (inBase) return makeTile("base");

  if (y < SURFACE_ROW) return makeTile("empty");
  if (y === SURFACE_ROW && x >= PAD_X0 && x < PAD_X1) return makeTile("pad");

  const depth = y - SURFACE_ROW;
  if (depth <= 0) return makeTile("dirt", null, 0);

  const ore = rollOre(depth, rng);
  if (ore) return makeTile("ore", ore.symbol);
  if (depth >= 45 && rng() < Math.min(0.1, 0.02 + (depth - 45) * 0.0016)) {
    return makeTile("magma");
  }
  if (depth >= 15 && rng() < Math.min(0.42, 0.06 + (depth - 15) * 0.005)) {
    return makeTile("basalt");
  }
  return makeTile("dirt", null, rockTier(depth));
}

function touchesOre(tiles, x, y) {
  const near = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let i = 0; i < near.length; i++) {
    const cell = tiles[y + near[i][1]] && tiles[y + near[i][1]][x + near[i][0]];
    if (cell && cell.t === "ore") return true;
  }
  return false;
}

function placeNickel(tiles, rng) {
  for (let y = SURFACE_ROW + 30; y < MAP_H - 2; y++) {
    for (let x = 2; x < MAP_W - 3; x++) {
      if (rng() > 0.01) continue;
      if (tiles[y][x].t !== "dirt" || touchesOre(tiles, x, y)) continue;
      tiles[y][x] = makeTile("nickel");
      const next = tiles[y][x + 1];
      if (next && next.t === "dirt" && !touchesOre(tiles, x + 1, y)) {
        tiles[y][x + 1] = makeTile("nickel");
      }
    }
  }
}

function nearProtected(tiles, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cell = tiles[y + dy] && tiles[y + dy][x + dx];
      if (!cell) continue;
      if (cell.t === "pad" || cell.t === "base") return true;
    }
  }
  return false;
}

function carveCaves(tiles, rng) {
  for (let y = SURFACE_ROW + 6; y < MAP_H - 2; y++) {
    const depth = y - SURFACE_ROW;
    const chance = Math.min(0.035, 0.004 + depth * 0.0003);
    for (let x = 2; x < MAP_W - 2; x++) {
      if (rng() > chance) continue;
      const rad = depth < 28 ? 1 : depth < 60 ? 2 : 3;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue;
          const tx = x + dx;
          const ty = y + dy;
          if (ty < SURFACE_ROW + 6 || ty >= MAP_H - 1 || tx < 1 || tx >= MAP_W - 1) continue;
          const cell = tiles[ty][tx];
          if (!cell || cell.t === "ore" || cell.t === "bedrock") continue;
          if (nearProtected(tiles, tx, ty)) continue;
          tiles[ty][tx] = makeTile("empty");
        }
      }
    }
  }
}

function openOre(tiles) {
  const blockers = { basalt: true, nickel: true };
  for (let y = 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      if (tiles[y][x].t !== "ore") continue;
      const around = [
        tiles[y][x - 1],
        tiles[y][x + 1],
        tiles[y - 1][x],
        tiles[y + 1][x],
      ];
      let blocked = 0;
      for (let i = 0; i < around.length; i++) {
        if (around[i] && blockers[around[i].t]) blocked += 1;
      }
      if (blocked < 4) continue;
      const depth = y - SURFACE_ROW;
      tiles[y + 1][x] = makeTile("dirt", null, rockTier(Math.max(1, depth)));
    }
  }
}

function walkable(tile) {
  return !!tile && (tile.t === "empty" || tile.t === "dirt" || tile.t === "ore" || tile.t === "pad");
}

export function reachableMap(tiles) {
  const seen = [];
  for (let y = 0; y < MAP_H; y++) seen.push([]);
  const queue = [];
  for (let x = PAD_X0; x < PAD_X1; x++) {
    queue.push({ x: x, y: SURFACE_ROW });
    seen[SURFACE_ROW][x] = true;
  }
  let q = 0;
  while (q < queue.length) {
    const cur = queue[q];
    q += 1;
    const steps = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let i = 0; i < steps.length; i++) {
      const nx = cur.x + steps[i][0];
      const ny = cur.y + steps[i][1];
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || seen[ny][nx]) continue;
      if (!walkable(tiles[ny][nx])) continue;
      seen[ny][nx] = true;
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function reachesBottom(seen) {
  const y = MAP_H - 3;
  for (let x = 1; x < MAP_W - 1; x++) if (seen[y][x]) return true;
  return false;
}

function forceShaft(tiles, seen) {
  let bestY = SURFACE_ROW;
  let bestX = PAD_X1;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      if (seen[y][x] && y >= bestY) {
        bestY = y;
        bestX = x;
      }
    }
  }
  for (let y = bestY + 1; y < MAP_H - 1; y++) {
    const cell = tiles[y][bestX];
    if (!cell || cell.t === "bedrock") continue;
    if (cell.t !== "empty" && cell.t !== "dirt" && cell.t !== "ore") {
      tiles[y][bestX] = makeTile("dirt", null, rockTier(y - SURFACE_ROW));
    }
  }
}

function connectSymbol(tiles, seen, symbol) {
  let target = null;
  for (let y = 1; y < MAP_H - 1 && !target; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      if (tiles[y][x].t === "ore" && tiles[y][x].el === symbol) {
        target = { x: x, y: y };
        break;
      }
    }
  }
  if (!target || seen[target.y][target.x]) return;
  let sx = PAD_X1;
  let sy = SURFACE_ROW;
  for (let y = target.y; y >= SURFACE_ROW; y--) {
    if (seen[y][target.x]) {
      sx = target.x;
      sy = y;
      break;
    }
  }
  for (let y = sy; y <= target.y; y++) {
    const cell = tiles[y][target.x];
    if (cell && (cell.t === "basalt" || cell.t === "nickel" || cell.t === "magma")) {
      tiles[y][target.x] = makeTile("dirt", null, rockTier(Math.max(1, y - SURFACE_ROW)));
    }
  }
  for (let x = Math.min(sx, target.x); x <= Math.max(sx, target.x); x++) {
    const cell = tiles[sy][x];
    if (cell && (cell.t === "basalt" || cell.t === "nickel" || cell.t === "magma")) {
      tiles[sy][x] = makeTile("dirt", null, rockTier(Math.max(1, sy - SURFACE_ROW)));
    }
  }
}

function keepShallowSalt(tiles, rng) {
  const need = ["Na", "Cl"];
  for (let n = 0; n < need.length; n++) {
    let found = false;
    for (let y = SURFACE_ROW + 6; y <= SURFACE_ROW + 30 && !found; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        if (tiles[y][x].t === "ore" && tiles[y][x].el === need[n]) found = true;
      }
    }
    if (found) continue;
    const y = SURFACE_ROW + 10 + n * 6;
    const x = 3 + Math.floor(rng() * (MAP_W - 8));
    tiles[y][x] = makeTile("ore", need[n]);
  }
}

export function flowMagma(tiles, limitMoves) {
  const jobs = [];
  const cap = limitMoves || 8;
  for (let y = SURFACE_ROW + 20; y < MAP_H - 2; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      if (tiles[y][x].t !== "magma") continue;
      const below = tiles[y + 1][x];
      if (!below || below.t !== "empty") continue;
      const depth = y + 1 - SURFACE_ROW;
      if (depth < 20) continue;
      if (below.t === "pad" || below.t === "base") continue;
      jobs.push({ x: x, y: y });
    }
  }
  let moved = 0;
  for (let i = 0; i < jobs.length && moved < cap; i++) {
    const job = jobs[i];
    const below = tiles[job.y + 1][job.x];
    if (!below || below.t !== "empty") continue;
    tiles[job.y][job.x] = makeTile("empty");
    tiles[job.y + 1][job.x] = makeTile("magma");
    moved += 1;
  }
  return moved;
}

function elementInBand(symbol, depth) {
  for (let i = 0; i < ELEMENTS.length; i++) {
    const el = ELEMENTS[i];
    if (el.symbol !== symbol) continue;
    return depth >= el.depthMin && depth <= el.depthMax;
  }
  return false;
}

function spreadDeposits(tiles, rng) {
  for (let y = SURFACE_ROW + 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 2; x++) {
      const cell = tiles[y][x];
      if (cell.t !== "ore") continue;
      if (rng() > 0.4) continue;
      const depth = y + 1 - SURFACE_ROW;
      const neighbor = tiles[y + 1][x];
      if (!neighbor || neighbor.t !== "dirt") continue;
      if (!elementInBand(cell.el, depth)) continue;
      neighbor.t = "ore";
      neighbor.el = cell.el;
    }
  }
}

function placeVeins(tiles) {
  const limit = maxDepth();
  for (let i = 0; i < ELEMENTS.length; i++) {
    const el = ELEMENTS[i];
    const span = Math.max(1, el.depthMax - el.depthMin);
    let depth = el.depthMin + Math.floor(span / 2);
    if (depth < 1) depth = 1;
    if (depth > limit) depth = limit;
    const y = SURFACE_ROW + depth;
    const x0 = 2 + ((i * 4) % (MAP_W - 6));
    for (let k = 0; k < 3; k++) {
      const cell = tiles[y][x0 + k];
      if (!cell) continue;
      if (cell.t === "dirt" || cell.t === "ore") {
        cell.t = "ore";
        cell.el = el.symbol;
      }
    }
  }
}

export function generateWorld(seed = MAP_SEED) {
  const rng = mulberry32(seed);
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) row.push(terrainAt(x, y, rng));
    tiles.push(row);
  }
  spreadDeposits(tiles, rng);
  placeVeins(tiles);
  placeNickel(tiles, rng);
  carveCaves(tiles, rng);
  openOre(tiles);
  keepShallowSalt(tiles, rng);
  let seen = reachableMap(tiles);
  if (!reachesBottom(seen)) {
    forceShaft(tiles, seen);
    seen = reachableMap(tiles);
  }
  const must = ["Na", "Cl", "Al", "Ca", "Mg", "O"];
  for (let i = 0; i < must.length; i++) connectSymbol(tiles, seen, must[i]);
  return { tiles, seed, w: MAP_W, h: MAP_H };
}

export function getTile(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return null;
  return world.tiles[y][x];
}

export function isSolid(tile) {
  return !!tile && tile.t !== "empty";
}

export function isDiggable(tile) {
  return !!tile && (tile.t === "dirt" || tile.t === "hard" || tile.t === "ore");
}

/** Pod starts on the right end of the pad, one step from diggable rock. */
export function spawnPlayer() {
  const tx = PAD_X1 - 1;
  return {
    x: (tx + 0.5) * TILE,
    y: SURFACE_ROW * TILE - PLAYER_H / 2,
    vx: 0,
    vy: 0,
    hw: 11,
    hh: PLAYER_H / 2,
  };
}
