// Canvas rendering. All art is drawn shapes; there are no image files.
import {
  BASE_X0,
  BASE_X1,
  BASE_Y0,
  BASE_Y1,
  COLOR,
  FONT,
  GAME_TITLE,
  MAP_H,
  MAP_W,
  ORE_STYLE,
  PAD_X0,
  PAD_X1,
  SURFACE_ROW,
  TILE,
  SOLAR_RATE,
  BASE_HOLD_KMOL,
  SMELTER_BATCH,
  SMELTER_TIME,
  HUD_TITLE,
  HUD_FONT,
  HUD_LINE,
  TOAST_FONT,
  TOAST_FONT_STRONG,
  MARKET_FONT,
  MARKET_LINE,
  MARKET_TITLE,
} from "./config.js";
import { groupedBlocks, totalCount } from "./data/elements.js";
import { marketRows } from "./market.js";
import {
  benchDiagram,
  benchLines,
  chargeSummary,
  displayName,
  holdCanBench,
  knownRecipes,
  recipeLine,
  recipeMax,
  selectedRecipe,
} from "./bench.js";
import { baseUsed, holdCapacity, storageBlocks, undeposited } from "./hold.js";
import { emptySmelter, smelterStatus } from "./smelter.js";
import { drawRich, chemWidth } from "./chemText.js";
import { ANIONS, CATIONS, ionHeader, knownTotal, layoutMap } from "./cmap.js";
import { ELEMENT_CARDS } from "./data/elementCards.js";
import { layoutTable } from "./table.js";

function setFont(ctx, size, bold) {
  ctx.font = (bold ? "bold " : "") + size + "px " + FONT;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
}

function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function formatRate(n) {
  const v = Math.round(n * 10) / 10;
  if (Math.abs(v - Math.round(v)) < 0.05) return String(Math.round(v));
  return v.toFixed(1);
}

function extraMotion() {
  return (
    typeof window === "undefined" ||
    !window.matchMedia ||
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function drawStars(ctx, camX, camY) {
  ctx.fillStyle = COLOR.star;
  const limit = SURFACE_ROW * TILE;
  const width = MAP_W * TILE;
  for (let i = 0; i < 42; i++) {
    const sx = (i * 97) % width;
    const sy = (i * 53) % limit;
    const size = i % 7 === 0 ? 3 : 2;
    ctx.fillRect(sx - camX, sy - camY, size, size);
  }
}

function drawDirt(ctx, x, y, sx, sy, tier) {
  const level = tier || 0;
  ctx.fillStyle = level === 0 ? COLOR.dirtA : level === 1 ? COLOR.rockMid : COLOR.rockDeep;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.fillStyle = level === 2 ? "#f2f2f2" : COLOR.dirtDot;
  if (level === 0) {
    for (let i = 0; i < 5; i++) {
      const hx = 4 + ((x * 3 + i * 5 + y) % 7) * 4;
      const hy = 4 + ((y * 5 + i * 3 + x) % 7) * 4;
      ctx.fillRect(sx + hx, sy + hy, 3, 3);
    }
  } else if (level === 1) {
    for (let row = 8; row < TILE; row += 10) ctx.fillRect(sx + 4, sy + row, TILE - 8, 3);
  } else {
    for (let col = 6; col < TILE; col += 10) ctx.fillRect(sx + col, sy + 4, 3, TILE - 8);
  }
}

function drawBasalt(ctx, sx, sy) {
  ctx.fillStyle = COLOR.basalt;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.fillStyle = "#f2f2f2";
  for (let i = 0; i < 4; i++) ctx.fillRect(sx + 6 + i * 8, sy + 8 + (i % 2) * 16, 4, 4);
  ctx.strokeStyle = "#f2f2f2";
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 5, sy + 5, TILE - 10, TILE - 10);
}

function drawNickel(ctx, sx, sy) {
  ctx.fillStyle = COLOR.nickel;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 6, sy + 6);
  ctx.lineTo(sx + TILE - 6, sy + TILE - 6);
  ctx.moveTo(sx + TILE - 6, sy + 6);
  ctx.lineTo(sx + 6, sy + TILE - 6);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(sx + TILE / 2 - 3, sy + 6, 6, 8);
}

function drawMagma(ctx, sx, sy) {
  ctx.fillStyle = COLOR.magma;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.strokeStyle = COLOR.magmaHot;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + 4, sy + 12);
  ctx.lineTo(sx + 12, sy + 8);
  ctx.lineTo(sx + 20, sy + 14);
  ctx.lineTo(sx + 28, sy + 8);
  ctx.lineTo(sx + 36, sy + 12);
  ctx.moveTo(sx + 4, sy + 26);
  ctx.lineTo(sx + 14, sy + 22);
  ctx.lineTo(sx + 24, sy + 28);
  ctx.lineTo(sx + 36, sy + 22);
  ctx.stroke();
}

function drawHard(ctx, sx, sy) {
  ctx.fillStyle = COLOR.hard;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.clip();
  ctx.strokeStyle = COLOR.hardStripe;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -TILE; i <= TILE; i += 10) {
    ctx.moveTo(sx + i, sy + TILE);
    ctx.lineTo(sx + i + TILE, sy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBedrock(ctx, x, y, sx, sy) {
  ctx.fillStyle = COLOR.bedrock;
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, TILE, TILE);
  ctx.clip();
  ctx.strokeStyle = COLOR.hazard;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = -TILE; i <= TILE; i += 14) {
    ctx.moveTo(sx + i, sy + TILE);
    ctx.lineTo(sx + i + TILE, sy);
  }
  ctx.stroke();
  ctx.restore();

  const depth = y - SURFACE_ROW;
  if (x === 0 && depth > 0 && depth % 10 === 0) {
    setFont(ctx, 18, true);
    ctx.fillStyle = COLOR.bedrock;
    ctx.fillRect(sx + 1, sy + 9, TILE - 2, 22);
    ctx.fillStyle = COLOR.hazard;
    ctx.textAlign = "center";
    ctx.fillText(String(depth), sx + TILE / 2, sy + 11);
  }
}

function drawBaseTile(ctx, x, y, sx, sy) {
  ctx.fillStyle = COLOR.base;
  ctx.fillRect(sx, sy, TILE, TILE);
  const door = x === BASE_X1 - 1 && y === SURFACE_ROW;
  if (door) {
    ctx.fillStyle = COLOR.baseDoor;
    ctx.fillRect(sx + 12, sy + 10, 18, TILE - 10);
    ctx.fillStyle = COLOR.window;
    ctx.fillRect(sx + 22, sy + 20, 5, 5);
    return;
  }
  if (y < SURFACE_ROW) {
    ctx.fillStyle = COLOR.window;
    ctx.fillRect(sx + 6, sy + 12, 11, 14);
    ctx.fillRect(sx + 22, sy + 12, 11, 14);
  }
}

function drawPad(ctx, sx, sy) {
  ctx.fillStyle = COLOR.pad;
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.fillStyle = COLOR.padStripe;
  ctx.fillRect(sx, sy + 7, TILE, 5);
  ctx.fillRect(sx, sy + 28, TILE, 5);
}

