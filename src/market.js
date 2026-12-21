// Base market: sell from Base Storage, buy upgrades, and keep a small save.
import {
  BASE_STORAGE_RANKS,
  DRILL_RANKS,
  FUEL_CELL_RANKS,
  HOLD_RANKS,
  HULL_MAX,
  SHIELD_RANKS,
  MARKET_PRICES,
  MESSAGE_TIME,
  SAVE_KEY,
  SAVE_VERSION,
  SOLAR_RANKS,
} from "./config.js";
import { compoundByFormula } from "./data/compounds.js";
import { displayName, prettyFormula, unitPrice } from "./bench.js";
import { ELEMENTS, elementBySymbol, listHeld } from "./data/elements.js";
import { depositHaul, takeFromBase, undeposited } from "./hold.js";
import { collectSmelter, emptySmelter, smelterReady } from "./smelter.js";

function say(state, text) {
  state.message = text;
  state.messageT = MESSAGE_TIME;
  state.marketNote = text;
}

function rankCount(ranks) {
  return ranks.length - 1;
}

function readRank(value, ranks) {
  const n = Math.floor(Number(value));
  if (!isFinite(n) || n < 0) return 0;
  if (n > ranks.length - 1) return ranks.length - 1;
  return n;
}

function readCount(value) {
  const n = Math.floor(Number(value));
  if (!isFinite(n) || n < 0) return 0;
  return n;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function applyRanks(state) {
  const fuel = FUEL_CELL_RANKS[state.upgrades.fuelCell];
  const storage = BASE_STORAGE_RANKS[state.upgrades.baseStorage];
  const solar = SOLAR_RANKS[state.upgrades.solar];
  const hold = HOLD_RANKS[state.upgrades.hold || 0] || HOLD_RANKS[0];
  state.maxFuel = fuel.fuel;
  if (state.fuel > state.maxFuel) state.fuel = state.maxFuel;
  state.baseEnergyMax = storage.energy;
  if (state.baseEnergy > state.baseEnergyMax) state.baseEnergy = state.baseEnergyMax;
  state.solarRate = solar.rate;
  state.holdCapacity = hold.kmol;
  const shield = SHIELD_RANKS[state.upgrades.shield || 0] || SHIELD_RANKS[0];
  state.shieldMax = shield.shield;
  if (typeof state.shield !== "number" || !isFinite(state.shield) || state.shield < 0) state.shield = 0;
  if (state.shield > state.shieldMax) state.shield = state.shieldMax;
}

function readBag(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (let i = 0; i < ELEMENTS.length; i++) {
    const symbol = ELEMENTS[i].symbol;
    const n = readCount(raw[symbol]);
    if (n > 0) out[symbol] = n;
  }
  return out;
}

function readSmelter(raw) {
  const s = emptySmelter();
  if (!raw || typeof raw !== "object") return s;
  let crude = Number(raw.crude);
  if (!isFinite(crude) || crude < 0) crude = 0;
  s.crude = round2(crude);
  s.si = readCount(raw.si);
  s.o = readCount(raw.o);
  let t = Number(raw.t);
  if (!isFinite(t) || t < 0) t = 0;
  s.t = t;
  return s;
}

export function captureSave(state) {
  return {
    version: SAVE_VERSION,
    credits: state.credits,
    discovered: Object.assign({}, state.discovered),
    upgrades: {
      fuelCell: state.upgrades.fuelCell,
      baseStorage: state.upgrades.baseStorage,
      solar: state.upgrades.solar,
      drill: state.upgrades.drill || 0,
      shield: state.upgrades.shield || 0,
      hold: state.upgrades.hold || 0,
    },
    baseEnergy: state.baseEnergy,
    hull: state.hull,
    shield: state.shield || 0,
    hints: state.hints || {},
    compounds: state.compounds || {},
    knownCompounds: Object.assign({}, state.knownCompounds),
    baseHold: Object.assign({}, state.baseHold || {}),
    smelter: Object.assign({}, state.smelter || emptySmelter()),
  };
}

export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(captureSave(state)));
  } catch (err) {
    // A blocked store should not stop the run.
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (err) {
    // Same as a missing save.
  }
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || (data.version !== 1 && data.version !== 2 && data.version !== 3 && data.version !== SAVE_VERSION)) {
      return null;
    }
    return data;
  } catch (err) {
    return null;
  }
}

function readDiscovered(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (let i = 0; i < ELEMENTS.length; i++) {
    const symbol = ELEMENTS[i].symbol;
    if (raw[symbol]) out[symbol] = true;
  }
  return out;
}

