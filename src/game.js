// Pod movement, digging, fuel, and the surface pad.
import {
  DIG_BURN,
  ROCK_DIG_FUEL_MULT,
  DIG_TIME,
  DRILL_MULT,
  HULL_MAX,
  HULL_TOW,
  IMPACT_SAFE,
  MAGMA_FLOW,
  MAGMA_HIT,
  MAGMA_TOUCH,
  ROCK_TIME,
  DOWN_BOOST,
  GRAVITY,
  MAX_FALL,
  MAX_FUEL,
  MAX_RISE,
  MAX_RUN,
  MOVE_ACCEL,
  MOVE_BURN,
  AIR_DRAG,
  GROUND_DRAG,
  SURFACE_ROW,
  THRUST,
  THRUST_BURN,
  TILE,
  BASE_ENERGY_MAX,
  PAD_TRANSFER_RATE,
  SOLAR_RATE,
  UPGRADES,
  MESSAGE_TIME,
  HOLD_FULL_TOAST_GAP,
  SILICATE_PER_ROCK,
} from "./config.js";
import { elementBySymbol } from "./data/elements.js";
import {
  activateMarket,
  applyRanks,
  applySave,
  captureSave,
  clearSave,
  loadSave,
  marketClick,
  moveCursor,
  saveGame,
} from "./market.js";
import { depositHaul, holdHasRoom, undeposited } from "./hold.js";
import { emptySmelter, tickSmelter } from "./smelter.js";
import {
  activateRecipe,
  adjustBench,
  benchClick,
  makeCompound,
  moveBench,
  moveRecipe,
  moveRecipeAction,
  setBenchTab,
  typeBench,
} from "./bench.js";
import { moveTableFocus, openFocusedCard, tableClick } from "./table.js";
import { ANIONS, CATIONS, mapClick } from "./cmap.js";
import {
  generateWorld,
  getTile,
  isDiggable,
  isSolid,
  flowMagma,
  spawnPlayer,
} from "./world.js";

let runSeq = 0;

export function newRun() {
  runSeq += 1;
  return {
    runId: runSeq,
    world: generateWorld(),
    player: spawnPlayer(),
    fuel: MAX_FUEL,
    maxFuel: MAX_FUEL,
    baseEnergy: BASE_ENERGY_MAX,
    baseEnergyMax: BASE_ENERGY_MAX,
    cargo: {},
    holdCapacity: 25,
    baseHold: {},
    smelter: emptySmelter(),
    delivered: {},
    silicate: 0,
    status: "playing",
    depth: 0,
    time: 0,
    facing: 1,
    drill: "down",
    thrusting: false,
    onGround: true,
    wasDocked: true,
    // Symbols the player has identified. A later save can persist this object.
    discovered: {},
    credits: 0,
    upgrades: { fuelCell: 0, baseStorage: 0, solar: 0, drill: 0, shield: 0, hold: 0 },
    hull: HULL_MAX,
    shield: 0,
    shieldMax: 0,
    hints: {},
    flash: 0,
    shieldFlash: 0,
    floaters: [],
    magmaAcc: 0,
    solarRate: SOLAR_RATE,
    docked: true,
    marketOpen: false,
    marketCursor: 0,
    marketConfirm: false,
    marketNote: "",
    compounds: {},
    benchOpen: false,
    benchTab: 0,
    recipeCursor: 0,
    recipeAction: 0,
    benchRow: 0,
    benchA: 0,
    benchB: 0,
    benchAN: 1,
    benchBN: 1,
    benchName: "",
    benchNote: "",
    knownCompounds: {},
    burstT: 0,
    tableOpen: false,
    tableFocus: 0,
    tableCard: null,
    tableNote: "",
    tableCells: null,
    mapOpen: false,
    mapRow: 0,
    mapCol: 0,
    mapCells: null,
    dig: null,
    holdFullAt: -999,
    message: "Step right onto the gray rock. Hold Down or S to dig.",
    messageT: MESSAGE_TIME,
    particles: [],
    moteAcc: 0,
  };
}

function beginRun() {
  const state = newRun();
  applyRanks(state);
  state.fuel = state.maxFuel;
  state.baseEnergy = state.baseEnergyMax;
  return state;
}

