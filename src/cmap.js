// 9 cation rows by 6 anion columns. One cell per compound in the bench list.
import { ION_CHARGE } from "./config.js";
import { COMPOUNDS } from "./data/compounds.js";

export const CATIONS = ["Li", "Na", "K", "Ag", "Mg", "Ca", "Zn", "Fe", "Al"];
export const ANIONS = ["F", "Cl", "Br", "I", "O", "S"];

export function compoundFor(cation, anion) {
  for (let i = 0; i < COMPOUNDS.length; i++) {
    const compound = COMPOUNDS[i];
    if (compound.atoms[cation] && compound.atoms[anion]) return compound;
  }
  return null;
}

export function knownTotal(state) {
  const known = state.knownCompounds || {};
  let n = 0;
  for (let i = 0; i < COMPOUNDS.length; i++) {
    if (known[COMPOUNDS[i].formula]) n += 1;
  }
  return n;
}

export function layoutMap(cssW, cssH) {
  const margin = 16;
  const head = 64;
  const foot = 48;
  const labelW = 92;
  const cols = ANIONS.length;
  const rows = CATIONS.length;
  const gridW = cssW - margin * 2 - labelW;
  const gridH = cssH - margin * 2 - head - foot;
  const cellW = Math.floor(gridW / cols);
  const cellH = Math.floor(gridH / rows);
  const x0 = margin + labelW;
  const y0 = margin + head;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const compound = compoundFor(CATIONS[r], ANIONS[c]);
      cells.push({
        row: r,
        col: c,
        cation: CATIONS[r],
        anion: ANIONS[c],
        formula: compound ? compound.formula : "",
        name: compound ? compound.name : "",
        x: x0 + c * cellW,
        y: y0 + r * cellH,
        w: cellW - 4,
        h: cellH - 4,
      });
    }
  }
  return {
    cells: cells,
    labelW: labelW,
    x0: x0,
    y0: y0,
    cellW: cellW,
    cellH: cellH,
    headY: margin + 36,
  };
}

export function ionHeader(symbol) {
  const charge = ION_CHARGE[symbol];
  if (typeof charge !== "number") return symbol;
  const mag = Math.abs(charge);
  const sign = charge > 0 ? "+" : "-";
  return symbol + (mag === 1 ? "" : String(mag)) + sign;
}

export function mapClick(state, x, y) {
  const cells = state.mapCells;
  if (!cells) return;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (x < cell.x || y < cell.y || x >= cell.x + cell.w || y >= cell.y + cell.h) continue;
    state.mapRow = cell.row;
    state.mapCol = cell.col;
    return;
  }
}