// A different shape for each element, so an unidentified ore is not color-only.
function drawOreMark(ctx, symbol, sx, sy) {
  const cx = sx + TILE / 2;
  const cy = sy + TILE / 2;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (symbol === "Al") {
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
  } else if (symbol === "Fe") {
    ctx.strokeRect(sx + 6.5, sy + 6.5, TILE - 13, TILE - 13);
  } else if (symbol === "Ca") {
    ctx.moveTo(cx, sy + 6);
    ctx.lineTo(sx + TILE - 7, sy + TILE - 7);
    ctx.lineTo(sx + 7, sy + TILE - 7);
    ctx.closePath();
    ctx.stroke();
  } else if (symbol === "Na") {
    ctx.moveTo(cx, sy + 5);
    ctx.lineTo(sx + TILE - 6, cy);
    ctx.lineTo(cx, sy + TILE - 5);
    ctx.lineTo(sx + 6, cy);
    ctx.closePath();
    ctx.stroke();
  } else if (symbol === "Mg") {
    ctx.moveTo(cx, sy + 6);
    ctx.lineTo(cx, sy + 13);
    ctx.moveTo(cx, sy + TILE - 13);
    ctx.lineTo(cx, sy + TILE - 6);
    ctx.moveTo(sx + 6, cy);
    ctx.lineTo(sx + 13, cy);
    ctx.moveTo(sx + TILE - 13, cy);
    ctx.lineTo(sx + TILE - 6, cy);
    ctx.stroke();
  } else if (symbol === "K") {
    ctx.moveTo(sx + 7, sy + 9);
    ctx.lineTo(sx + TILE - 7, sy + 9);
    ctx.moveTo(sx + 7, sy + TILE - 9);
    ctx.lineTo(sx + TILE - 7, sy + TILE - 9);
    ctx.stroke();
  } else if (symbol === "S") {
    ctx.fillRect(sx + 7, sy + 7, 5, 5);
    ctx.fillRect(sx + TILE - 12, sy + 7, 5, 5);
    ctx.fillRect(sx + 7, sy + TILE - 12, 5, 5);
    ctx.fillRect(sx + TILE - 12, sy + TILE - 12, 5, 5);
  } else if (symbol === "Li") {
    ctx.fillRect(sx + 5, sy + 8, 4, TILE - 16);
    ctx.fillRect(sx + TILE - 9, sy + 8, 4, TILE - 16);
  } else if (symbol === "O") {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      ctx.fillRect(cx + Math.cos(angle) * 14 - 2, cy + Math.sin(angle) * 14 - 2, 4, 4);
    }
  } else if (symbol === "F") {
    ctx.moveTo(sx + 8, sy + TILE - 16);
    ctx.lineTo(cx, sy + TILE - 6);
    ctx.lineTo(sx + TILE - 8, sy + TILE - 16);
    ctx.stroke();
  } else if (symbol === "Zn") {
    ctx.moveTo(sx + 6, sy + 8);
    ctx.lineTo(sx + 13, sy + 15);
    ctx.lineTo(sx + 20, sy + 8);
    ctx.lineTo(sx + 27, sy + 15);
    ctx.lineTo(sx + TILE - 6, sy + 8);
    ctx.stroke();
  } else if (symbol === "Br") {
    ctx.fillRect(sx + 8, sy + TILE - 12, 4, 7);
    ctx.fillRect(sx + 18, sy + TILE - 12, 4, 7);
    ctx.fillRect(sx + 28, sy + TILE - 12, 4, 7);
  } else if (symbol === "Ag") {
    ctx.moveTo(sx + 6, sy + 14);
    ctx.lineTo(sx + 6, sy + 6);
    ctx.lineTo(sx + 14, sy + 6);
    ctx.moveTo(sx + TILE - 14, sy + 6);
    ctx.lineTo(sx + TILE - 6, sy + 6);
    ctx.lineTo(sx + TILE - 6, sy + 14);
    ctx.moveTo(sx + 6, sy + TILE - 14);
    ctx.lineTo(sx + 6, sy + TILE - 6);
    ctx.lineTo(sx + 14, sy + TILE - 6);
    ctx.moveTo(sx + TILE - 14, sy + TILE - 6);
    ctx.lineTo(sx + TILE - 6, sy + TILE - 6);
    ctx.lineTo(sx + TILE - 6, sy + TILE - 14);
    ctx.stroke();
  } else if (symbol === "I") {
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(sx + 6 + i * 6, sy + 6, 3, 3);
      ctx.fillRect(sx + 6 + i * 6, sy + TILE - 9, 3, 3);
    }
  } else if (symbol === "Cl") {
    ctx.moveTo(sx + 7, sy + 7);
    ctx.lineTo(sx + 15, sy + 15);
    ctx.moveTo(sx + TILE - 7, sy + 7);
    ctx.lineTo(sx + TILE - 15, sy + 15);
    ctx.moveTo(sx + 7, sy + TILE - 7);
    ctx.lineTo(sx + 15, sy + TILE - 15);
    ctx.moveTo(sx + TILE - 7, sy + TILE - 7);
    ctx.lineTo(sx + TILE - 15, sy + TILE - 15);
    ctx.stroke();
  } else if (symbol === "Si") {
    ctx.moveTo(cx, sy + 5);
    ctx.lineTo(sx + TILE - 7, sy + 13);
    ctx.lineTo(sx + TILE - 7, sy + TILE - 13);
    ctx.lineTo(cx, sy + TILE - 5);
    ctx.lineTo(sx + 7, sy + TILE - 13);
    ctx.lineTo(sx + 7, sy + 13);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawOre(ctx, tile, sx, sy, known) {
  const style = ORE_STYLE[tile.el] || { fill: "#888888", ink: "#000000" };
  ctx.fillStyle = style.fill;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.strokeStyle = style.ink;
  ctx.fillStyle = style.ink;
  drawOreMark(ctx, tile.el, sx, sy);
  ctx.fillStyle = style.ink;
  ctx.font = "bold 18px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(known ? tile.el : "?", sx + TILE / 2, sy + TILE / 2 + 1);
}

function drawCracks(ctx, sx, sy, progress, ink) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (progress > 0.12) {
    ctx.moveTo(sx + 10, sy + 8);
    ctx.lineTo(sx + 22, sy + 20);
  }
  if (progress > 0.4) {
    ctx.moveTo(sx + 28, sy + 10);
    ctx.lineTo(sx + 16, sy + 30);
  }
  if (progress > 0.7) {
    ctx.moveTo(sx + 8, sy + 26);
    ctx.lineTo(sx + 32, sy + 18);
  }
  ctx.stroke();
}

function crackInk(tile) {
  if (tile.t === "hard") return "#ffffff";
  if (tile.t === "ore") {
    const style = ORE_STYLE[tile.el];
    return style && style.ink === "#ffffff" ? "#ffffff" : "#111111";
  }
  return "#111111";
}

