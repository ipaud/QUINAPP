// "Punk" card model: black ink only, meant for coloured card stock (the card stock is the
// round colour). Anything that should read as "no ink" is filled white. Torn-paper frames
// are irregular polygons from a seeded PRNG, so the same card always prints the same.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
  rgb,
} from 'pdf-lib';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets');
const INK = rgb(0.04, 0.04, 0.04);
const PAPER = rgb(1, 1, 1);

export const PUNK_DEFAULT_TITLE = 'KINA MUSIKAL 2026';
export const PUNK_DEFAULT_LABEL = '01';

let assetsPromise = null;
function readPunkAssets() {
  assetsPromise ||= Promise.all([
    readFile(path.join(ASSETS, 'fonts/Anton-Regular.woff')),
    readFile(path.join(ASSETS, 'fonts/ArchivoBlack-Regular.woff')),
    // ponytail: one band logo baked in; add an upload field when a second band needs it.
    readFile(path.join(ASSETS, 'punk/despentinats-bn.png')),
  ]).catch((err) => {
    assetsPromise = null;
    throw err;
  });
  return assetsPromise;
}

/** Embeds fonts and logo once per document. Needs fontkit registered on pdfDoc. */
export async function loadPunkKit(pdfDoc) {
  const [antonBytes, archivoBytes, logoBytes] = await readPunkAssets();
  return {
    cut: await pdfDoc.embedFont(antonBytes, { subset: true }),
    head: await pdfDoc.embedFont(archivoBytes, { subset: true }),
    logo: await pdfDoc.embedPng(logoBytes),
  };
}

/** Typographic quotes, dashes and dots become plain ones: the fonts carry Latin-1 only. */
export function plain(value) {
  return String(value ?? '')
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/…/g, '...');
}

/** Uppercase, keeps Latin-1 accents (the fonts have them), strips the rest. */
export function punkText(value, maxLen = 80) {
  return plain(value)
    .normalize('NFC')
    .replace(/[^ -ÿ]/g, (ch) => ch.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^ -ÿ]/g, ''))
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** "01" → "#01"; keeps a leading # if the user typed one. */
export function punkLabel(value) {
  const t = punkText(value, 8).replace(/^#+/, '');
  return t ? `#${t}` : '';
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ragged rectangle as an SVG path in local coords (y down), origin at its top-left.
function tornRectPath(w, h, { amp, step, seed }) {
  const rand = mulberry32(seed);
  const jitter = () => {
    const r = rand() * 2 - 1;
    return amp * r * (rand() < 0.12 ? 2.2 : 1); // a few bigger tears
  };
  const pts = [];
  const edge = (x1, y1, x2, y2, nx, ny) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const j = jitter();
      pts.push([x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j]);
    }
  };
  edge(0, 0, w, 0, 0, 1);
  edge(w, 0, w, h, 1, 0);
  edge(w, h, 0, h, 0, 1);
  edge(0, h, 0, 0, 1, 0);
  return `M ${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L ')} Z`;
}

// Draws fn() rotated by deg (counter-clockwise) around (cx, cy).
function rotated(page, cx, cy, deg, fn) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy),
  );
  fn();
  page.pushOperators(popGraphicsState());
}

export function capHeight(font, size) {
  const f = font.embedder?.font;
  return f?.capHeight ? (f.capHeight / f.unitsPerEm) * size : size * 0.72;
}

