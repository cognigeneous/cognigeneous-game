// Smelter: 4 kmol crude silicate become 1 Si and 2 O, using base energy.
import {
  MESSAGE_TIME,
  SMELTER_BATCH,
  SMELTER_DRAW,
  SMELTER_FLOOR,
  SMELTER_TIME,
} from "./config.js";
import { fitIntoBase } from "./hold.js";

export function emptySmelter() {
  return { crude: 0, si: 0, o: 0, t: 0 };
}

export function smelterReady(state) {
  const s = state.smelter || emptySmelter();
  return (s.si || 0) > 0 || (s.o || 0) > 0;
}

export function smelterStatus(state) {
  const s = state.smelter || emptySmelter();
  const crude = s.crude || 0;
  if (crude >= SMELTER_BATCH && state.baseEnergy <= SMELTER_FLOOR) {
    return smelterReady(state) ? "Ready to collect. Paused (low base energy)" : "Paused (low base energy)";
  }
  if (crude >= SMELTER_BATCH) return "Smelting…";
  if (smelterReady(state)) return "Ready to collect";
  return "Needs 4 crude silicate";
}

export function tickSmelter(state, dt) {
  if (!state.smelter) state.smelter = emptySmelter();
  const s = state.smelter;
  if ((s.crude || 0) < SMELTER_BATCH) {
    s.t = 0;
    return;
  }
  if (state.baseEnergy <= SMELTER_FLOOR) return;
  const room = state.baseEnergy - SMELTER_FLOOR;
  const want = SMELTER_DRAW * dt;
  const give = Math.min(want, room);
  if (give <= 0) return;
  state.baseEnergy -= give;
  s.t += dt * (give / want);
  while (s.t >= SMELTER_TIME && s.crude >= SMELTER_BATCH) {
    s.t -= SMELTER_TIME;
    s.crude = Math.round((s.crude - SMELTER_BATCH) * 100) / 100;
    s.si = (s.si || 0) + 1;
    s.o = (s.o || 0) + 2;
  }
  if (s.crude < SMELTER_BATCH) s.t = 0;
}

function markFound(state, symbol) {
  if (!state.discovered) state.discovered = {};
  if (state.discovered[symbol]) return false;
  state.discovered[symbol] = true;
  return true;
}

export function collectSmelter(state) {
  if (!state.smelter) state.smelter = emptySmelter();
  const s = state.smelter;
  const wantSi = s.si || 0;
  const wantO = s.o || 0;
  if (wantSi < 1 && wantO < 1) {
    const text = "Nothing to collect.";
    state.message = text;
    state.messageT = MESSAGE_TIME;
    if (state.marketOpen) state.marketNote = text;
    return false;
  }
  const gotSi = fitIntoBase(state, "Si", wantSi);
  const gotO = fitIntoBase(state, "O", wantO);
  const newSi = gotSi > 0 && !(state.discovered && state.discovered.Si);
  const newO = gotO > 0 && !(state.discovered && state.discovered.O);
  s.si = wantSi - gotSi;
  s.o = wantO - gotO;
  if (gotSi > 0) markFound(state, "Si");
  if (gotO > 0) markFound(state, "O");
  let text = "Collected " + gotSi + " Si and " + gotO + " O into Base Storage.";
  if (s.si > 0 || s.o > 0) {
    text = "Base Storage is full. Collected " + gotSi + " Si and " + gotO + " O.";
  }
  if (newSi || newO) {
    const found = [];
    if (newSi) found.push("Silicon (Si)");
    if (newO) found.push("Oxygen (O)");
    state.message = "Element identified: " + found.join(" and ");
    state.burstT = 0.75;
  } else {
    state.message = text;
  }
  state.messageT = MESSAGE_TIME;
  if (state.marketOpen) state.marketNote = text;
  return gotSi + gotO > 0;
}