function drawTiles(ctx, state, camX, camY, viewW, viewH) {
  const x0 = clamp(Math.floor(camX / TILE) - 1, 0, MAP_W - 1);
  const x1 = clamp(Math.floor((camX + viewW) / TILE) + 1, 0, MAP_W - 1);
  const y0 = clamp(Math.floor(camY / TILE) - 1, 0, MAP_H - 1);
  const y1 = clamp(Math.floor((camY + viewH) / TILE) + 1, 0, MAP_H - 1);
  const tiles = state.world.tiles;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const tile = tiles[y][x];
      if (tile.t === "empty") continue;
      const sx = x * TILE - camX;
      const sy = y * TILE - camY;
      if (tile.t === "dirt") drawDirt(ctx, x, y, sx, sy, tile.tier || 0);
      else if (tile.t === "hard") drawHard(ctx, sx, sy);
      else if (tile.t === "basalt") drawBasalt(ctx, sx, sy);
      else if (tile.t === "nickel") drawNickel(ctx, sx, sy);
      else if (tile.t === "magma") drawMagma(ctx, sx, sy);
      else if (tile.t === "bedrock") drawBedrock(ctx, x, y, sx, sy);
      else if (tile.t === "base") drawBaseTile(ctx, x, y, sx, sy);
      else if (tile.t === "pad") drawPad(ctx, sx, sy);
      else if (tile.t === "ore") {
        drawOre(ctx, tile, sx, sy, !!(state.discovered && state.discovered[tile.el]));
      }
      if (state.dig && state.dig.tx === x && state.dig.ty === y && state.dig.p > 0) {
        drawCracks(ctx, sx, sy, state.dig.p, crackInk(tile));
      }
    }
  }
}

function drawLabels(ctx, camX, camY) {
  const bx = ((BASE_X0 + BASE_X1) / 2) * TILE - camX;
  const by = ((BASE_Y0 + SURFACE_ROW) / 2) * TILE - camY;
  setFont(ctx, 18, true);
  ctx.fillStyle = COLOR.text;
  ctx.textAlign = "center";
  ctx.fillText("BASE", Math.round(bx), Math.round(by - 9));

  const antennaX = Math.round(bx);
  const roofY = BASE_Y0 * TILE - camY;
  ctx.strokeStyle = COLOR.star;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(antennaX, roofY);
  ctx.lineTo(antennaX, roofY - 18);
  ctx.stroke();
  ctx.fillStyle = COLOR.flame;
  ctx.beginPath();
  ctx.arc(antennaX, roofY - 22, 4, 0, Math.PI * 2);
  ctx.fill();

  const px = (PAD_X0 + 2) * TILE - camX;
  const py = (SURFACE_ROW + 0.5) * TILE - camY;
  const labelW = 52;
  const labelH = 22;
  ctx.fillStyle = COLOR.pad;
  ctx.fillRect(px - labelW / 2, py - labelH / 2, labelW, labelH);
  setFont(ctx, 16, true);
  ctx.fillStyle = COLOR.ink;
  ctx.textAlign = "center";
  ctx.fillText("PAD", Math.round(px), Math.round(py - 8));
}

function moteColor(mote) {
  if (mote.kind === "ore") {
    const style = ORE_STYLE[mote.el];
    return style ? style.fill : "#ffffff";
  }
  if (mote.kind === "hard") return "#d0d0d0";
  if (mote.kind === "basalt") return COLOR.basalt;
  if (mote.kind === "nickel") return COLOR.nickel;
  if (mote.kind === "magma") return COLOR.magma;
  if (mote.kind === "dirt" && mote.tier === 1) return COLOR.rockMid;
  if (mote.kind === "dirt" && mote.tier === 2) return COLOR.rockDeep;
  return "#8d8d8d";
}

function drawParticles(ctx, state, camX, camY) {
  for (let i = 0; i < state.particles.length; i++) {
    const mote = state.particles[i];
    ctx.globalAlpha = Math.max(0, mote.ttl / mote.max);
    ctx.fillStyle = moteColor(mote);
    ctx.fillRect(Math.round(mote.x - camX), Math.round(mote.y - camY), 4, 4);
  }
  ctx.globalAlpha = 1;
}

function drawPod(ctx, state, camX, camY) {
  const p = state.player;
  const x = Math.round(p.x - camX);
  const y = Math.round(p.y - camY);
  const bite = state.dig && extraMotion() ? Math.sin(state.time * 36) * 2 : 0;

  if (state.thrusting && state.status === "playing") {
    const flicker = extraMotion() ? 8 + Math.sin(state.time * 42) * 4 : 10;
    ctx.fillStyle = COLOR.flame;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 14);
    ctx.lineTo(x + 6, y + 14);
    ctx.lineTo(x, y + 16 + flicker);
    ctx.fill();
    ctx.fillStyle = COLOR.flameHot;
    ctx.beginPath();
    ctx.moveTo(x - 3, y + 14);
    ctx.lineTo(x + 3, y + 14);
    ctx.lineTo(x, y + 14 + flicker * 0.6);
    ctx.fill();
  }

  if (state.onGround) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#000000";
    ctx.fillRect(x - 8, y + 14, 16, 4);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = COLOR.pod;
  ctx.fillRect(x - 9, y - 12, 18, 26);
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 9, y - 12, 18, 26);
  ctx.fillStyle = COLOR.window;
  ctx.fillRect(x - 9, y + 6, 18, 4);
  ctx.beginPath();
  ctx.arc(x, y - 3, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR.pod;
  ctx.beginPath();
  ctx.arc(x + 1, y - 3, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLOR.ink;
  ctx.beginPath();
  if (state.drill === "left") {
    ctx.moveTo(x - 10, y - 6);
    ctx.lineTo(x - 10, y + 8);
    ctx.lineTo(x - 20 - bite, y + 1);
  } else if (state.drill === "right") {
    ctx.moveTo(x + 10, y - 6);
    ctx.lineTo(x + 10, y + 8);
    ctx.lineTo(x + 20 + bite, y + 1);
  } else {
    ctx.moveTo(x - 6, y + 14);
    ctx.lineTo(x + 6, y + 14);
    ctx.lineTo(x, y + 24 + bite);
  }
  ctx.fill();
}

function drawToast(ctx, state, viewW, viewH) {
  if (state.status === "stranded" || state.messageT <= 0 || !state.message) return;
  const strong =
    state.message.indexOf("Element identified") === 0 ||
    state.message.indexOf("New compound discovered") === 0 ||
    state.message.indexOf("Delivered") === 0 ||
    state.message.indexOf("Silicate block") === 0;
  const size = strong ? TOAST_FONT_STRONG : TOAST_FONT;
  const width = Math.min(viewW - 24, Math.ceil(chemWidth(ctx, state.message, size) + 36));
  const height = size + 28;
  const bx = Math.round((viewW - width) / 2);
  const by = 16;
  ctx.fillStyle = "#07090e";
  ctx.fillRect(bx, by, width, height);
  ctx.strokeStyle = COLOR.hudLine;
  ctx.lineWidth = 3;
  ctx.strokeRect(bx + 1.5, by + 1.5, width - 3, height - 3);
  drawRich(ctx, Math.round(viewW / 2), by + 12, state.message, size, "#ffffff", "center");
  if (state.burstT > 0) drawBurst(ctx, state, bx, by, width, height);
}

const BURST_COLORS = ["#E69F00", "#56B4E9", "#009E73", "#F0E442", "#0072B2", "#D55E00", "#CC79A7"];

function drawBurst(ctx, state, bx, by, width, height) {
  const cx = bx + width / 2;
  const cy = by + height / 2;
  if (!extraMotion()) {
    ctx.strokeStyle = COLOR.hudLine;
    ctx.lineWidth = 4;
    ctx.strokeRect(bx - 8, by - 8, width + 16, height + 16);
    return;
  }
  const t = 1 - state.burstT / 0.75;
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const ang = (Math.PI * 2 * i) / 16;
    const reach = 16 + t * 64;
    const x2 = cx + Math.cos(ang) * reach;
    const y2 = cy + Math.sin(ang) * reach * 0.72;
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = BURST_COLORS[i % BURST_COLORS.length];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 10);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = BURST_COLORS[i % BURST_COLORS.length];
    ctx.fillRect(x2 - 3, y2 - 3, 6, 6);
  }
  ctx.restore();
}

