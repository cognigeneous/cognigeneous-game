// Chemistry text drawn with a smaller raised or lowered font.
// Charges are number-then-sign (3+, 2-). A charge of 1 is just + or -.
import { FONT } from "./config.js";

const TOKEN =
  /([A-Z][a-z]?)(\d*)([+-])|([A-Z][a-z]?)(\d*)([A-Z][a-z]?)(\d*)/g;

function face(size, bold) {
  return (bold ? "bold " : "") + size + "px " + FONT;
}

export function parseChem(text) {
  const parts = [];
  const src = String(text);
  let at = 0;
  TOKEN.lastIndex = 0;
  let match = TOKEN.exec(src);
  while (match) {
    if (match.index > at) parts.push({ k: "t", s: src.slice(at, match.index) });
    if (match[3]) {
      const mag = match[2];
      parts.push({ k: "t", s: match[1] });
      parts.push({ k: "sup", s: mag && mag !== "1" ? mag + match[3] : match[3] });
    } else {
      parts.push({ k: "t", s: match[4] });
      if (match[5]) parts.push({ k: "sub", s: match[5] });
      parts.push({ k: "t", s: match[6] });
      if (match[7]) parts.push({ k: "sub", s: match[7] });
    }
    at = TOKEN.lastIndex;
    match = TOKEN.exec(src);
  }
  if (at < src.length) parts.push({ k: "t", s: src.slice(at) });
  return parts;
}

function pieceSize(part, size) {
  if (part.k === "t") return size;
  return Math.max(11, Math.round(size * 0.62));
}

export function chemWidth(ctx, text, size) {
  const parts = parseChem(text);
  let width = 0;
  for (let i = 0; i < parts.length; i++) {
    ctx.font = face(pieceSize(parts[i], size), true);
    if (parts[i].k === "sup" && (parts[i].s === "-" || parts[i].s === "+")) {
      width += Math.max(9, Math.round(pieceSize(parts[i], size) * 0.72));
    } else {
      width += ctx.measureText(parts[i].s).width;
    }
  }
  return width;
}

// y is the top of the main letters, same as the rest of the HUD.
export function drawRich(ctx, x, y, text, size, color, align) {
  const parts = parseChem(text);
  const width = chemWidth(ctx, text, size);
  let cursor = x;
  if (align === "center") cursor = x - width / 2;
  else if (align === "right") cursor = x - width;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const psz = pieceSize(part, size);
    ctx.font = face(psz, true);
    let py = y;
    if (part.k === "sup") py = y - Math.round(psz * 0.28);
    else if (part.k === "sub") py = y + Math.round(size * 0.4);
    if (part.k === "sup" && (part.s === "-" || part.s === "+")) {
      const w = Math.max(9, Math.round(psz * 0.72));
      const thick = Math.max(2, Math.round(psz * 0.16));
      const mid = py + Math.round(psz * 0.42);
      ctx.fillRect(cursor, mid, w, thick);
      if (part.s === "+") ctx.fillRect(cursor + Math.round(w / 2) - thick / 2, mid - Math.round(w / 2) + thick, thick, w);
      cursor += w;
    } else {
      ctx.fillText(part.s, cursor, py);
      cursor += ctx.measureText(part.s).width;
    }
  }
  return width;
}