function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function allowsExtraMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return true;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function overlappingSolids(state, box) {
  const x0 = Math.floor((box.x - box.hw) / TILE);
  const x1 = Math.floor((box.x + box.hw - 0.01) / TILE);
  const y0 = Math.floor((box.y - box.hh) / TILE);
  const y1 = Math.floor((box.y + box.hh - 0.01) / TILE);
  const hits = [];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const tile = getTile(state.world, tx, ty);
      if (isSolid(tile)) hits.push({ tx, ty, tile });
    }
  }
  return hits;
}

// Push the pod out of any solid along the shallowest overlap,
// so a corner or a clipped wall slides aside instead of jamming.
function separate(state) {
  const p = state.player;
  let landed = false;
  let hitCeiling = false;
  for (let pass = 0; pass < 4; pass++) {
    const hits = overlappingSolids(state, p);
    if (!hits.length) break;
    for (let i = 0; i < hits.length; i++) {
      const left = hits[i].tx * TILE;
      const top = hits[i].ty * TILE;
      const penLeft = p.x + p.hw - left;
      const penRight = left + TILE - (p.x - p.hw);
      const penTop = p.y + p.hh - top;
      const penBottom = top + TILE - (p.y - p.hh);
      if (penLeft <= 0 || penRight <= 0 || penTop <= 0 || penBottom <= 0) continue;
      const px = Math.min(penLeft, penRight);
      const py = Math.min(penTop, penBottom);
      if (px < py) {
        p.x += penLeft < penRight ? -penLeft : penRight;
      } else if (penTop < penBottom) {
        p.y -= penTop;
        landed = true;
      } else {
        p.y += penBottom;
        hitCeiling = true;
      }
    }
  }
  if (landed && p.vy > 0) {
    p.vy = 0;
    state.onGround = true;
  }
  if (hitCeiling && p.vy < 0) p.vy = 0;
}

function moveX(state, dx) {
  const p = state.player;
  if (dx === 0) return;
  const before = p.x;
  p.x += dx;
  separate(state);
  if (dx > 0 && p.x < before + dx - 0.01) p.vx = Math.min(0, p.vx);
  if (dx < 0 && p.x > before + dx + 0.01) p.vx = Math.max(0, p.vx);
}

function moveY(state, dy) {
  if (dy === 0) return;
  state.player.y += dy;
  separate(state);
}

function feetOnSolid(state) {
  const p = state.player;
  const y = p.y + p.hh + 1;
  const xs = [p.x - p.hw + 4, p.x + p.hw - 4];
  for (let i = 0; i < xs.length; i++) {
    const tile = getTile(state.world, Math.floor(xs[i] / TILE), Math.floor(y / TILE));
    if (isSolid(tile)) return true;
  }
  return false;
}

function tileUnderCenter(state) {
  const p = state.player;
  const x = Math.floor(p.x / TILE);
  const y = Math.floor((p.y + p.hh + 1) / TILE);
  return getTile(state.world, x, y);
}

function isDocked(state) {
  if (!state.onGround) return false;
  const under = tileUnderCenter(state);
  return !!under && under.t === "pad";
}

// The one grid cell the pod overlaps the most. Movement stays free;
// digging uses this cell so one bite cannot choose two targets.
function dominantCell(p) {
  const left = p.x - p.hw;
  const top = p.y - p.hh;
  const x0 = Math.floor(left / TILE);
  const x1 = Math.floor((p.x + p.hw) / TILE);
  const y0 = Math.floor(top / TILE);
  const y1 = Math.floor((p.y + p.hh) / TILE);
  let best = { tx: Math.floor(p.x / TILE), ty: Math.floor(p.y / TILE) };
  let bestArea = -1;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const w = Math.min(p.x + p.hw, (tx + 1) * TILE) - Math.max(left, tx * TILE);
      const h = Math.min(p.y + p.hh, (ty + 1) * TILE) - Math.max(top, ty * TILE);
      const area = (w > 0 ? w : 0) * (h > 0 ? h : 0);
      if (area > bestArea) {
        bestArea = area;
        best = { tx: tx, ty: ty };
      }
    }
  }
  return best;
}

function cellInDirection(cell, dir) {
  if (dir === "left") return { tx: cell.tx - 1, ty: cell.ty };
  if (dir === "right") return { tx: cell.tx + 1, ty: cell.ty };
  if (dir === "down") return { tx: cell.tx, ty: cell.ty + 1 };
  return null;
}