function drawStranded(ctx, viewW, viewH) {
  ctx.fillStyle = "rgba(12, 18, 32, 0.78)";
  ctx.fillRect(0, 0, viewW, viewH);
  const cw = Math.min(480, viewW - 32);
  const ch = 220;
  const x = Math.round((viewW - cw) / 2);
  const y = Math.round((viewH - ch) / 2);
  ctx.fillStyle = COLOR.hud;
  ctx.fillRect(x, y, cw, ch);
  ctx.fillStyle = COLOR.hudLine;
  ctx.fillRect(x, y, cw, 8);
  ctx.fillStyle = COLOR.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = "bold 40px " + FONT;
  ctx.fillText("Stranded", viewW / 2, y + 40);
  ctx.font = "18px " + FONT;
  ctx.fillText("The pod is out of fuel.", viewW / 2, y + 108);
  ctx.fillText("Press R to restart the run.", viewW / 2, y + 142);
}

function drawMeter(ctx, x, y, w, ratio, fill) {
  ctx.fillStyle = "#2a2a2a";
  ctx.fillRect(x, y, w, 22);
  const span = Math.round(w * clamp(ratio, 0, 1));
  if (span > 0) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, span, 22);
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, 20);
}

function drawKmolBlock(ctx, symbol, x, y, size, known) {
  const style = ORE_STYLE[symbol] || { fill: "#888888", ink: "#000000" };
  ctx.fillStyle = known ? style.fill : "#555555";
  ctx.fillRect(x, y, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(size / TILE, size / TILE);
  ctx.strokeStyle = known ? style.ink : "#ffffff";
  ctx.fillStyle = known ? style.ink : "#ffffff";
  ctx.lineWidth = 2;
  if (known) drawOreMark(ctx, symbol, 0, 0);
  ctx.restore();
  ctx.fillStyle = known ? style.ink : "#ffffff";
  ctx.font = "bold " + Math.max(9, Math.floor(size * 0.42)) + "px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(known ? symbol : "?", x + size / 2, y + size / 2 + 0.5);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
}

function drawKmolGrid(ctx, x, y, w, counts, capacity, discovered, maxY) {
  const blocks = groupedBlocks(counts || {}).map(function (symbol) {
    return { kind: "el", symbol: symbol };
  });
  return drawSlotGrid(ctx, x, y, w, blocks, capacity, discovered, maxY);
}

function drawHalfMark(ctx, symbol, x, y, size, known) {
  if (!known) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(size / TILE, size / TILE);
  const style = ORE_STYLE[symbol] || { fill: "#888888", ink: "#000000" };
  ctx.strokeStyle = style.ink;
  ctx.fillStyle = style.ink;
  ctx.lineWidth = 2;
  drawOreMark(ctx, symbol, 0, 0);
  ctx.restore();
}

function drawCompoundBlock(ctx, block, x, y, size) {
  const left = ORE_STYLE[block.cation] || { fill: "#888888", ink: "#000000" };
  const right = ORE_STYLE[block.anion] || { fill: "#888888", ink: "#000000" };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.fillStyle = left.fill;
  ctx.fillRect(x, y, size / 2, size);
  ctx.fillStyle = right.fill;
  ctx.fillRect(x + size / 2, y, size / 2, size);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size / 2, size);
  ctx.clip();
  drawHalfMark(ctx, block.cation, x, y, size, true);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + size / 2, y, size / 2, size);
  ctx.clip();
  drawHalfMark(ctx, block.anion, x, y, size, true);
  ctx.restore();

  const formula = block.formula;
  let font = Math.max(9, Math.floor(size * 0.38));
  let width = chemWidth(ctx, formula, font);
  while (font > 8 && width > size - 4) {
    font -= 1;
    width = chemWidth(ctx, formula, font);
  }
  const pillW = Math.min(size - 2, Math.ceil(width + 6));
  const pillH = Math.max(11, font + 4);
  const px = x + (size - pillW) / 2;
  const py = y + (size - pillH) / 2;
  ctx.fillStyle = "#07090e";
  ctx.fillRect(px, py, pillW, pillH);
  ctx.strokeStyle = block.mislabeled ? "#F0E442" : "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, pillW - 1, pillH - 1);
  drawRich(ctx, x + size / 2, py + 1, formula, font, "#ffffff", "center");
  ctx.strokeStyle = block.mislabeled ? "#F0E442" : "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
}

function drawSlotGrid(ctx, x, y, w, blocks, capacity, discovered, maxY, maxSize) {
  const gap = 2;
  const capSize = maxSize || 22;
  const size = Math.max(16, Math.min(capSize, Math.floor((w + gap) / Math.max(10, Math.ceil(capacity / 4))) - gap));
  const cols = Math.max(1, Math.floor((w + gap) / (size + gap)));
  const rows = Math.ceil(capacity / cols);
  for (let i = 0; i < capacity; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const bx = x + col * (size + gap);
    const by = y + row * (size + gap);
    if (by + size > maxY) break;
    if (i < blocks.length) {
      const block = blocks[i];
      if (block.kind === "compound") drawCompoundBlock(ctx, block, bx, by, size);
      else drawKmolBlock(ctx, block.symbol, bx, by, size, !!(discovered && discovered[block.symbol]));
    } else {
      ctx.fillStyle = "#1c1f28";
      ctx.fillRect(bx, by, size, size);
      ctx.strokeStyle = "#6a6a6a";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, size - 1, size - 1);
    }
  }
  return y + rows * (size + gap);
}

function drawStorageGrid(ctx, state, x, y, w, maxY) {
  return drawSlotGrid(ctx, x, y, w, storageBlocks(state), BASE_HOLD_KMOL, state.discovered, maxY, 28);
}

