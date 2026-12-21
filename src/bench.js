// R&D bench: one metal, one nonmetal, then the compound's name.
import { ION_CHARGE, MARKET_PRICES, MESSAGE_TIME } from "./config.js";
import { COMPOUNDS, compoundByFormula } from "./data/compounds.js";
import { ELEMENTS, elementBySymbol } from "./data/elements.js";
import { takeFromBase } from "./hold.js";

export function prettyFormula(formula) {
  return String(formula);
}

export function displayName(name) {
  if (!name) return "";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function normName(text, allowIronII) {
  let name = String(text || "")
    .toLowerCase()
    .replace(/aluminium/g, "aluminum");
  if (allowIronII) name = name.replace(/\(\s*ii\s*\)/g, " ");
  return name.replace(/\s+/g, " ").trim();
}

function nameIsCorrect(typed, compound) {
  const iron = !!(compound && compound.atoms && compound.atoms.Fe);
  return normName(typed, iron) === normName(compound.name, iron);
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

function stock(state) {
  return state.baseHold || {};
}

export function holdCanBench(state) {
  const metals = cationChoices(state);
  const nonmetals = anionChoices(state);
  const bag = stock(state);
  let pos = false;
  let neg = false;
  for (let i = 0; i < metals.length; i++) {
    if (bag[metals[i]] > 0) pos = true;
  }
  for (let i = 0; i < nonmetals.length; i++) {
    if (bag[nonmetals[i]] > 0) neg = true;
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

function ionChoices(state, sign) {
  const list = [];
  for (let i = 0; i < ELEMENTS.length; i++) {
    const symbol = ELEMENTS[i].symbol;
    const charge = ION_CHARGE[symbol];
    if (typeof charge !== "number") continue;
    if (sign > 0 && charge <= 0) continue;
    if (sign < 0 && charge >= 0) continue;
    if (!state.discovered[symbol]) continue;
    list.push(symbol);
  }
  return list;
}

export function cationChoices(state) {
  return ionChoices(state, 1);
}

export function anionChoices(state) {
  return ionChoices(state, -1);
}

function pair(state) {
  const metals = cationChoices(state);
  const nonmetals = anionChoices(state);
  if (state.benchA >= metals.length) state.benchA = 0;
  if (state.benchB >= nonmetals.length) state.benchB = 0;
  return {
    metals: metals,
    nonmetals: nonmetals,
    a: metals.length ? metals[state.benchA] : null,
    b: nonmetals.length ? nonmetals[state.benchB] : null,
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
    "Metal (+): " + aName,
    "Nonmetal (−): " + bName,
    "Metal count: " + state.benchAN,
    "Nonmetal count: " + state.benchBN,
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
  const picked = pair(state);
  state.benchNote = "";
  if (state.benchRow === 0) {
    if (!picked.metals.length) return;
    state.benchA = (state.benchA + dir + picked.metals.length) % picked.metals.length;
  } else if (state.benchRow === 1) {
    if (!picked.nonmetals.length) return;
    state.benchB = (state.benchB + dir + picked.nonmetals.length) % picked.nonmetals.length;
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
  if (key === " " || key === "(" || key === ")") {
    state.benchName += key;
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

export function knownRecipes(state) {
  const known = state.knownCompounds || {};
  const list = [];
  for (let i = 0; i < COMPOUNDS.length; i++) {
    if (known[COMPOUNDS[i].formula]) list.push(COMPOUNDS[i]);
  }
  return list;
}

export function selectedRecipe(state) {
  const list = knownRecipes(state);
  if (!list.length) return null;
  if (state.recipeCursor >= list.length) state.recipeCursor = list.length - 1;
  if (state.recipeCursor < 0) state.recipeCursor = 0;
  return list[state.recipeCursor];
}

export function recipeMax(state, compound) {
  if (!compound) return 0;
  const bag = stock(state);
  let max = Infinity;
  const symbols = Object.keys(compound.atoms);
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    const need = compound.atoms[symbol] || 0;
    if (need < 1) continue;
    max = Math.min(max, Math.floor((bag[symbol] || 0) / need));
  }
  return isFinite(max) ? Math.max(0, max) : 0;
}

export function recipeLine(compound) {
  const symbols = Object.keys(compound.atoms);
  const bits = [];
  for (let i = 0; i < symbols.length; i++) {
    bits.push(compound.atoms[symbols[i]] + " " + symbols[i]);
  }
  return bits.join(" + ") + " → 1 " + compound.formula;
}

export function setBenchTab(state, tab) {
  state.benchTab = tab ? 1 : 0;
  state.benchNote = "";
  if (state.benchTab === 1) {
    const list = knownRecipes(state);
    if (state.recipeCursor >= list.length) state.recipeCursor = Math.max(0, list.length - 1);
  }
}

export function moveRecipe(state, dir) {
  const list = knownRecipes(state);
  if (!list.length) return;
  state.recipeCursor += dir;
  if (state.recipeCursor < 0) state.recipeCursor = 0;
  if (state.recipeCursor > list.length - 1) state.recipeCursor = list.length - 1;
}

export function moveRecipeAction(state, dir) {
  state.recipeAction = (state.recipeAction || 0) + dir;
  if (state.recipeAction < 0) state.recipeAction = 0;
  if (state.recipeAction > 2) state.recipeAction = 2;
}

export function craftKnown(state, want) {
  const compound = selectedRecipe(state);
  if (!compound) {
    say(state, "Build and name a compound on the New Compound tab to unlock its recipe here.");
    return false;
  }
  const max = recipeMax(state, compound);
  let count = want;
  if (want === "max") count = max;
  if (count < 1 || max < count) {
    say(state, "Not enough ingredients in Base Storage.");
    return false;
  }
  const symbols = Object.keys(compound.atoms);
  for (let i = 0; i < symbols.length; i++) {
    takeFromBase(state, symbols[i], compound.atoms[symbols[i]] * count);
  }
  if (!state.compounds[compound.formula]) {
    state.compounds[compound.formula] = { correct: 0, mislabeled: 0 };
  }
  state.compounds[compound.formula].correct += count;
  const text =
    "Made " + count + " " + prettyFormula(compound.formula) + " (" + displayName(compound.name) + ")";
  state.benchNote = text;
  state.message = text;
  state.messageT = MESSAGE_TIME;
  return true;
}

export function activateRecipe(state) {
  const compound = selectedRecipe(state);
  const max = recipeMax(state, compound);
  const action = state.recipeAction || 0;
  if (action === 0) return craftKnown(state, 1);
  if (action === 1) return craftKnown(state, 5);
  return craftKnown(state, max > 0 ? "max" : 0);
}

export function benchClick(state, x, y) {
  const hits = state.benchHits;
  if (!hits) return false;
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i];
    if (x < hit.x || y < hit.y || x >= hit.x + hit.w || y >= hit.y + hit.h) continue;
    if (hit.kind === "tab") {
      setBenchTab(state, hit.tab);
      return false;
    }
    if (hit.kind === "recipe") {
      state.recipeCursor = hit.index;
      return false;
    }
    if (hit.kind === "action") {
      state.recipeAction = hit.action;
      return activateRecipe(state);
    }
  }
  return false;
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
  if (!(aCharge > 0) || !(bCharge < 0)) {
    say(state, "Slot 1 is a metal. Slot 2 is a nonmetal.");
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
  const bag = stock(state);
  const haveA = bag[a] || 0;
  const haveB = bag[b] || 0;
  if (haveA < aN || haveB < bN) {
    const short = haveA < aN ? a : b;
    say(state, "Not enough " + elementBySymbol(short).name + " in Base Storage.");
    return false;
  }
  if (!normName(state.benchName)) {
    say(state, "Type the compound name, then press Enter.");
    return false;
  }
  const correct = nameIsCorrect(state.benchName, compound);
  takeFromBase(state, a, aN);
  takeFromBase(state, b, bN);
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