// Down wins over a sideways key so one press still has one target.
function heldDigDir(keys) {
  if (keys.up) return null;
  if (keys.down) return "down";
  if (keys.left && !keys.right) return "left";
  if (keys.right && !keys.left) return "right";
  return null;
}

function againstCell(p, dir, tx, ty) {
  // A pod centered in a cell is about 9px from the next solid face.
  const reach = 12;
  const left = tx * TILE;
  const top = ty * TILE;
  if (dir === "down") return top - (p.y + p.hh) <= reach && top + TILE > p.y;
  if (dir === "left") return p.x - p.hw - (left + TILE) <= reach && left < p.x;
  if (dir === "right") return left - (p.x + p.hw) <= reach && left + TILE > p.x;
  return false;
}

function digGoal(dir, tx, ty, p) {
  const cx = (tx + 0.5) * TILE;
  const cy = (ty + 0.5) * TILE;
  if (dir === "down") return { x: cx, y: ty * TILE - p.hh };
  if (dir === "left") return { x: (tx + 1) * TILE + p.hw, y: cy };
  return { x: tx * TILE - p.hw, y: cy };
}

function blockedHint(state, keys) {
  const dir = heldDigDir(keys);
  if (!dir || !feetOnSolid(state)) return;
  const at = cellInDirection(dominantCell(state.player), dir);
  if (!at || !againstCell(state.player, dir, at.tx, at.ty)) return;
  const tile = getTile(state.world, at.tx, at.ty);
  if (!tile || isDiggable(tile)) return;
  if (tile.t === "bedrock") {
    state.message = "Bedrock cannot be dug.";
    state.messageT = Math.max(state.messageT, MESSAGE_TIME);
    return;
  }
  if (tile.t === "pad" || tile.t === "base") {
    state.message = "The base cannot be dug. Dig the gray rock.";
    state.messageT = Math.max(state.messageT, MESSAGE_TIME);
    return;
  }
  if (tile.t === "basalt") hintOnce(state, "basalt", "Basalt: buy a Drill Bit upgrade to dig it");
  else if (tile.t === "nickel") {
    hintOnce(state, "nickel", "Iron-nickel: too tough to drill. A melting tool is coming later.");
  } else if (tile.t === "magma") hintOnce(state, "magma", "Magma: hot! It damages your shield, then your hull.");
}

function hintOnce(state, key, text) {
  if (!state.hints) state.hints = {};
  if (state.hints[key]) return;
  state.hints[key] = true;
  note(state, text);
  state.burstT = 0.75;
}

function hurt(state, raw) {
  const amount = Math.max(1, Math.round(raw));
  let left = amount;
  const shield = Math.max(0, state.shield || 0);
  if (shield > 0) {
    const absorbed = Math.min(shield, left);
    state.shield = shield - absorbed;
    left -= absorbed;
    state.shieldFlash = 0.28;
    state.floaters.push({
      n: absorbed,
      kind: "shield",
      x: state.player.x,
      y: state.player.y - 28,
      ttl: 0.7,
    });
  }
  if (left > 0) {
    state.hull -= left;
    state.flash = 0.28;
    state.floaters.push({
      n: left,
      kind: "hull",
      x: state.player.x,
      y: state.player.y - 16,
      ttl: 0.7,
    });
  }
  if (state.hull <= 0) breach(state);
}

function breach(state) {
  state.hull = HULL_TOW;
  state.shield = 0;
  state.cargo = {};
  state.silicate = 0;
  state.player.x = spawnPlayer().x;
  state.player.y = spawnPlayer().y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.dig = null;
  state.status = "playing";
  note(state, "Hull breached: towed to base");
}

function canMine(state, tile) {
  if (!tile) return false;
  if (tile.t === "dirt" || tile.t === "ore") return true;
  if (tile.t === "basalt") return (state.upgrades.drill || 0) >= 1;
  return false;
}

function digSeconds(state, tile) {
  let seconds = DIG_TIME.ore;
  if (tile.t === "dirt") seconds = ROCK_TIME[tile.tier || 0] || ROCK_TIME[0];
  else if (tile.t === "basalt") seconds = 1.1;
  return seconds * (DRILL_MULT[state.upgrades.drill || 0] || 1);
}