function drawHud(ctx, state, viewW, cssH, hudW) {
  ctx.fillStyle = COLOR.hud;
  ctx.fillRect(viewW, 0, hudW, cssH);
  ctx.fillStyle = COLOR.hudLine;
  ctx.fillRect(viewW, 0, 6, cssH);

  const left = viewW + 18;
  const inner = hudW - 36;
  let y = 18;

  setFont(ctx, HUD_TITLE, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(GAME_TITLE, left, y);
  y += HUD_TITLE + 8;

  setFont(ctx, HUD_FONT, false);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Map seed " + state.world.seed, left, y);
  y += HUD_LINE;

  const hints = ["Arrows or WASD. Up thrusts.", "D deposit. M market. B bench.", "T table. C map."];
  const hintTop = cssH - 12 - hints.length * HUD_LINE;

  const fuelN = state.fuel <= 0 ? 0 : Math.ceil(state.fuel - 1e-6);
  const low = state.status === "playing" && state.fuel <= 25;
  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Fuel  " + fuelN + " / " + state.maxFuel, left, y);
  if (low) {
    const labelW = ctx.measureText("Fuel  " + fuelN + " / " + state.maxFuel).width;
    ctx.fillStyle = COLOR.fuelMid;
    ctx.fillText("Low", left + labelW + 12, y);
  }
  y += HUD_LINE - 6;
  const fuelRatio = clamp(state.fuel / state.maxFuel, 0, 1);
  const fuelColor = fuelRatio > 0.5 ? COLOR.fuelOk : fuelRatio > 0.25 ? COLOR.fuelMid : COLOR.fuelLow;
  drawMeter(ctx, left, y, inner, fuelRatio, fuelColor);
  y += 28;
  const shieldMax = state.shieldMax || 0;
  const shieldN = Math.max(0, Math.round(state.shield || 0));
  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Shield " + shieldN + " / " + shieldMax, left, y);
  y += HUD_LINE - 6;
  drawMeter(ctx, left, y, inner, shieldMax ? shieldN / shieldMax : 0, COLOR.shield);
  y += 28;
  const hullN = Math.max(0, Math.round(state.hull || 0));
  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Hull: " + hullN + " / " + 100, left, y);
  y += HUD_LINE - 6;
  drawMeter(ctx, left, y, inner, hullN / 100, COLOR.hull);
  y += 28;

  const used = totalCount(state.cargo);
  const capacity = state.holdCapacity || holdCapacity(state);
  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText("Hold " + used + " / " + capacity + " kmol", left, y);
  y += HUD_LINE - 4;
  y = drawKmolGrid(ctx, left, y, inner, state.cargo, capacity, state.discovered, hintTop - 120);
  y += 6;
  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Crude silicate: " + (state.silicate || 0).toFixed(2) + " kmol", left, y);
  y += HUD_LINE - 2;
  ctx.fillText("Base Storage " + baseUsed(state) + " / " + BASE_HOLD_KMOL + " kmol", left, y);
  y += HUD_LINE;

  const baseMax = state.baseEnergyMax || 1;
  const baseN = Math.max(0, Math.min(baseMax, Math.floor(state.baseEnergy + 1e-4)));
  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Base energy: " + baseN + " / " + baseMax, left, y);
  y += HUD_LINE - 6;
  drawMeter(ctx, left, y, inner, state.baseEnergy / baseMax, COLOR.energy);
  y += 28;

  setFont(ctx, HUD_FONT, true);
  ctx.fillStyle = "#ffffff";
  const solar = typeof state.solarRate === "number" ? state.solarRate : SOLAR_RATE;
  ctx.fillText("Solar +" + formatRate(solar) + "/s", left, y);
  y += HUD_LINE - 2;
  ctx.fillText("Credits: " + state.credits, left, y);
  y += HUD_LINE - 2;
  ctx.fillText("Depth  " + state.depth + " m", left, y);
  y += HUD_LINE;

  let cy = hintTop;
  for (let i = 0; i < hints.length; i++) {
    setFont(ctx, HUD_FONT, true);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.fillText(hints[i], left, cy);
    cy += HUD_LINE;
  }
}

export function draw(ctx, cssW, cssH, dpr, state) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  const hudW = clamp(Math.floor(cssW * 0.32), 280, 360);
  const viewW = Math.max(160, cssW - hudW);
  const viewH = cssH;
  const worldW = MAP_W * TILE;
  const worldH = MAP_H * TILE;
  const p = state.player;

  let camX = worldW <= viewW ? -((viewW - worldW) / 2) : clamp(p.x - viewW / 2, 0, worldW - viewW);
  let camY =
    worldH <= viewH ? -((viewH - worldH) / 2) : clamp(p.y - viewH * 0.38, 0, worldH - viewH);
  camX = Math.round(camX);
  camY = Math.round(camY);

  ctx.fillStyle = COLOR.sky;
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, viewW, viewH);
  ctx.clip();
  drawStars(ctx, camX, camY);
  ctx.fillStyle = COLOR.void;
  ctx.fillRect(-camX, SURFACE_ROW * TILE - camY, worldW, worldH - SURFACE_ROW * TILE);
  drawTiles(ctx, state, camX, camY, viewW, viewH);
  drawLabels(ctx, camX, camY);
  drawParticles(ctx, state, camX, camY);
  drawPod(ctx, state, camX, camY);
  if (state.shieldFlash > 0) {
    const p = state.player;
    ctx.globalAlpha = Math.min(0.7, state.shieldFlash * 2);
    ctx.fillStyle = COLOR.shield;
    ctx.fillRect(p.x - camX - 18, p.y - camY - 20, 36, 40);
    ctx.globalAlpha = 1;
  }
  if (state.flash > 0) {
    const p = state.player;
    ctx.globalAlpha = Math.min(0.7, state.flash * 2);
    ctx.fillStyle = "#D55E00";
    ctx.fillRect(p.x - camX - 16, p.y - camY - 18, 32, 36);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < (state.floaters || []).length; i++) {
    const mote = state.floaters[i];
    setFont(ctx, 20, true);
    ctx.fillStyle = mote.kind === "shield" ? COLOR.shield : "#D55E00";
    ctx.textAlign = "center";
    ctx.fillText("-" + mote.n, mote.x - camX, mote.y - camY);
  }
  drawToast(ctx, state, viewW, viewH);
  if (state.status === "stranded") drawStranded(ctx, viewW, viewH);
  ctx.restore();

  drawHud(ctx, state, viewW, cssH, hudW);
  if (
    state.docked &&
    !state.marketOpen &&
    !state.benchOpen &&
    !state.tableOpen &&
    !state.mapOpen
  ) {
    const hints = [];
    if (undeposited(state)) hints.push("Press D to deposit haul");
    if (holdCanBench(state)) hints.push("Press B to make compounds");
    if (hints.length) drawPadHint(ctx, viewW, viewH, hints.join("   "));
  }
  if (state.marketOpen) drawMarket(ctx, cssW, cssH, state);
  if (state.benchOpen) drawBench(ctx, cssW, cssH, state);
  if (state.tableOpen) drawTable(ctx, cssW, cssH, state);
  if (state.mapOpen) drawCompoundMap(ctx, cssW, cssH, state);
}