// Puts a save onto a fresh run. fillFuel tops the pod up, used at the pad.
export function applySave(state, data, fillFuel) {
  state.credits = readCount(data.credits);
  state.discovered = readDiscovered(data.discovered);
  const upgrades = data.upgrades || {};
  state.upgrades = {
    fuelCell: readRank(upgrades.fuelCell, FUEL_CELL_RANKS),
    baseStorage: readRank(upgrades.baseStorage, BASE_STORAGE_RANKS),
    solar: readRank(upgrades.solar, SOLAR_RANKS),
    drill: readRank(upgrades.drill, DRILL_RANKS),
    shield: readRank(upgrades.shield, SHIELD_RANKS),
    hold: readRank(upgrades.hold, HOLD_RANKS),
  };
  const hull = Number(data.hull);
  state.hull = data.hull == null || !isFinite(hull) ? HULL_MAX : Math.max(0, Math.min(HULL_MAX, hull));
  const hints = data.hints || {};
  state.hints = { basalt: !!hints.basalt, nickel: !!hints.nickel, magma: !!hints.magma };
  applyRanks(state);
  const savedShield = Number(data.shield);
  if (data.shield == null || !isFinite(savedShield)) state.shield = state.shieldMax;
  else state.shield = Math.max(0, Math.min(state.shieldMax, savedShield));
  const energy = Number(data.baseEnergy);
  if (!isFinite(energy) || energy < 0) state.baseEnergy = state.baseEnergyMax;
  else state.baseEnergy = Math.min(state.baseEnergyMax, energy);
  if (fillFuel) state.fuel = state.maxFuel;
  state.compounds = data.version >= 2 ? readCompounds(data.compounds) : {};
  state.knownCompounds = data.version >= 2 ? readKnown(data.knownCompounds) : {};
  if (data.version >= 3) {
    state.baseHold = readBag(data.baseHold);
    state.smelter = readSmelter(data.smelter);
  } else {
    state.baseHold = {};
    state.smelter = emptySmelter();
    const blocks = readCount(data.silicateBlocks);
    let progress = Number(data.silicateProgress);
    if (!isFinite(progress) || progress < 0) progress = 0;
    state.smelter.crude = round2(blocks + progress);
  }
}

function readKnown(raw) {
  const out = {};
  if (!raw) return out;
  const keys = Array.isArray(raw) ? raw : Object.keys(raw);
  for (let i = 0; i < keys.length; i++) {
    const formula = keys[i];
    const on = Array.isArray(raw) ? true : raw[formula];
    if (on && compoundByFormula(formula)) out[formula] = true;
  }
  return out;
}

function readCompounds(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  const formulas = Object.keys(raw);
  for (let i = 0; i < formulas.length; i++) {
    const formula = formulas[i];
    if (!compoundByFormula(formula)) continue;
    const pile = raw[formula] || {};
    const correct = Math.floor(Number(pile.correct));
    const mislabeled = Math.floor(Number(pile.mislabeled));
    const kept = {
      correct: isFinite(correct) && correct > 0 ? correct : 0,
      mislabeled: isFinite(mislabeled) && mislabeled > 0 ? mislabeled : 0,
    };
    if (kept.correct || kept.mislabeled) out[formula] = kept;
  }
  return out;
}

function oreCredits(symbol, count) {
  return (MARKET_PRICES[symbol] || 0) * count;
}

function haulCredits(state) {
  let credits = 0;
  const held = listHeld(state.baseHold || {});
  for (let i = 0; i < held.length; i++) {
    credits += oreCredits(held[i].symbol, held[i].count);
  }
  return credits;
}

function upgradeLabel(name, ranks, level, unit, field) {
  const now = ranks[level];
  const next = ranks[level + 1];
  const cap = rankCount(ranks);
  const nowText = unit ? now[field] + " " + unit : String(now[field]);
  if (!next) {
    return name + ", level " + level + " of " + cap + ": " + nowText + ", max level";
  }
  const nextText = unit ? next[field] + " " + unit : String(next[field]);
  return (
    name +
    ", buy level " +
    (level + 1) +
    " of " +
    cap +
    ": " +
    nowText +
    " to " +
    nextText +
    ", " +
    next.cost +
    " credits"
  );
}