function magmaPress(state, dir) {
  const at = cellInDirection(dominantCell(state.player), dir);
  if (!at) return false;
  const tile = getTile(state.world, at.tx, at.ty);
  if (!tile || tile.t !== "magma") return false;
  if (!againstCell(state.player, dir, at.tx, at.ty)) return false;
  if (state.time - (state.magmaHitAt || -9) < 0.45) return true;
  state.magmaHitAt = state.time;
  hintOnce(state, "magma", "Magma: hot! It damages your shield, then your hull.");
  hurt(state, MAGMA_HIT);
  return true;
}

function touchesMagma(state) {
  const p = state.player;
  const x0 = Math.floor((p.x - p.hw) / TILE);
  const x1 = Math.floor((p.x + p.hw) / TILE);
  const y0 = Math.floor((p.y - p.hh) / TILE);
  const y1 = Math.floor((p.y + p.hh + 2) / TILE);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const tile = getTile(state.world, x, y);
      if (tile && tile.t === "magma") return true;
    }
  }
  return false;
}

function tickMagmaTouch(state, dt) {
  if (!touchesMagma(state)) return;
  hintOnce(state, "magma", "Magma: hot! It damages your shield, then your hull.");
  state.heat = (state.heat || 0) + MAGMA_TOUCH * dt;
  if (state.heat < 1) return;
  const n = Math.floor(state.heat);
  state.heat -= n;
  hurt(state, n);
}

function tickMagmaFlow(state, dt) {
  state.magmaAcc += dt;
  if (state.magmaAcc < MAGMA_FLOW) return;
  state.magmaAcc = 0;
  const px = Math.floor(state.player.x / TILE);
  const py = Math.floor(state.player.y / TILE);
  flowMagma(state.world.tiles, 8);
  const now = getTile(state.world, px, py);
  if (now && now.t === "magma") {
    hurt(state, MAGMA_HIT);
    state.player.y -= TILE;
    state.player.vy = -120;
  }
}

function spray(state, tx, ty, kind, el, count, speed, tier) {
  if (!allowsExtraMotion()) return;
  const cx = (tx + 0.5) * TILE;
  const cy = (ty + 0.5) * TILE;
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= 48) return;
    const angle = Math.random() * Math.PI * 2;
    const vel = speed * (0.35 + Math.random());
    state.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * vel,
      vy: Math.sin(angle) * vel - 30,
      ttl: 0.4,
      max: 0.4,
      kind,
      el,
      tier: tier || 0,
    });
  }
}

function canBrace(state) {
  if (feetOnSolid(state)) return true;
  // Centered in a cell that just opened, not flying.
  return Math.abs(state.player.vy) < 40 && Math.abs(state.player.vx) < 40;
}

// Left and Right dig on the ground only, unless the air-drill upgrade is on.
// Up plus a sideways key never digs.
function sideDigAllowed(state, keys, dir) {
  if (dir !== "left" && dir !== "right") return true;
  if (keys.up) return false;
  if (UPGRADES.airDrill) return true;
  return feetOnSolid(state);
}

function startDig(state, keys, dir) {
  if (!sideDigAllowed(state, keys, dir)) return false;
  const at = cellInDirection(dominantCell(state.player), dir);
  if (!at) return false;
  const tile = getTile(state.world, at.tx, at.ty);
  if (!tile || !canMine(state, tile)) return false;
  if (!againstCell(state.player, dir, at.tx, at.ty)) return false;
  if (!canBrace(state)) return false;
  state.dig = {
    tx: at.tx,
    ty: at.ty,
    dir: dir,
    p: 0,
    x0: state.player.x,
    y0: state.player.y,
  };
  return true;
}

function slideToGoal(state) {
  const dig = state.dig;
  const p = state.player;
  const goal = digGoal(dig.dir, dig.tx, dig.ty, p);
  const t = dig.p;
  p.x = dig.x0 + (goal.x - dig.x0) * t;
  p.y = dig.y0 + (goal.y - dig.y0) * t;
  p.vx = 0;
  p.vy = 0;
}