function drawMarket(ctx, cssW, cssH, state) {
  ctx.fillStyle = "rgba(12, 18, 32, 0.78)";
  ctx.fillRect(0, 0, cssW, cssH);

  const rows = marketRows(state);
  const margin = 16;
  const panelW = Math.min(1200, Math.max(320, cssW - margin * 2));
  const panelH = cssH - margin * 2;
  const x = Math.round((cssW - panelW) / 2);
  const y = Math.round((cssH - panelH) / 2);

  ctx.fillStyle = COLOR.hud;
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = COLOR.hudLine;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 2, y + 2, panelW - 4, panelH - 4);

  let ty = y + 14;
  setFont(ctx, MARKET_TITLE, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText("Base market", x + 24, ty);
  ty += MARKET_TITLE + 6;
  setFont(ctx, MARKET_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Credits: " + state.credits, x + 24, ty);
  ty += MARKET_LINE - 4;

  const note = state.marketNote || "Deposit ore, sell from Base Storage, or buy an upgrade.";
  const warning = note === "Not enough credits" || note.indexOf("Erase") === 0;
  if (warning) {
    ctx.fillStyle = COLOR.hudLine;
    ctx.fillRect(x + 16, ty - 4, panelW - 32, MARKET_LINE);
    ctx.fillStyle = "#111111";
  } else {
    ctx.fillStyle = "#ffffff";
  }
  setFont(ctx, MARKET_FONT, true);
  ctx.fillText(note, x + 24, ty);
  ty += MARKET_LINE;

  const storeUsed = baseUsed(state);
  setFont(ctx, 20, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Base Storage " + storeUsed + " / " + BASE_HOLD_KMOL + " kmol", x + 24, ty);
  ty += 24;
  const storeBottom = drawStorageGrid(ctx, state, x + 24, ty, panelW - 48, ty + 110);
  ty = Math.min(storeBottom, ty + 110) + 6;

  const smelter = state.smelter || emptySmelter();
  setFont(ctx, 20, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Smelter", x + 24, ty);
  ty += 24;
  setFont(ctx, 20, true);
  ctx.fillText(
    "Crude silicate: " + (smelter.crude || 0).toFixed(2) + " kmol.  4 crude silicate → 1 Si + 2 O",
    x + 24,
    ty
  );
  ty += 24;
  ctx.fillText("Status: " + smelterStatus(state), x + 24, ty);
  ty += 24;
  const batchRatio = (smelter.crude || 0) >= SMELTER_BATCH ? (smelter.t || 0) / SMELTER_TIME : 0;
  drawMeter(ctx, x + 24, ty, Math.min(280, panelW - 48), batchRatio, COLOR.energy);
  ty += 28;
  setFont(ctx, 20, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(
    "Output tray: " + (smelter.si || 0) + " Si, " + (smelter.o || 0) + " O. Collect moves them to Base Storage.",
    x + 24,
    ty
  );
  ty += 28;

  const footer = "Up or Down to move. D deposits. Enter chooses. Click a row. Esc closes.";
  const listBottom = y + panelH - 20 - MARKET_LINE;
  setFont(ctx, MARKET_FONT, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(footer, x + 24, listBottom + 4);

  const listTop = ty;
  const room = Math.max(1, Math.floor((listBottom - listTop) / MARKET_LINE));
  let start = 0;
  if (rows.length > room) {
    start = state.marketCursor - Math.floor(room / 2);
    if (start < 0) start = 0;
    if (start > rows.length - room) start = rows.length - room;
  }
  const maxText = panelW - 48;
  const hits = [];
  for (let i = start; i < rows.length && i < start + room; i++) {
    const selected = i === state.marketCursor;
    const ry = listTop + (i - start) * MARKET_LINE;
    hits.push({ index: i, x: x + 16, y: ry - 2, w: panelW - 32, h: MARKET_LINE - 2 });
    const label = selected ? "Selected. " + rows[i].label : rows[i].label;
    if (selected) {
      ctx.fillStyle = COLOR.hudLine;
      ctx.fillRect(x + 16, ry - 2, panelW - 32, MARKET_LINE - 2);
      ctx.fillStyle = "#111111";
    } else {
      ctx.fillStyle = "#ffffff";
    }
    let size = MARKET_FONT;
    while (size > 20 && chemWidth(ctx, label, size) > maxText) size -= 1;
    const ink = selected ? "#111111" : "#ffffff";
    drawRich(ctx, x + 24, ry, label, size, ink, "left");
  }
  state.marketHits = hits;
}

function drawBenchTabs(ctx, state, x, y, hits) {
  const labels = ["New Compound", "Known Recipes"];
  let tx = x;
  for (let i = 0; i < labels.length; i++) {
    setFont(ctx, 20, true);
    const w = ctx.measureText(labels[i]).width + 28;
    const selected = (state.benchTab || 0) === i;
    ctx.fillStyle = selected ? COLOR.hudLine : "#2a2a2a";
    ctx.fillRect(tx, y, w, 32);
    ctx.fillStyle = selected ? "#111111" : "#ffffff";
    ctx.fillText(labels[i], tx + 14, y + 6);
    hits.push({ kind: "tab", tab: i, x: tx, y: y, w: w, h: 32 });
    tx += w + 8;
  }
}

function drawRecipeTab(ctx, state, x, y, panelW, panelH, hits) {
  const recipes = knownRecipes(state);
  const listW = Math.min(280, panelW * 0.32);
  if (!recipes.length) {
    setFont(ctx, 20, true);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Build and name a compound on the New Compound tab to unlock its recipe here.", x, y);
    return y + 36;
  }
  const rowH = 30;
  const room = Math.max(1, Math.floor((panelH - 220) / rowH));
  let start = 0;
  if (recipes.length > room) {
    start = (state.recipeCursor || 0) - Math.floor(room / 2);
    if (start < 0) start = 0;
    if (start > recipes.length - room) start = recipes.length - room;
  }
  for (let i = start; i < recipes.length && i < start + room; i++) {
    const selected = i === (state.recipeCursor || 0);
    const ry = y + (i - start) * rowH;
    hits.push({ kind: "recipe", index: i, x: x - 8, y: ry - 2, w: listW, h: rowH - 2 });
    if (selected) {
      ctx.fillStyle = COLOR.hudLine;
      ctx.fillRect(x - 8, ry - 2, listW, rowH - 2);
    }
    drawRich(ctx, x, ry, recipes[i].formula, 20, selected ? "#111111" : "#ffffff", "left");
  }

  const compound = selectedRecipe(state);
  const cardX = x + listW + 16;
  let cy = y;
  if (compound) {
    drawRich(ctx, cardX, cy, compound.formula, 28, "#ffffff", "left");
    cy += 36;
    setFont(ctx, 20, true);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(displayName(compound.name), cardX, cy);
    cy += 28;
    drawRich(ctx, cardX, cy, recipeLine(compound), 20, "#ffffff", "left");
    cy += 30;
    const bag = state.baseHold || {};
    const symbols = Object.keys(compound.atoms);
    for (let i = 0; i < symbols.length; i++) {
      const symbol = symbols[i];
      ctx.fillText(symbol + " in Base Storage: " + (bag[symbol] || 0) + " kmol", cardX, cy);
      cy += 26;
    }
    const max = recipeMax(state, compound);
    ctx.fillText("Max batch: " + max, cardX, cy);
    cy += 34;
    const labels = ["Make 1", "Make 5", max > 0 ? "Make Max (" + max + ")" : "Make Max"];
    const enabled = [max >= 1, max >= 5, max >= 1];
    let bx = cardX;
    for (let i = 0; i < labels.length; i++) {
      setFont(ctx, 20, true);
      const bw = Math.max(110, ctx.measureText(labels[i]).width + 24);
      const selected = (state.recipeAction || 0) === i;
      const on = enabled[i];
      ctx.fillStyle = !on ? "#3a3a3a" : selected ? COLOR.hudLine : "#1c1f28";
      ctx.fillRect(bx, cy, bw, 34);
      ctx.strokeStyle = selected ? COLOR.hudLine : "#888888";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, cy + 1, bw - 2, 32);
      ctx.fillStyle = !on ? "#aaaaaa" : selected ? "#111111" : "#ffffff";
      ctx.fillText(labels[i], bx + 12, cy + 7);
      hits.push({ kind: "action", action: i, x: bx, y: cy, w: bw, h: 34 });
      bx += bw + 10;
    }
    cy += 42;
  }
  return Math.max(y + Math.min(recipes.length, room) * rowH, cy);
}

function drawBench(ctx, cssW, cssH, state) {
  ctx.fillStyle = "rgba(12, 18, 32, 0.78)";
  ctx.fillRect(0, 0, cssW, cssH);
  const margin = 16;
  const panelW = Math.min(1200, Math.max(320, cssW - margin * 2));
  const panelH = cssH - margin * 2;
  const lines = benchLines(state);
  const x = Math.round((cssW - panelW) / 2);
  const y = Math.round((cssH - panelH) / 2);
  const hits = [];
  ctx.fillStyle = COLOR.hud;
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = COLOR.hudLine;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 2, y + 2, panelW - 4, panelH - 4);

  let ty = y + 14;
  setFont(ctx, MARKET_TITLE, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText("R&D bench", x + 24, ty);
  ty += MARKET_TITLE + 8;
  drawBenchTabs(ctx, state, x + 24, ty, hits);
  ty += 40;

  if (state.benchNote) {
    ctx.fillStyle = COLOR.hudLine;
    ctx.fillRect(x + 16, ty - 4, Math.min(640, panelW - 32), MARKET_LINE);
    drawRich(ctx, x + 24, ty, state.benchNote, MARKET_FONT, "#111111", "left");
    ty += MARKET_LINE;
  }

  if ((state.benchTab || 0) === 1) {
    ty = drawRecipeTab(ctx, state, x + 24, ty + 4, panelW, panelH, hits) + 8;
  } else {
    const chargeInk = "#ffffff";
    drawRich(ctx, x + 24, ty, chargeSummary(state), MARKET_FONT, chargeInk, "left");
    ty += MARKET_LINE + 6;
    const textW = Math.min(520, panelW - 48);
    const lineTop = ty;
    for (let i = 0; i < lines.length; i++) {
      const selected = i === state.benchRow;
      const label = selected ? "Selected. " + lines[i] : lines[i];
      if (selected) {
        ctx.fillStyle = COLOR.hudLine;
        ctx.fillRect(x + 16, ty - 2, textW, MARKET_LINE - 2);
      }
      const ink = selected ? "#111111" : "#ffffff";
      drawRich(ctx, x + 24, ty, label, MARKET_FONT, ink, "left");
      ty += MARKET_LINE;
    }
    const bondH = Math.max(80, ty - lineTop);
    drawBonds(ctx, state, x + textW + 36, lineTop - 8, panelW - textW - 60, bondH);
    ty += 4;
  }

  setFont(ctx, 20, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Base Storage " + baseUsed(state) + " / " + BASE_HOLD_KMOL + " kmol", x + 24, ty);
  ty += 24;
  const storeMax = y + panelH - 56;
  drawStorageGrid(ctx, state, x + 24, ty, panelW - 48, storeMax);

  setFont(ctx, MARKET_FONT, true);
  ctx.fillStyle = "#ffffff";
  if ((state.benchTab || 0) === 1) {
    ctx.fillText("Tab or 1/2 switches tabs. Up or Down picks a recipe. Left or Right picks an action.", x + 24, y + panelH - 48);
    ctx.fillText("Enter crafts. Esc closes.", x + 24, y + panelH - 24);
  } else {
    ctx.fillText("Tab or 1/2 switches tabs. Up or Down moves. Left or Right changes the ion or count.", x + 24, y + panelH - 48);
    ctx.fillText("Type the name, then Enter. Esc closes.", x + 24, y + panelH - 24);
  }
  state.benchHits = hits;
}

function drawPadHint(ctx, viewW, viewH, text) {
  setFont(ctx, 20, true);
  const width = ctx.measureText(text).width + 28;
  const x = Math.round((viewW - width) / 2);
  const y = viewH - 56;
  ctx.fillStyle = "#07090e";
  ctx.fillRect(x, y, width, 36);
  ctx.strokeStyle = COLOR.hudLine;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, width - 3, 33);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(text, x + 14, y + 8);
}

function drawBonds(ctx, state, x, y, w, h) {
  const diagram = benchDiagram(state);
  if (!diagram || w < 80 || h < 80) return;
  const n = Math.max(diagram.left.count, diagram.right.count, 1);
  const gap = Math.max(40, Math.min(92, (h - 36) / n));
  const radius = Math.max(16, Math.min(28, gap * 0.32));
  const leftX = x + 70;
  const rightX = x + w - 70;
  const leftUnits = placeUnits(leftX, y + 8, diagram.left.count, gap);
  const rightUnits = placeUnits(rightX, y + 8, diagram.right.count, gap);
  const holes = [];
  const dots = [];
  gatherMarks(holes, dots, leftUnits, diagram.left.charge, 1, radius);
  gatherMarks(holes, dots, rightUnits, diagram.right.charge, -1, radius);
  const pairs = Math.min(holes.length, dots.length);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  for (let i = 0; i < pairs; i++) {
    ctx.beginPath();
    ctx.moveTo(holes[i].x, holes[i].y);
    ctx.lineTo(dots[i].x, dots[i].y);
    ctx.stroke();
  }
  drawUnits(ctx, leftUnits, diagram.left, radius, true);
  drawUnits(ctx, rightUnits, diagram.right, radius, false);
  drawMarkList(ctx, holes, false);
  drawMarkList(ctx, dots, true);
  setFont(ctx, 20, true);
  ctx.textAlign = "left";
  ctx.fillStyle = diagram.note === "Balanced" ? "#111111" : "#ffffff";
  if (diagram.note === "Balanced") {
    const label = "Balanced";
    const bw = ctx.measureText(label).width + 20;
    ctx.fillStyle = COLOR.hudLine;
    ctx.fillRect(x, y + h - 32, bw, 28);
    ctx.fillStyle = "#111111";
    ctx.fillText(label, x + 10, y + h - 28);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillText(diagram.note, x, y + h - 28);
  }
}

function placeUnits(cx, top, count, gap) {
  const units = [];
  for (let i = 0; i < count; i++) units.push({ x: cx, y: top + i * gap + gap * 0.45 });
  return units;
}

function gatherMarks(holes, dots, units, charge, side, radius) {
  const count = Math.abs(charge);
  const list = charge > 0 ? holes : dots;
  for (let u = 0; u < units.length; u++) {
    for (let i = 0; i < count; i++) {
      const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 16;
      list.push({
        x: units[u].x + side * (radius + 10),
        y: units[u].y + spread,
      });
    }
  }
}

function drawUnits(ctx, units, ion, radius, cation) {
  for (let i = 0; i < units.length; i++) {
    ctx.beginPath();
    ctx.fillStyle = cation ? "#0072B2" : "#E69F00";
    ctx.arc(units[i].x, units[i].y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    setFont(ctx, radius > 22 ? 18 : 14, true);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = cation ? "#ffffff" : "#111111";
    ctx.fillText(ion.symbol, units[i].x, units[i].y);
    ctx.textBaseline = "top";
  }
}

function drawMarkList(ctx, marks, filled) {
  for (let i = 0; i < marks.length; i++) {
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#F0E442";
    ctx.fillStyle = "#F0E442";
    ctx.arc(marks[i].x, marks[i].y, 5, 0, Math.PI * 2);
    if (filled) ctx.fill();
    else ctx.stroke();
  }
}

function drawCompoundMap(ctx, cssW, cssH, state) {
  const layout = layoutMap(cssW, cssH);
  state.mapCells = layout.cells;
  ctx.fillStyle = "#0c1220";
  ctx.fillRect(0, 0, cssW, cssH);
  setFont(ctx, 22, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText("Compound map", 20, 16);
  ctx.fillText("Known " + knownTotal(state) + " / 54", 240, 16);
  ctx.fillText("T periodic table", 460, 16);
  const discovered = state.discovered || {};
  const known = state.knownCompounds || {};
  for (let i = 0; i < ANIONS.length; i++) {
    const text = discovered[ANIONS[i]] ? ionHeader(ANIONS[i]) : "?";
    const hx = layout.x0 + i * layout.cellW + 8;
    drawRich(ctx, hx, layout.headY, text, 20, "#ffffff", "left");
  }
  for (let r = 0; r < CATIONS.length; r++) {
    const text = discovered[CATIONS[r]] ? ionHeader(CATIONS[r]) : "?";
    drawRich(ctx, 16, layout.y0 + r * layout.cellH + 8, text, 20, "#ffffff", "left");
  }
  for (let i = 0; i < layout.cells.length; i++) {
    const cell = layout.cells[i];
    const locked = !discovered[cell.cation] || !discovered[cell.anion];
    const isKnown = !locked && known[cell.formula];
    const focus = cell.row === state.mapRow && cell.col === state.mapCol;
    if (locked) ctx.fillStyle = "#3a3a3a";
    else if (isKnown) ctx.fillStyle = "#16351f";
    else ctx.fillStyle = "#3a2e10";
    ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
    ctx.lineWidth = focus ? 3 : 1;
    ctx.strokeStyle = focus ? "#F0E442" : "#888888";
    ctx.strokeRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2);
    ctx.textAlign = "left";
    if (locked) {
      setFont(ctx, 20, true);
      ctx.fillStyle = "#e6e6e6";
      ctx.fillText("?", cell.x + 10, cell.y + 8);
    } else if (!isKnown) {
      const readySize = cell.h >= 52 ? 16 : 13;
      setFont(ctx, readySize, true);
      ctx.fillStyle = "#F0E442";
      ctx.fillText("Build at", cell.x + 6, cell.y + 4);
      ctx.fillText("R&D Bench (B)", cell.x + 6, cell.y + 4 + readySize + 2);
    } else {
      drawRich(ctx, cell.x + 8, cell.y + 4, cell.formula, cell.h >= 52 ? 20 : 16, "#ffffff", "left");
      setFont(ctx, cell.h >= 52 ? 16 : 13, false);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.fillText(cell.name, cell.x + 8, cell.y + (cell.h >= 52 ? 28 : 22));
    }
  }
  const focusCell = layout.cells[state.mapRow * ANIONS.length + state.mapCol];
  let status = "C or Esc closes";
  if (focusCell) {
    const locked = !discovered[focusCell.cation] || !discovered[focusCell.anion];
    if (locked) status = "Locked. C or Esc closes.";
    else if (known[focusCell.formula]) status = "Known. T periodic table. C or Esc closes.";
    else status = "Build at R&D Bench (B). T periodic table. C or Esc closes.";
  }
  setFont(ctx, 20, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText(status, 20, cssH - 36);
}

function wrapLines(ctx, text, maxW) {
  const words = String(text).split(" ");
  const lines = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? line + " " + words[i] : words[i];
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = words[i];
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrapped(ctx, text, x, y, maxW, size, color) {
  setFont(ctx, size, false);
  ctx.fillStyle = color;
  const lines = wrapLines(ctx, text, maxW);
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y);
    y += size + 6;
  }
  return y;
}

function drawTable(ctx, cssW, cssH, state) {
  const cells = layoutTable(cssW, cssH);
  state.tableCells = cells;
  ctx.fillStyle = "rgba(12, 18, 32, 0.92)";
  ctx.fillRect(0, 0, cssW, cssH);
  setFont(ctx, 20, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  const title = "Periodic table";
  ctx.fillText(title, 16, 4);
  ctx.fillText("C compound map", 240, 4);
  if (state.tableNote) {
    ctx.fillStyle = COLOR.hudLine;
    ctx.fillText(state.tableNote, 16 + ctx.measureText(title).width + 16, 4);
  }

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const known = !!(state.discovered && state.discovered[cell.symbol]);
    const style = known ? ORE_STYLE[cell.symbol] || { fill: "#0072B2", ink: "#ffffff" } : null;
    ctx.fillStyle = known ? style.fill : "#3a3a3a";
    ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
    if (i === state.tableFocus) {
      ctx.strokeStyle = COLOR.hudLine;
      ctx.lineWidth = 3;
      ctx.strokeRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2);
    }
    const ink = known ? style.ink : "#e6e6e6";
    ctx.fillStyle = ink;
    const symSize = cell.h >= 40 ? 18 : 14;
    setFont(ctx, symSize, true);
    ctx.textAlign = "center";
    ctx.fillText(known ? cell.symbol : "?", cell.x + cell.w / 2, cell.y + Math.max(2, (cell.h - symSize) / 2 - 2));
    if (known) {
      setFont(ctx, 11, true);
      ctx.textAlign = "left";
      ctx.fillStyle = ink;
      ctx.fillText(String(cell.z), cell.x + 2, cell.y + 1);
    }
  }

  if (state.tableCard) drawElementCard(ctx, cssW, cssH, ELEMENT_CARDS[state.tableCard]);
}

function drawElementCard(ctx, cssW, cssH, card) {
  if (!card) return;
  const cw = Math.min(920, cssW - 24);
  const ch = Math.min(460, cssH - 24);
  const x = Math.round((cssW - cw) / 2);
  const y = Math.round((cssH - ch) / 2);
  ctx.fillStyle = COLOR.hud;
  ctx.fillRect(x, y, cw, ch);
  ctx.strokeStyle = COLOR.hudLine;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);

  const tileW = Math.min(250, cw * 0.34);
  const tileH = Math.min(300, ch - 36);
  const tx = x + 18;
  const ty = y + 18;
  const style = ORE_STYLE[card.symbol] || { fill: "#0072B2", ink: "#ffffff" };
  ctx.fillStyle = style.fill;
  ctx.fillRect(tx, ty, tileW, tileH);
  ctx.fillStyle = style.ink;
  setFont(ctx, 16, true);
  ctx.textAlign = "left";
  ctx.fillText(card.mass, tx + 8, ty + 8);
  ctx.textAlign = "right";
  ctx.fillText(card.oxidation, tx + tileW - 8, ty + 8);
  setFont(ctx, 64, true);
  ctx.textAlign = "center";
  ctx.fillStyle = style.ink;
  ctx.fillText(card.symbol, tx + tileW / 2, ty + tileH / 2 - 52);
  setFont(ctx, 22, true);
  ctx.textAlign = "center";
  ctx.fillStyle = style.ink;
  ctx.fillText(card.name, tx + tileW / 2, ty + tileH / 2 + 20);
  setFont(ctx, 18, true);
  ctx.textAlign = "left";
  ctx.fillStyle = style.ink;
  ctx.fillText(String(card.z), tx + 8, ty + tileH - 28);

  const textX = tx + tileW + 20;
  const textW = cw - (textX - x) - 18;
  let cy = y + 18;
  setFont(ctx, 22, true);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.fillText("At STP", textX, cy);
  cy += 28;
  cy = drawWrapped(ctx, card.stp, textX, cy, textW, 18, "#ffffff");
  cy += 12;
  setFont(ctx, 22, true);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Why it matters", textX, cy);
  cy += 28;
  drawWrapped(ctx, card.matters, textX, cy, textW, 18, "#ffffff");
}
