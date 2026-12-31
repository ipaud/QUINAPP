// The QuinApp paper card (Manual de marca 2.0): logo, title and a grid of cells that share
// their lines. Song titles are never cut: they wrap and shrink until they fit whole.
import { rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { BRAND_COLORS, LOGO } from './brand.mjs';
import { capHeight, plain, punkText, wrapWords } from './pdf-punk.mjs';

const BAND_H = 54;
const LOGO_H = 36;
const QR_SIZE = 74;
const PAD = 10;
const LINE = 1.5;
const TITLE_LEADING = 1.16; // room for the accents of capital letters
const TEXT_LEADING = 1.15;
const MIN_SIZE = 3;
const MARK = 9;

const hexToRgb = (hex) => rgb(...[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255));
const INK = hexToRgb(BRAND_COLORS.ink);
// Header band per preset; none for 'ahorro', to save ink.
const BANDS = { evento: hexToRgb(BRAND_COLORS.accent), imprenta: rgb(0.9, 0.9, 0.9) };

/** Capitals for Anton, without the characters the font lacks. */
export const cartoTitle = (value) => punkText(value, 300);
/** Only what Latin-1 can write: any other character would stop the whole PDF. */
const latin = (value) => plain(value).normalize('NFC').replace(/[^ -~\u00a0-\u00ff]/g, '').trim();

/** The largest size, up to `max`, at which the whole text fits the box. */
export function fitWhole(font, text, w, h, max, leading) {
  for (let size = max; ; size -= 0.5) {
    const lines = wrapWords(font, text, size, w);
    const fits = lines.length * size * leading <= h
      && lines.every((line) => font.widthOfTextAtSize(line, size) <= w);
    if (fits || size <= MIN_SIZE) return { size, lines };
  }
}

/** The QR as one stroked vector path (a line per run of dark modules): sharp at any size. */
export function qrPath(text) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'L' });
  let path = '';
  for (let row = 0; row < modules.size; row += 1) {
    for (let col = 0; col < modules.size; col += 1) {
      if (!modules.get(row, col)) continue;
      let width = 1;
      while (col + width < modules.size && modules.get(row, col + width)) width += 1;
      path += `M${col} ${row}.5h${width}`;
      col += width;
    }
  }
  return { path, size: modules.size };
}

function drawCell(page, kit, song, cell) {
  const w = cell.w - 8;
  const h = cell.h - 8;
  const artist = latin(song.artist);
  const small = artist
    ? fitWhole(kit.text, artist, w, h * 0.3, Math.min(10, h * 0.16), TEXT_LEADING)
    : { size: 0, lines: [] };
  const smallH = small.lines.length * small.size * TEXT_LEADING;
  const titleH = h - smallH - 2;
  const big = fitWhole(kit.title, cartoTitle(song.title) || '?', w, titleH, 26, TITLE_LEADING);

  const line = (text, font, size, y) => page.drawText(text, {
    x: cell.x + (cell.w - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color: INK,
  });
  const middle = cell.y + 4 + smallH + 2 + titleH / 2;
  big.lines.forEach((text, i) => {
    const centre = middle + ((big.lines.length - 1) / 2 - i) * big.size * TITLE_LEADING;
    line(text, kit.title, big.size, centre - capHeight(kit.title, big.size) / 2);
  });
  small.lines.forEach((text, i) => {
    line(text, kit.text, small.size, cell.y + 6 + (small.lines.length - 1 - i) * small.size * TEXT_LEADING);
  });
}

/** One card inside rect (PDF coords, y up). `kit.title` is Anton; `kit.text`, Space Grotesk. */
export function drawCarto(page, kit, session, card, rect, { preset, showMeta, qrUrl }) {
  const { rows, cols } = session;
  const right = rect.x + rect.w;
  const top = rect.y + rect.h;
  const bandY = top - BAND_H;
  const rule = (x1, y1, x2, y2, thickness = LINE) =>
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color: INK });
  const text = (value, x, y, size) => page.drawText(value, { x, y, size, font: kit.text, color: INK });

  if (preset === 'imprenta') {
    for (const [x, dx] of [[rect.x, -1], [right, 1]]) {
      for (const [y, dy] of [[rect.y, -1], [top, 1]]) {
        rule(x + dx * 2, y, x + dx * MARK, y, 0.8);
        rule(x, y + dy * 2, x, y + dy * MARK, 0.8);
      }
    }
  }

  // Header: logo on the left, title and card details on the right.
  if (BANDS[preset]) page.drawRectangle({ x: rect.x, y: bandY, width: rect.w, height: BAND_H, color: BANDS[preset] });
  page.drawSvgPath(LOGO.path, { x: rect.x + PAD, y: bandY + (BAND_H + LOGO_H) / 2, scale: LOGO_H / LOGO.height, color: INK });
  const details = showMeta ? latin(`PIN ${session.pin} · Cartó ${card.number}`) : '';
  const heading = 'QUINA MUSICAL';
  page.drawText(heading, {
    x: right - PAD - kit.title.widthOfTextAtSize(heading, 24),
    y: bandY + (details ? 24 : 18), size: 24, font: kit.title, color: INK,
  });
  text(details, right - PAD - kit.text.widthOfTextAtSize(details, 10), bandY + 10, 10);

  // Footer: the QR.
  const qr = qrPath(qrUrl);
  page.drawSvgPath(qr.path, {
    x: rect.x + PAD, y: rect.y + PAD + QR_SIZE, scale: QR_SIZE / qr.size,
    // In module units (the scale applies to it too): one module tall.
    borderColor: rgb(0, 0, 0), borderWidth: 1,
  });
  const textX = rect.x + PAD + QR_SIZE + PAD * 1.5;
  const textY = rect.y + PAD + QR_SIZE / 2;
  text('Escaneja el QR per jugar al mòbil o validar el cartó.', textX, textY + (showMeta ? 4 : -3), 9.5);
  if (showMeta) text(latin(`Lot ${session.seed}`), textX, textY - 12, 9.5);

  // Grid: a single set of lines, attached to the header.
  const gy = rect.y + QR_SIZE + PAD * 2;
  const cw = rect.w / cols;
  const ch = (bandY - gy) / rows;
  for (let r = 0; r <= rows; r += 1) rule(rect.x, gy + r * ch, right, gy + r * ch);
  for (let c = 1; c < cols; c += 1) rule(rect.x + c * cw, gy, rect.x + c * cw, bandY);
  page.drawRectangle({ x: rect.x, y: rect.y, width: rect.w, height: rect.h, borderColor: INK, borderWidth: LINE });
  card.songs.slice(0, rows * cols).forEach((song, i) => {
    const row = Math.floor(i / cols);
    drawCell(page, kit, song, { x: rect.x + (i % cols) * cw, y: bandY - (row + 1) * ch, w: cw, h: ch });
  });
}