export function marketRows(state) {
  const rows = [];
  const podOre = listHeld(state.cargo || {});
  let podKmol = 0;
  for (let i = 0; i < podOre.length; i++) podKmol += podOre[i].count;
  const crude = Math.round((state.silicate || 0) * 100) / 100;
  rows.push({
    action: "deposit",
    label: undeposited(state)
      ? "Deposit haul (D): " + podKmol + " kmol ore, " + crude.toFixed(2) + " crude silicate"
      : "Deposit haul (D): nothing on the pod",
  });
  const smelter = state.smelter || emptySmelter();
  rows.push({
    action: "collect",
    label: smelterReady(state)
      ? "Collect smelter: " + (smelter.si || 0) + " Si, " + (smelter.o || 0) + " O"
      : "Collect smelter (nothing ready)",
  });
  const loot = haulCredits(state);
  rows.push({
    action: "sell-all",
    label: loot > 0 ? "Sell all Base Storage ore for " + loot + " credits" : "Sell all (nothing in Base Storage)",
  });
  const held = listHeld(state.baseHold || {});
  for (let i = 0; i < held.length; i++) {
    const row = held[i];
    const each = MARKET_PRICES[row.symbol] || 0;
    const total = each * row.count;
    rows.push({
      action: "sell-ore",
      symbol: row.symbol,
      label:
        "Sell " +
        row.name +
        " (" +
        row.symbol +
        "), " +
        row.count +
        " kmol at " +
        each +
        " credits each, " +
        total +
        " credits",
    });
  }
  const formulas = Object.keys(state.compounds || {});
  for (let i = 0; i < formulas.length; i++) {
    const formula = formulas[i];
    const compound = compoundByFormula(formula);
    const pile = state.compounds[formula];
    if (!compound || !pile) continue;
    if (pile.correct > 0) {
      const each = unitPrice(compound, true);
      rows.push({
        action: "sell-compound",
        formula: formula,
        correct: true,
        label:
          "Sell " + displayName(compound.name) + " (" + prettyFormula(formula) +
          "), correct, " + pile.correct + " at " + each + " credits",
      });
    }
    if (pile.mislabeled > 0) {
      const each = unitPrice(compound, false);
      rows.push({
        action: "sell-compound",
        formula: formula,
        correct: false,
        label:
          "Sell " + displayName(compound.name) + " (" + prettyFormula(formula) +
          "), MISLABELED, " + pile.mislabeled + " at " + each + " credits",
      });
    }
  }
  rows.push({
    action: "upgrade",
    upgrade: "fuel",
    label: upgradeLabel("Pod fuel cell", FUEL_CELL_RANKS, state.upgrades.fuelCell, "fuel", "fuel"),
  });
  rows.push({
    action: "upgrade",
    upgrade: "hold",
    label: upgradeLabel("Hold", HOLD_RANKS, state.upgrades.hold || 0, "kmol", "kmol"),
  });
  rows.push({
    action: "upgrade",
    upgrade: "storage",
    label: upgradeLabel("Base energy", BASE_STORAGE_RANKS, state.upgrades.baseStorage, "energy", "energy"),
  });
  rows.push({
    action: "upgrade",
    upgrade: "solar",
    label: upgradeLabel("Solar rate", SOLAR_RANKS, state.upgrades.solar, "per second", "rate"),
  });
  rows.push({
    action: "upgrade",
    upgrade: "drill",
    label: upgradeLabel("Drill bit", DRILL_RANKS, state.upgrades.drill || 0, "", "note"),
  });
  rows.push({
    action: "upgrade",
    upgrade: "shield",
    label: upgradeLabel("Shield", SHIELD_RANKS, state.upgrades.shield || 0, "", "shield"),
  });
  const missing = Math.max(0, HULL_MAX - Math.ceil(state.hull || 0));
  if (missing > 0) {
    rows.push({
      action: "repair",
      label: "Repair hull, " + missing + " points, " + missing + " credits",
    });
  }
  if (state.marketConfirm) {
    rows.push({ action: "confirm-yes", label: "Yes, erase the save" });
    rows.push({ action: "confirm-no", label: "No, keep playing" });
  } else {
    rows.push({ action: "new-game", label: "New game" });
  }
  return rows;
}

export function moveCursor(state, delta) {
  const rows = marketRows(state);
  let next = state.marketCursor + delta;
  if (next < 0) next = 0;
  if (next > rows.length - 1) next = rows.length - 1;
  state.marketCursor = next;
}

function rememberSold(state, symbol, count) {
  if (count <= 0) return;
  state.delivered[symbol] = (state.delivered[symbol] || 0) + count;
  takeFromBase(state, symbol, count);
}

function sellAll(state) {
  const credits = haulCredits(state);
  if (credits <= 0) {
    say(state, undeposited(state) ? "Deposit the haul first. The market sells from Base Storage." : "Nothing to sell");
    return;
  }
  const held = listHeld(state.baseHold || {});
  for (let i = 0; i < held.length; i++) rememberSold(state, held[i].symbol, held[i].count);
  state.credits += credits;
  say(state, "Sold Base Storage ore for " + credits + " credits");
  saveGame(state);
}

function sellOre(state, symbol) {
  const info = elementBySymbol(symbol);
  const count = (state.baseHold && state.baseHold[symbol]) || 0;
  const credits = oreCredits(symbol, count);
  if (!info || credits <= 0) {
    say(state, "Nothing to sell");
    return;
  }
  rememberSold(state, symbol, count);
  state.credits += credits;
  say(state, "Sold " + count + " " + info.name + " for " + credits + " credits");
  saveGame(state);
}