export function wrapWords(font, text, size, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Word cut out of paper: black torn frame, white (no ink) torn inside, text on top.
// (x, yTop) is the frame's top-left; returns its width.
function drawCutout(page, kit, text, x, yTop, size, deg, seed) {
  const tw = kit.cut.widthOfTextAtSize(text, size);
  const cap = capHeight(kit.cut, size);
  const w = tw + size * 0.64;
  const h = cap + size * 0.46;
  const cx = x + w / 2;
  const cy = yTop - h / 2;
  rotated(page, cx, cy, deg, () => {
    page.drawSvgPath(tornRectPath(w, h, { amp: size * 0.035, step: size * 0.11, seed }), { x, y: yTop, color: INK });
    const inset = size * 0.1;
    page.drawSvgPath(tornRectPath(w - inset * 2, h - inset * 2, { amp: size * 0.025, step: size * 0.14, seed: seed + 7 }), {
      x: x + inset,
      y: yTop - inset,
      color: PAPER,
    });
    page.drawText(text, { x: x + (w - tw) / 2, y: cy - cap / 2, size, font: kit.cut, color: INK });
  });
  return w;
}

function fitCell(kit, song, boxW, boxH, s) {
  const title = punkText(song.title) || '?';
  const artist = punkText(song.artist);
  for (let k = 1; k >= 0.35; k -= 0.05) {
    const tSize = 27 * s * k;
    const aSize = Math.max(6, 12 * s * k);
    const tLines = wrapWords(kit.cut, title, tSize, boxW);
    const stripPadX = aSize * 0.55;
    const aLines = artist ? wrapWords(kit.head, artist, aSize, boxW - stripPadX * 2) : [];
    const tooWide = tLines.some((l) => kit.cut.widthOfTextAtSize(l, tSize) > boxW)
      || aLines.some((l) => kit.head.widthOfTextAtSize(l, aSize) > boxW - stripPadX * 2);
    const tH = tLines.length * tSize * 1.02;
    const stripH = aLines.length ? aLines.length * aSize * 1.15 + aSize * 0.5 : 0;
    const gap = aLines.length ? 10 * s * k : 0;
    if (!tooWide && tLines.length <= 3 && aLines.length <= 2 && tH + gap + stripH <= boxH) {
      return { tSize, aSize, tLines, aLines, tH, gap, stripH, stripPadX };
    }
  }
  return null;
}

function drawCell(page, kit, song, x, y, w, h, s, seed) {
  const padX = 14 * s;
  const padY = 11 * s;
  const fit = fitCell(kit, song, w - padX * 2, h - padY * 2, s);
  if (!fit) return;
  const { tSize, aSize, tLines, aLines, tH, gap, stripH, stripPadX } = fit;
  const cx = x + w / 2;
  let top = y + h / 2 + (tH + gap + stripH) / 2; // block vertically centred
  const tCap = capHeight(kit.cut, tSize);
  for (const line of tLines) {
    const lw = kit.cut.widthOfTextAtSize(line, tSize);
    page.drawText(line, { x: cx - lw / 2, y: top - tSize * 0.51 - tCap / 2, size: tSize, font: kit.cut, color: INK });
    top -= tSize * 1.02;
  }
  if (!aLines.length) return;
  top -= gap;
  const stripW = Math.max(...aLines.map((l) => kit.head.widthOfTextAtSize(l, aSize))) + stripPadX * 2;
  const stripY = top - stripH;
  const tilt = (mulberry32(seed)() * 2 - 1) * 1.6;
  rotated(page, cx, stripY + stripH / 2, tilt, () => {
    page.drawRectangle({ x: cx - stripW / 2, y: stripY, width: stripW, height: stripH, color: INK });
    const aCap = capHeight(kit.head, aSize);
    let lineTop = top - aSize * 0.25;
    for (const line of aLines) {
      const lw = kit.head.widthOfTextAtSize(line, aSize);
      page.drawText(line, { x: cx - lw / 2, y: lineTop - aSize * 0.575 - aCap / 2, size: aSize, font: kit.head, color: PAPER });
      lineTop -= aSize * 1.15;
    }
  });
}

/**
 * One punk card inside rect (PDF coords, y up). Sizes are designed for an A4 landscape card
 * (842 × 595 pt) and scaled to the rect.
 */
export function drawPunkCard(page, kit, session, card, rect, { title, label } = {}) {
  const s = Math.min(rect.w / 842, rect.h / 595);
  const left = rect.x + 37 * s;
  const right = rect.x + rect.w - 37 * s;
  const top = rect.y + rect.h - 31 * s;
  const bottom = rect.y + 37 * s;
  const seed = (Number(card.number) || 1) * 101;

  // Header: title + number cut-outs, logo on the right.
  const logoH = 88 * s;
  const logoW = (kit.logo.width / kit.logo.height) * logoH;
  const titleText = punkText(title || PUNK_DEFAULT_TITLE, 40);
  const labelText = punkLabel(label ?? PUNK_DEFAULT_LABEL);
  const gapFrames = 20 * s;
  const room = right - left - logoW - 24 * s;
  const naturalW = (t, size) => kit.cut.widthOfTextAtSize(t, size) + size * 0.64;
  let size = 44 * s;
  const framesW = (sz) => naturalW(titleText, sz) + (labelText ? gapFrames + naturalW(labelText, sz) : 0);
  if (framesW(size) > room) size *= room / framesW(size);
  const frameH = capHeight(kit.cut, size) + size * 0.46;
  const headerH = Math.max(frameH, 62 * s);
  const frameTop = top - (headerH - frameH) / 2;
  const titleW = drawCutout(page, kit, titleText, left + 4 * s, frameTop, size, 1.8, seed);
  if (labelText) drawCutout(page, kit, labelText, left + 4 * s + titleW + gapFrames, frameTop, size, -2.4, seed + 3);
  page.drawImage(kit.logo, { x: right - logoW, y: top - headerH / 2 - logoH / 2 + 6 * s, width: logoW, height: logoH });

  // Player name line.
  const gap = 17 * s;
  const nameSize = 15 * s;
  const nameBase = top - headerH - gap - capHeight(kit.head, nameSize);
  page.drawText('NOM', { x: left, y: nameBase, size: nameSize, font: kit.head, color: INK });
  const lineX = left + kit.head.widthOfTextAtSize('NOM', nameSize) + 8.5 * s;
  page.drawLine({ start: { x: lineX, y: nameBase }, end: { x: right, y: nameBase }, thickness: 2.3 * s, color: INK });

  // Grid: hard shadow, then cells (white = no ink, card stock shows through).
  const gridTop = nameBase - gap;
  const shadow = 5.7 * s;
  const gw = right - left - shadow;
  const gh = gridTop - bottom - shadow;
  const gx = left;
  const gy = bottom + shadow;
  page.drawRectangle({ x: gx + shadow, y: gy - shadow, width: gw, height: gh, color: INK });
  page.drawRectangle({ x: gx, y: gy, width: gw, height: gh, color: PAPER });
  const { rows, cols } = session;
  const cw = gw / cols;
  const ch = gh / rows;
  for (let i = 1; i < cols; i += 1) {
    page.drawLine({ start: { x: gx + i * cw, y: gy }, end: { x: gx + i * cw, y: gy + gh }, thickness: 2 * s, color: INK });
  }
  for (let i = 1; i < rows; i += 1) {
    page.drawLine({ start: { x: gx, y: gy + i * ch }, end: { x: gx + gw, y: gy + i * ch }, thickness: 2 * s, color: INK });
  }
  page.drawRectangle({ x: gx, y: gy, width: gw, height: gh, borderWidth: 4 * s, borderColor: INK });

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const song = card.songs[idx] || { artist: '', title: '?' };
      drawCell(page, kit, song, gx + c * cw, gy + gh - (r + 1) * ch, cw, ch, s, seed + idx * 13);
    }
  }
}
