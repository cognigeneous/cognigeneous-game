// R&D bench: one cation, one anion, then the compound's name.
import { ION_CHARGE, MARKET_PRICES, MESSAGE_TIME } from "./config.js";
import { COMPOUNDS, compoundByFormula } from "./data/compounds.js";
import { ELEMENTS, elementBySymbol } from "./data/elements.js";

export function prettyFormula(formula) {
  return String(formula);
}

export function displayName(name) {
  if (!name) return "";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function normName(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/aluminium/g, "aluminum")
    .replace(/\s+/g, " ")
    .trim();
}

function chargeLabel(symbol) {
  const charge = ION_CHARGE[symbol];
  const mag = Math.abs(charge);
  return symbol + (mag === 1 ? "" : String(mag)) + (charge > 0 ? "+" : "-");
}

function signed(n) {
  if (n > 0) return "+" + n;
  return String(n);
}

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function holdCanBench(state) {
  const ions = ionChoices(state);
  let pos = false;
  let neg = false;
  for (let i = 0; i < ions.length; i++) {
    if (!(state.cargo[ions[i]] > 0)) continue;
    if (ION_CHARGE[ions[i]] > 0) pos = true;
    else neg = true;
  }
  return pos && neg;
}

export function benchDiagram(state) {
  const picked = pair(state);
  if (!picked.a || !picked.b) return null;
  const left = { symbol: picked.a, charge: ION_CHARGE[picked.a], count: state.benchAN };
  const right = { symbol: picked.b, charge: ION_CHARGE[picked.b], count: state.benchBN };
  const holes = Math.max(0, left.charge) * left.count + Math.max(0, right.charge) * right.count;
  const dots = Math.max(0, -left.charge) * left.count + Math.max(0, -right.charge) * right.count;
  let note = "Balanced";
  if (holes > dots) {
    const n = holes - dots;
    note = n + (n === 1 ? " hole unfilled" : " holes unfilled");
  } else if (dots > holes) {
    const n = dots - holes;
    note = n + (n === 1 ? " extra dot" : " extra dots");
  }
  return { left: left, right: right, note: note };
}

export function ionChoices(state) {
  const list = [];
  for (let i = 0; i < ELEMENTS.length; i++) {
    const symbol = ELEMENTS[i].symbol;
    const charge = ION_CHARGE[symbol];
    if (typeof charge !== "number") continue;
    if (!state.discovered[symbol]) continue;
    list.push(symbol);
  }
  return list;
}

function pair(state) {
  const ions = ionChoices(state);
  if (state.benchA >= ions.length) state.benchA = 0;
  if (state.benchB >= ions.length) state.benchB = 0;
  return {
    ions: ions,
    a: ions.length ? ions[state.benchA] : null,
    b: ions.length ? ions[state.benchB] : null,
  };
}

export function ingredientSum(compound) {
  let sum = 0;
  const symbols = Object.keys(compound.atoms);
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    sum += compound.atoms[symbol] * (MARKET_PRICES[symbol] || 0);
  }
  return sum;
}

export function unitPrice(compound, correct) {
  return Math.round((correct ? 1.5 : 0.8) * ingredientSum(compound));
}

function findMatch(a, aN, b, bN) {
  for (let i = 0; i < COMPOUNDS.length; i++) {
    const compound = COMPOUNDS[i];
    if (compound.atoms[a] === aN && compound.atoms[b] === bN) return compound;
  }
  return null;
}

export function chargeSummary(state) {
  const picked = pair(state);
  if (!picked.a || !picked.b) return "Discover a metal and a nonmetal first.";
  const aTot = ION_CHARGE[picked.a] * state.benchAN;
  const bTot = ION_CHARGE[picked.b] * state.benchBN;
  return (
    state.benchAN + " " + chargeLabel(picked.a) + " = " + signed(aTot) + ", " +
    state.benchBN + " " + chargeLabel(picked.b) + " = " + signed(bTot) +
    ", total " + signed(aTot + bTot) + "."
  );
}

export function benchLines(state) {
  const picked = pair(state);
  const aName = picked.a ? chargeLabel(picked.a) : "none";
  const bName = picked.b ? chargeLabel(picked.b) : "none";
  return [
    "First ion: " + aName,
    "Second ion: " + bName,
    "First count: " + state.benchAN,
    "Second count: " + state.benchBN,
    "Name: " + state.benchName + (state.benchRow === 4 ? "_" : ""),
  ];
}

export function moveBench(state, dir) {
  state.benchRow += dir;
  if (state.benchRow < 0) state.benchRow = 0;
  if (state.benchRow > 4) state.benchRow = 4;
}