function finishDig(state, tile) {
  const dig = state.dig;
  if (tile.t === "ore") {
    const info = elementBySymbol(tile.el);
    const first = !state.discovered[tile.el];
    state.discovered[tile.el] = true;
    state.cargo[tile.el] = (state.cargo[tile.el] || 0) + 1;
    if (first && info) {
      state.message = "Element identified: " + info.name + " (" + info.symbol + ")";
      state.messageT = MESSAGE_TIME;
      state.burstT = 0.75;
    } else if (info && state.message.indexOf("Element identified") !== 0) {
      state.message = "Collected " + info.name + " (" + info.symbol + ")";
      state.messageT = MESSAGE_TIME;
    }
  } else if (tile.t === "dirt") {
    state.silicate = round2(state.silicate + SILICATE_PER_ROCK);
  } else if (tile.t === "basalt") {
    state.silicate = round2(state.silicate + SILICATE_PER_ROCK);
  }
  spray(state, dig.tx, dig.ty, tile.t, tile.el, 8, 140, tile.tier);
  tile.t = "empty";
  tile.el = null;
  // One cell, and the pod is centered in it. Nothing else is cleared.
  state.player.x = (dig.tx + 0.5) * TILE;
  state.player.y = (dig.ty + 0.5) * TILE;
  state.player.vx = 0;
  state.player.vy = 0;
  state.dig = null;
}

// True while a single locked cell is being dug. Movement is skipped then.
function warnHoldFull(state) {
  if (state.time - state.holdFullAt < HOLD_FULL_TOAST_GAP) return;
  state.holdFullAt = state.time;
  note(state, "Hold full - return to base");
}

// Ore only. Gray rock and hard rock stay diggable; they are not cargo.
function oreWouldOverflow(state, dir) {
  if (state.dig && state.dig.dir === dir) return false;
  const at = cellInDirection(dominantCell(state.player), dir);
  if (!at) return false;
  const tile = getTile(state.world, at.tx, at.ty);
  if (!tile || tile.t !== "ore") return false;
  const el = elementBySymbol(tile.el);
  if (!el) return false;
  return !holdHasRoom(state);
}

function updateDig(state, keys, dt) {
  const dir = heldDigDir(keys);
  // Refuse an ore that would not fit. No bite, no dig fuel, no damage.
  if (dir && magmaPress(state, dir)) {
    state.dig = null;
    return false;
  }
  if (dir && oreWouldOverflow(state, dir)) {
    state.dig = null;
    warnHoldFull(state);
    return false;
  }
  // Up, or no dig key, cancels. An in-progress bite may slide the feet
  // off the floor; that slide should not cancel a dig that started grounded.
  if (!dir) {
    state.dig = null;
    if (!keys.up) blockedHint(state, keys);
    return false;
  }

  if (!state.dig || state.dig.dir !== dir) {
    if (!sideDigAllowed(state, keys, dir) || !startDig(state, keys, dir)) {
      state.dig = null;
      blockedHint(state, keys);
      return false;
    }
  }

  const dig = state.dig;
  const tile = getTile(state.world, dig.tx, dig.ty);
  if (!tile || !canMine(state, tile)) {
    state.dig = null;
    return false;
  }
  dig.p += dt / digSeconds(state, tile);
  state.moteAcc += dt;
  if (state.moteAcc >= 0.06) {
    state.moteAcc = 0;
    spray(state, dig.tx, dig.ty, tile.t, tile.el, 1, 36);
  }
  state.drill = dir;
  const kind = tile.t;
  if (dig.p < 1) {
    slideToGoal(state);
    return kind;
  }
  finishDig(state, tile);
  return kind;
}

