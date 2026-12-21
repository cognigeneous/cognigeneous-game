// Digger hold, Base Storage, and the deposit haul.
import { BASE_HOLD_KMOL, HOLD_RANKS, MESSAGE_TIME } from "./config.js";
import { totalCount } from "./data/elements.js";

export function holdCapacity(state) {
  const rank = state.upgrades && state.upgrades.hold ? state.upgrades.hold : 0;
  const row = HOLD_RANKS[rank] || HOLD_RANKS[0];
  return row.kmol;
}

export function holdUsed(state) {
  return totalCount(state.cargo || {});
}

export function baseUsed(state) {
  return totalCount(state.baseHold || {});
}

export function holdHasRoom(state) {
  return holdUsed(state) < holdCapacity(state);
}

export function undeposited(state) {
  return holdUsed(state) > 0 || (state.silicate || 0) > 0;
}

function say(state, text) {
  state.message = text;
  state.messageT = MESSAGE_TIME;
  if (state.marketOpen) state.marketNote = text;
}

function addCount(bag, symbol, n) {
  if (n <= 0) return;
  bag[symbol] = (bag[symbol] || 0) + n;
}

// Move as many ore kmol as fit into Base Storage, then send crude silicate
// to the smelter. Leftover ore stays in the pod.
export function depositHaul(state) {
  if (!state.baseHold) state.baseHold = {};
  if (!state.smelter) state.smelter = { crude: 0, si: 0, o: 0, t: 0 };
  const cargo = state.cargo || {};
  const symbols = Object.keys(cargo);
  let moved = 0;
  let left = 0;
  const room0 = BASE_HOLD_KMOL - baseUsed(state);
  let room = room0;
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    const have = Math.floor(Number(cargo[symbol]) || 0);
    if (have < 1) {
      delete cargo[symbol];
      continue;
    }
    const take = Math.min(have, Math.max(0, room));
    if (take > 0) {
      addCount(state.baseHold, symbol, take);
      cargo[symbol] = have - take;
      room -= take;
      moved += take;
    }
    if ((cargo[symbol] || 0) <= 0) delete cargo[symbol];
    else left += cargo[symbol];
  }
  state.cargo = cargo;
  const crude = Math.round((state.silicate || 0) * 100) / 100;
  if (crude > 0) {
    state.smelter.crude = Math.round((state.smelter.crude + crude) * 100) / 100;
    state.silicate = 0;
  }
  if (moved < 1 && crude <= 0 && left < 1) {
    say(state, "Nothing to deposit.");
    return false;
  }
  if (left > 0) {
    say(
      state,
      "Base Storage is full. Deposited " +
        moved +
        " kmol. " +
        left +
        " kmol stayed in the hold."
    );
    return true;
  }
  if (moved > 0 && crude > 0) {
    say(state, "Deposited haul. Ore went to Base Storage. Crude silicate went to the Smelter.");
  } else if (moved > 0) {
    say(state, "Deposited " + moved + " kmol into Base Storage.");
  } else {
    say(state, "Crude silicate went to the Smelter.");
  }
  return true;
}

export function takeFromBase(state, symbol, count) {
  if (!state.baseHold) state.baseHold = {};
  state.baseHold[symbol] = (state.baseHold[symbol] || 0) - count;
  if (state.baseHold[symbol] <= 0) delete state.baseHold[symbol];
}

export function fitIntoBase(state, symbol, count) {
  if (!state.baseHold) state.baseHold = {};
  const room = Math.max(0, BASE_HOLD_KMOL - baseUsed(state));
  const take = Math.min(count, room);
  if (take > 0) addCount(state.baseHold, symbol, take);
  return take;
}