function clampCount(n) {
  if (n < 1) return 1;
  if (n > 12) return 12;
  return n;
}

export function adjustBench(state, dir) {
  const ions = ionChoices(state);
  state.benchNote = "";
  if (!ions.length) return;
  if (state.benchRow === 0) {
    state.benchA = (state.benchA + dir + ions.length) % ions.length;
  } else if (state.benchRow === 1) {
    state.benchB = (state.benchB + dir + ions.length) % ions.length;
  } else if (state.benchRow === 2) {
    state.benchAN = clampCount(state.benchAN + dir);
  } else if (state.benchRow === 3) {
    state.benchBN = clampCount(state.benchBN + dir);
  }
}

export function typeBench(state, key) {
  if (state.benchRow !== 4) return false;
  if (key === "backspace") {
    state.benchName = state.benchName.slice(0, -1);
    return true;
  }
  if (key === " ") {
    state.benchName += " ";
    return true;
  }
  if (key.length === 1 && key >= "a" && key <= "z") {
    state.benchName += key;
    return true;
  }
  return false;
}

function say(state, text) {
  state.benchNote = text;
  state.message = text;
  state.messageT = MESSAGE_TIME;
}

function take(state, symbol, count) {
  state.cargo[symbol] = (state.cargo[symbol] || 0) - count;
  if (state.cargo[symbol] <= 0) delete state.cargo[symbol];
}

export function makeCompound(state) {
  const picked = pair(state);
  const a = picked.a;
  const b = picked.b;
  const aN = state.benchAN;
  const bN = state.benchBN;
  if (!a || !b) {
    say(state, "Discover a metal and a nonmetal first.");
    return false;
  }
  const aCharge = ION_CHARGE[a];
  const bCharge = ION_CHARGE[b];
  if ((aCharge > 0 && bCharge > 0) || (aCharge < 0 && bCharge < 0)) {
    say(state, "An ionic compound needs one positive ion (metal) and one negative ion (nonmetal).");
    return false;
  }
  const aTot = aCharge * aN;
  const bTot = bCharge * bN;
  if (aTot + bTot !== 0) {
    say(
      state,
      "Charges don't balance: " + aN + " " + chargeLabel(a) + " = " + signed(aTot) + ", " +
        bN + " " + chargeLabel(b) + " = " + signed(bTot) + ", total " + signed(aTot + bTot) + "."
    );
    return false;
  }
  const divisor = gcd(aN, bN);
  if (divisor > 1) {
    const simple = findMatch(a, aN / divisor, b, bN / divisor);
    const formula = simple ? prettyFormula(simple.formula) : "that compound";
    say(state, "Use the simplest ratio: " + formula + " is " + aN / divisor + ":" + bN / divisor + ".");
    return false;
  }
  const compound = findMatch(a, aN, b, bN);
  if (!compound) {
    say(state, "That pair is not in the compound list.");
    return false;
  }
  const haveA = state.cargo[a] || 0;
  const haveB = state.cargo[b] || 0;
  if (a === b) {
    if (haveA < aN + bN) {
      say(state, "Not enough " + elementBySymbol(a).name + " in the hold.");
      return false;
    }
  } else if (haveA < aN || haveB < bN) {
    const short = haveA < aN ? a : b;
    say(state, "Not enough " + elementBySymbol(short).name + " in the hold.");
    return false;
  }
  if (!normName(state.benchName)) {
    say(state, "Type the compound name, then press Enter.");
    return false;
  }
  const correct = normName(state.benchName) === normName(compound.name);
  take(state, a, aN);
  if (a !== b) take(state, b, bN);
  if (!state.compounds[compound.formula]) {
    state.compounds[compound.formula] = { correct: 0, mislabeled: 0 };
  }
  const shown = displayName(compound.name) + ", " + prettyFormula(compound.formula);
  if (correct) {
    state.compounds[compound.formula].correct += 1;
    state.benchNote = "Correct! " + shown + ".";
    if (!state.knownCompounds) state.knownCompounds = {};
    const first = !state.knownCompounds[compound.formula];
    state.knownCompounds[compound.formula] = true;
    if (first) {
      state.message = "New compound discovered: " + shown.replace(", ", " (") + ")";
      state.burstT = 0.75;
    } else {
      state.message = state.benchNote;
    }
    state.messageT = MESSAGE_TIME;
  } else {
    state.compounds[compound.formula].mislabeled += 1;
    say(state, "MISLABELED. The correct name is " + shown + ".");
  }
  return true;
}

export { compoundByFormula };