function sellCompound(state, formula, correct) {
  const compound = compoundByFormula(formula);
  const pile = state.compounds && state.compounds[formula];
  const key = correct ? "correct" : "mislabeled";
  const count = pile ? pile[key] : 0;
  if (!compound || count < 1) {
    say(state, "Nothing to sell");
    return;
  }
  const credits = unitPrice(compound, correct) * count;
  pile[key] = 0;
  state.credits += credits;
  say(state, "Sold " + count + " " + displayName(compound.name) + " for " + credits + " credits");
  saveGame(state);
}

function repairHull(state) {
  const missing = Math.max(0, HULL_MAX - Math.ceil(state.hull || 0));
  if (missing < 1) return;
  if (state.credits < missing) {
    say(state, "Not enough credits");
    return;
  }
  state.credits -= missing;
  state.hull = HULL_MAX;
  say(state, "Hull repaired.");
  saveGame(state);
}

function buyUpgrade(state, upgrade) {
  let ranks = FUEL_CELL_RANKS;
  let level = state.upgrades.fuelCell;
  if (upgrade === "storage") {
    ranks = BASE_STORAGE_RANKS;
    level = state.upgrades.baseStorage;
  } else if (upgrade === "solar") {
    ranks = SOLAR_RANKS;
    level = state.upgrades.solar;
  } else if (upgrade === "drill") {
    ranks = DRILL_RANKS;
    level = state.upgrades.drill || 0;
  } else if (upgrade === "shield") {
    ranks = SHIELD_RANKS;
    level = state.upgrades.shield || 0;
  } else if (upgrade === "hold") {
    ranks = HOLD_RANKS;
    level = state.upgrades.hold || 0;
  }
  const next = ranks[level + 1];
  if (!next) {
    say(state, "Already at max level");
    return;
  }
  if (state.credits < next.cost) {
    say(state, "Not enough credits");
    return;
  }
  state.credits -= next.cost;
  if (upgrade === "storage") state.upgrades.baseStorage = level + 1;
  else if (upgrade === "solar") state.upgrades.solar = level + 1;
  else if (upgrade === "drill") state.upgrades.drill = level + 1;
  else if (upgrade === "shield") state.upgrades.shield = level + 1;
  else if (upgrade === "hold") state.upgrades.hold = level + 1;
  else state.upgrades.fuelCell = level + 1;
  applyRanks(state);
  say(state, "Upgrade bought. Credits: " + state.credits);
  saveGame(state);
}

function cursorFor(state, action) {
  const rows = marketRows(state);
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].action === action) {
      state.marketCursor = i;
      return;
    }
  }
  if (state.marketCursor > rows.length - 1) state.marketCursor = rows.length - 1;
}

function clampCursor(state) {
  const rows = marketRows(state);
  if (state.marketCursor < 0) state.marketCursor = 0;
  if (state.marketCursor > rows.length - 1) state.marketCursor = rows.length - 1;
}

export function marketClick(state, x, y) {
  const hits = state.marketHits;
  if (!hits) return null;
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i];
    if (x < hit.x || y < hit.y || x >= hit.x + hit.w || y >= hit.y + hit.h) continue;
    state.marketCursor = hit.index;
    return activateMarket(state);
  }
  return null;
}

// Enter on the highlighted row. Returns "reset" when New game is confirmed.
export function activateMarket(state) {
  const rows = marketRows(state);
  if (state.marketCursor > rows.length - 1) state.marketCursor = rows.length - 1;
  const row = rows[state.marketCursor];
  if (!row) return null;
  if (row.action === "deposit") {
    depositHaul(state);
    saveGame(state);
  } else if (row.action === "collect") {
    collectSmelter(state);
    saveGame(state);
  } else if (row.action === "sell-all") sellAll(state);
  else if (row.action === "sell-ore") sellOre(state, row.symbol);
  else if (row.action === "sell-compound") sellCompound(state, row.formula, row.correct);
  else if (row.action === "upgrade") buyUpgrade(state, row.upgrade);
  else if (row.action === "repair") repairHull(state);
  else if (row.action === "new-game") {
    state.marketConfirm = true;
    say(state, "Erase credits, upgrades, and the save?");
    cursorFor(state, "confirm-yes");
    return null;
  } else if (row.action === "confirm-no") {
    state.marketConfirm = false;
    state.marketNote = "";
    cursorFor(state, "new-game");
    return null;
  } else if (row.action === "confirm-yes") {
    return "reset";
  }
  clampCursor(state);
  return null;
}
