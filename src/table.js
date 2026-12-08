// Standard 18-column table. Lanthanides and actinides sit on the two rows below.
import { ELEMENT_CARDS } from "./data/elementCards.js";

const SYMBOLS = [
  "H", "He",
  "Li", "Be", "B", "C", "N", "O", "F", "Ne",
  "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar",
  "K", "Ca", "Sc", "Ti", "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ga", "Ge", "As", "Se", "Br", "Kr",
  "Rb", "Sr", "Y", "Zr", "Nb", "Mo", "Tc", "Ru", "Rh", "Pd", "Ag", "Cd", "In", "Sn", "Sb", "Te", "I", "Xe",
  "Cs", "Ba", "La", "Ce", "Pr", "Nd", "Pm", "Sm", "Eu", "Gd", "Tb", "Dy", "Ho", "Er", "Tm", "Yb", "Lu",
  "Hf", "Ta", "W", "Re", "Os", "Ir", "Pt", "Au", "Hg", "Tl", "Pb", "Bi", "Po", "At", "Rn",
  "Fr", "Ra", "Ac", "Th", "Pa", "U", "Np", "Pu", "Am", "Cm", "Bk", "Cf", "Es", "Fm", "Md", "No", "Lr",
  "Rf", "Db", "Sg", "Bh", "Hs", "Mt", "Ds", "Rg", "Cn", "Nh", "Fl", "Mc", "Lv", "Ts", "Og",
];

function slots() {
  const cells = [];
  function add(z, row, col) {
    cells.push({ z: z, symbol: SYMBOLS[z - 1], row: row, col: col });
  }
  add(1, 0, 0);
  add(2, 0, 17);
  for (let z = 3; z <= 4; z++) add(z, 1, z - 3);
  for (let z = 5; z <= 10; z++) add(z, 1, z + 7);
  for (let z = 11; z <= 12; z++) add(z, 2, z - 11);
  for (let z = 13; z <= 18; z++) add(z, 2, z - 1);
  for (let z = 19; z <= 36; z++) add(z, 3, z - 19);
  for (let z = 37; z <= 54; z++) add(z, 4, z - 37);
  add(55, 5, 0);
  add(56, 5, 1);
  for (let z = 72; z <= 86; z++) add(z, 5, z - 69);
  add(87, 6, 0);
  add(88, 6, 1);
  for (let z = 104; z <= 118; z++) add(z, 6, z - 101);
  for (let z = 57; z <= 71; z++) add(z, 8, 2 + (z - 57));
  for (let z = 89; z <= 103; z++) add(z, 9, 2 + (z - 89));
  return cells;
}

const PLACED = slots();

export function layoutTable(cssW, cssH) {
  const cols = 18;
  const gridRows = 10;
  const margin = 12;
  const gap = 2;
  const cellW = Math.max(18, Math.floor((cssW - margin * 2 - gap * (cols - 1)) / cols));
  const cellH = Math.max(16, Math.floor((cssH - margin * 2 - 22 - gap * (gridRows - 1)) / gridRows));
  const gridW = cols * cellW + (cols - 1) * gap;
  const x0 = Math.floor((cssW - gridW) / 2);
  const y0 = 28;
  const cells = [];
  for (let i = 0; i < PLACED.length; i++) {
    const spot = PLACED[i];
    cells.push({
      z: spot.z,
      symbol: spot.symbol,
      row: spot.row,
      col: spot.col,
      x: x0 + spot.col * (cellW + gap),
      y: y0 + spot.row * (cellH + gap),
      w: cellW,
      h: cellH,
    });
  }
  return cells;
}

export function moveTableFocus(state, dx, dy) {
  const cells = state.tableCells;
  if (!cells || !cells.length) return;
  const cur = cells[state.tableFocus] || cells[0];
  let best = -1;
  let bestD = 1e9;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const vx = cell.col - cur.col;
    const vy = cell.row - cur.row;
    if (vx === 0 && vy === 0) continue;
    if (dx && Math.sign(vx) !== dx) continue;
    if (dy && Math.sign(vy) !== dy) continue;
    if (dx && Math.abs(vy) > Math.abs(vx)) continue;
    if (dy && Math.abs(vx) > Math.abs(vy)) continue;
    const dist = vx * vx + vy * vy;
    if (dist < bestD) {
      bestD = dist;
      best = i;
    }
  }
  if (best >= 0) state.tableFocus = best;
}

export function openFocusedCard(state) {
  const cells = state.tableCells;
  const cell = cells && cells[state.tableFocus];
  if (!cell) return;
  if (!state.discovered[cell.symbol] || !ELEMENT_CARDS[cell.symbol]) {
    state.tableNote = "Not discovered yet";
    return;
  }
  state.tableCard = cell.symbol;
  state.tableNote = "";
}

export function tableClick(state, x, y) {
  const cells = state.tableCells;
  if (!cells) return;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (x < cell.x || y < cell.y || x >= cell.x + cell.w || y >= cell.y + cell.h) continue;
    state.tableFocus = i;
    if (!state.discovered[cell.symbol] || !ELEMENT_CARDS[cell.symbol]) {
      state.tableNote = "Not discovered yet";
      state.tableCard = null;
      return;
    }
    state.tableCard = cell.symbol;
    state.tableNote = "";
    return;
  }
}
