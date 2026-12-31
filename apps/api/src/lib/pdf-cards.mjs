import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import { buildCardQrQuery } from './qr.mjs';
import { drawCarto } from './pdf-carto.mjs';
import { drawPunkCard, loadPunkKit } from './pdf-punk.mjs';

const A4 = [595, 842];
// A5 lies on its side, like each half of the A4: five songs in a row need the width.
const A5 = [595, 420];
const MARGIN = 24;

const readFont = (name) => readFile(new URL(`../../assets/fonts/${name}`, import.meta.url));

async function loadCartoKit(pdfDoc) {
  const [title, text] = await Promise.all([readFont('Anton-Regular.woff'), readFont('SpaceGrotesk-Medium.woff')]);
  return {
    title: await pdfDoc.embedFont(title, { subset: true }),
    text: await pdfDoc.embedFont(text, { subset: true }),
  };
}

export async function buildCardsPdf(session, cards, options = {}) {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const preset = options.preset || 'evento';
  const baseUrl = options.baseUrl || 'http://127.0.0.1:3000';

  let drawOne;
  if (preset === 'punk') {
    const kit = await loadPunkKit(pdfDoc);
    drawOne = (page, card, rect) => drawPunkCard(page, kit, session, card, rect, { title: options.title, label: options.label });
  } else {
    const kit = await loadCartoKit(pdfDoc);
    drawOne = (page, card, rect) => drawCarto(page, kit, session, card, rect, {
      preset, showMeta: options.showMeta !== false, qrUrl: buildCardQrQuery(baseUrl, session, card),
    });
  }

  const [size, perPage, list] = options.format === 'a5' ? [A5, 1, cards.slice(0, 1)] : [A4, 2, cards];
  const slotH = size[1] / perPage;
  const margin = preset === 'punk' ? 16 : MARGIN;
  for (let i = 0; i < list.length; i += perPage) {
    const page = pdfDoc.addPage(size);
    list.slice(i, i + perPage).forEach((card, s) => {
      drawOne(page, card, { x: margin, y: size[1] - slotH * (s + 1) + margin, w: size[0] - margin * 2, h: slotH - margin * 2 });
    });
  }

  return pdfDoc.save();
}