function note(state, text) {
  state.message = text;
  state.messageT = MESSAGE_TIME;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Panels always trickle in. The pad moves store energy into the pod while docked.
function tickEnergy(state, docked, dt) {
  const before = state.baseEnergy;
  const solar = typeof state.solarRate === "number" ? state.solarRate : SOLAR_RATE;
  state.baseEnergy = Math.min(state.baseEnergyMax, state.baseEnergy + solar * dt);
  if (!docked) {
    if (before > 0 && state.baseEnergy <= 0) note(state, "Solar panels are recharging the base.");
    return;
  }
  const room = state.maxFuel - state.fuel;
  const give = Math.min(PAD_TRANSFER_RATE * dt, state.baseEnergy, room > 0 ? room : 0);
  if (give > 0) {
    state.baseEnergy -= give;
    state.fuel += give;
  }
  const shieldMax = state.shieldMax || 0;
  const shieldRoom = shieldMax - (state.shield || 0);
  const shieldGive = Math.min(PAD_TRANSFER_RATE * dt, state.baseEnergy, shieldRoom > 0 ? shieldRoom : 0);
  if (shieldGive > 0) {
    state.baseEnergy -= shieldGive;
    state.shield = (state.shield || 0) + shieldGive;
  }
  const empty = state.baseEnergy <= 0.05;
  if ((before > 0.05 && empty) || (empty && state.fuel < state.maxFuel - 0.2 && !state.wasDocked)) {
    note(state, "Solar panels are recharging the base.");
  }
}

function updateParticles(state, dt) {
  const next = [];
  for (let i = 0; i < state.particles.length; i++) {
    const mote = state.particles[i];
    mote.ttl -= dt;
    if (mote.ttl <= 0) continue;
    mote.vy += 700 * dt;
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
    next.push(mote);
  }
  state.particles = next;
}

export function step(state, keys, dt, baseDt) {
  if (state.status !== "playing") return;
  const clock = typeof baseDt === "number" ? baseDt : dt;
  state.time += dt;
  const p = state.player;

  if (keys.left && !keys.right) {
    p.vx -= MOVE_ACCEL * dt;
    state.facing = -1;
    state.drill = "left";
  } else if (keys.right && !keys.left) {
    p.vx += MOVE_ACCEL * dt;
    state.facing = 1;
    state.drill = "right";
  } else {
    const drag = state.onGround ? GROUND_DRAG : AIR_DRAG;
    p.vx *= Math.exp(-drag * dt);
    if (Math.abs(p.vx) < 8) p.vx = 0;
  }
  p.vx = clamp(p.vx, -MAX_RUN, MAX_RUN);

  state.onGround = feetOnSolid(state);
  state.thrusting = !!keys.up;

  // A dig locks one cell and slides the pod into it. Open air stays free.
  const digging = updateDig(state, keys, dt);
  if (!digging) {
    if (state.onGround && !keys.up) {
      p.vy = 0;
    } else {
      let ay = GRAVITY;
      if (keys.down) ay += DOWN_BOOST;
      if (keys.up) ay -= THRUST;
      p.vy = clamp(p.vy + ay * dt, -MAX_RISE, MAX_FALL);
    }
    moveX(state, p.vx * dt);
    moveY(state, p.vy * dt);
    if (p.y < p.hh) {
      p.y = p.hh;
      if (p.vy < 0) p.vy = 0;
    }
  }

  const landed = feetOnSolid(state);
  if (!state.onGround && landed && p.vy > IMPACT_SAFE) {
    hurt(state, (p.vy - IMPACT_SAFE) / 25);
  }
  state.onGround = landed;
  if (state.onGround && p.vy > 0) p.vy = 0;
  tickMagmaTouch(state, dt);
  tickMagmaFlow(state, dt);
  if (state.flash > 0) state.flash -= dt;
  if (state.shieldFlash > 0) state.shieldFlash -= dt;
  const nextFloat = [];
  for (let i = 0; i < state.floaters.length; i++) {
    const mote = state.floaters[i];
    mote.ttl -= dt;
    mote.y -= 28 * dt;
    if (mote.ttl > 0) nextFloat.push(mote);
  }
  state.floaters = nextFloat;

  const docked = isDocked(state);
  if (!docked) {
    if ((keys.left || keys.right) && Math.abs(p.vx) > 20) state.fuel -= MOVE_BURN * dt;
    if (keys.up) state.fuel -= THRUST_BURN * dt;
    if (digging) {
      const mult = digging === "dirt" ? ROCK_DIG_FUEL_MULT : 1;
      state.fuel -= DIG_BURN * mult * dt;
    }
  }

  // Ore stays in the hold until Deposit. Crude silicate stays on the pod until then.
  // Pod fuel comes out of the base store at PAD_TRANSFER_RATE.
  tickEnergy(state, docked, clock);
  tickSmelter(state, clock);
  if (docked && !state.wasDocked) {
    saveGame(state);
    if (undeposited(state)) note(state, "Docked. Press D to deposit haul.");
    else note(state, "Docked. M or Enter: market. B: bench.");
  }
  state.docked = docked;
  state.wasDocked = docked;

  if (state.fuel <= 0 && !docked) {
    state.fuel = 0;
    state.status = "stranded";
    p.vx = 0;
    p.vy = 0;
    state.thrusting = false;
  } else if (state.fuel < 0) {
    state.fuel = 0;
  } else if (state.fuel > state.maxFuel) {
    state.fuel = state.maxFuel;
  }

  if (state.messageT > 0) state.messageT -= dt;
  updateParticles(state, dt);

  const feet = p.y + p.hh;
  state.depth = Math.max(0, Math.floor((feet - 0.1) / TILE) - SURFACE_ROW);
}

function setKey(keys, name, down) {
  if (name === "arrowleft" || name === "left" || name === "a") keys.left = down;
  else if (name === "arrowright" || name === "right" || name === "d") keys.right = down;
  else if (name === "arrowup" || name === "up" || name === "w") keys.up = down;
  else if (name === "arrowdown" || name === "down" || name === "s") keys.down = down;
}

function openMarket(state, keys) {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  state.player.vx = 0;
  state.player.vy = 0;
  state.thrusting = false;
  state.dig = null;
  state.marketOpen = true;
  state.marketCursor = 0;
  state.marketConfirm = false;
  state.marketNote = "Deposit ore, sell from Base Storage, or buy an upgrade.";
}

function closeMarket(state) {
  state.marketOpen = false;
  state.marketConfirm = false;
  saveGame(state);
}

function openBench(state, keys) {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  state.player.vx = 0;
  state.player.vy = 0;
  state.thrusting = false;
  state.dig = null;
  state.benchOpen = true;
  state.benchTab = 0;
  state.benchRow = 0;
  state.recipeAction = 0;
  state.benchNote = "";
}

function closeBench(state) {
  state.benchOpen = false;
  saveGame(state);
}

function openTable(state, keys) {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  state.player.vx = 0;
  state.player.vy = 0;
  state.thrusting = false;
  state.dig = null;
  state.mapOpen = false;
  state.tableOpen = true;
  state.tableCard = null;
  state.tableNote = "";
}

function openMap(state, keys) {
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  state.player.vx = 0;
  state.player.vy = 0;
  state.thrusting = false;
  state.dig = null;
  state.tableOpen = false;
  state.tableCard = null;
  state.mapOpen = true;
}

function onMapKey(state, keys, name) {
  if (name === "c" || name === "escape") {
    state.mapOpen = false;
    return;
  }
  if (name === "t") {
    state.mapOpen = false;
    openTable(state, keys);
    return;
  }
  if (name === "arrowup") state.mapRow = Math.max(0, state.mapRow - 1);
  else if (name === "arrowdown") state.mapRow = Math.min(CATIONS.length - 1, state.mapRow + 1);
  else if (name === "arrowleft") state.mapCol = Math.max(0, state.mapCol - 1);
  else if (name === "arrowright") state.mapCol = Math.min(ANIONS.length - 1, state.mapCol + 1);
}

function onTableKey(state, keys, name) {
  if (name === "c") {
    openMap(state, keys);
    return;
  }
  if (name === "t") {
    state.tableOpen = false;
    state.tableCard = null;
    return;
  }
  if (name === "escape") {
    if (state.tableCard) state.tableCard = null;
    else state.tableOpen = false;
    return;
  }
  if (name === "arrowup") moveTableFocus(state, 0, -1);
  else if (name === "arrowdown") moveTableFocus(state, 0, 1);
  else if (name === "arrowleft") moveTableFocus(state, -1, 0);
  else if (name === "arrowright") moveTableFocus(state, 1, 0);
  else if (name === "enter") openFocusedCard(state);
}

function onBenchKey(state, e) {
  const name = e.key.toLowerCase();
  if (name === "escape") {
    closeBench(state);
    return;
  }
  if (name === "tab" || name === "1" || name === "2") {
    if (name === "1") setBenchTab(state, 0);
    else if (name === "2") setBenchTab(state, 1);
    else setBenchTab(state, state.benchTab ? 0 : 1);
    return;
  }
  if (state.benchTab === 1) {
    if (name === "arrowup") moveRecipe(state, -1);
    else if (name === "arrowdown") moveRecipe(state, 1);
    else if (name === "arrowleft") moveRecipeAction(state, -1);
    else if (name === "arrowright") moveRecipeAction(state, 1);
    else if (name === "enter") {
      if (activateRecipe(state)) saveGame(state);
    }
    return;
  }
  if (name === "arrowup") {
    moveBench(state, -1);
    return;
  }
  if (name === "arrowdown") {
    moveBench(state, 1);
    return;
  }
  if (name === "arrowleft") {
    adjustBench(state, -1);
    return;
  }
  if (name === "arrowright") {
    adjustBench(state, 1);
    return;
  }
  if (name === "enter") {
    if (makeCompound(state)) saveGame(state);
    return;
  }
  typeBench(state, name);
}

function onMarketKey(state, name) {
  if (name === "escape") {
    if (state.marketConfirm) {
      state.marketConfirm = false;
      state.marketNote = "";
      return null;
    }
    closeMarket(state);
    return null;
  }
  if (name === "arrowup" || name === "w") {
    moveCursor(state, -1);
    return null;
  }
  if (name === "arrowdown" || name === "s") {
    moveCursor(state, 1);
    return null;
  }
  if (name === "enter") return activateMarket(state);
  return null;
}

function restartRun(state) {
  const kept = captureSave(state);
  const next = beginRun();
  applySave(next, kept, true);
  next.shield = 0;
  return next;
}

export function createGame() {
  const keys = { left: false, right: false, up: false, down: false };
  let state = beginRun();
  const saved = loadSave();
  if (saved) applySave(state, saved, true);

  function onDown(e) {
    const name = e.key.toLowerCase();
    if (
      name === "arrowup" ||
      name === "arrowdown" ||
      name === "arrowleft" ||
      name === "arrowright" ||
      name === " " ||
      name === "tab"
    ) {
      e.preventDefault();
    }
    if (state.mapOpen) {
      if (e.repeat) return;
      onMapKey(state, keys, name);
      return;
    }
    if (state.tableOpen) {
      if (e.repeat) return;
      onTableKey(state, keys, name);
      return;
    }
    if (state.benchOpen) {
      if ((state.benchTab === 1 || state.benchRow !== 4) && name === "t") {
        openTable(state, keys);
        return;
      }
      if ((state.benchTab === 1 || state.benchRow !== 4) && name === "c") {
        openMap(state, keys);
        return;
      }
      if (e.repeat && name !== "backspace") return;
      onBenchKey(state, e);
      return;
    }
    if (name === "t" && !e.repeat) {
      openTable(state, keys);
      return;
    }
    if (name === "c" && !e.repeat) {
      openMap(state, keys);
      return;
    }
    if (state.marketOpen) {
      if (e.repeat) return;
      if (name === "d") {
        depositHaul(state);
        saveGame(state);
        return;
      }
      const result = onMarketKey(state, name);
      if (result === "reset") {
        clearSave();
        state = beginRun();
        state.message = "New game. Credits and upgrades cleared.";
        state.messageT = MESSAGE_TIME;
      }
      return;
    }
    if (name === "r") {
      if (!e.repeat) state = restartRun(state);
      return;
    }
    if (
      !e.repeat &&
      state.status === "playing" &&
      state.docked &&
      (name === "m" || name === "enter" || name === "b" || name === "d")
    ) {
      if (name === "b") openBench(state, keys);
      else if (name === "d") {
        depositHaul(state);
        saveGame(state);
      } else openMarket(state, keys);
      return;
    }
    setKey(keys, name, true);
  }

  function onUp(e) {
    setKey(keys, e.key.toLowerCase(), false);
  }

  window.addEventListener("keydown", onDown, { passive: false });
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", function () {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
  });

  return {
    get state() {
      return state;
    },
    update(dt, wall) {
      const baseDt = typeof wall === "number" ? wall : dt;
      if (state.burstT > 0) state.burstT = Math.max(0, state.burstT - dt);
      if (state.marketOpen || state.benchOpen || state.tableOpen || state.mapOpen) {
        tickEnergy(state, state.docked, baseDt);
        tickSmelter(state, baseDt);
        if (state.messageT > 0) state.messageT -= dt;
        return;
      }
      step(state, keys, dt, baseDt);
    },
    click(x, y) {
      if (state.mapOpen) mapClick(state, x, y);
      else if (state.tableOpen) tableClick(state, x, y);
      else if (state.benchOpen) {
        if (benchClick(state, x, y)) saveGame(state);
      } else if (state.marketOpen) {
        const result = marketClick(state, x, y);
        if (result === "reset") {
          clearSave();
          state = beginRun();
          state.message = "New game. Credits and upgrades cleared.";
          state.messageT = MESSAGE_TIME;
        }
      }
    },
  };
}
