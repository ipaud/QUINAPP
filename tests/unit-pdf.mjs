import assert from 'node:assert/strict';
import { buildCardsPdf } from '../apps/api/src/lib/pdf-cards.mjs';
import fontkit from '@pdf-lib/fontkit';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { cartoTitle, fitWhole, qrPath } from '../apps/api/src/lib/pdf-carto.mjs';
import { punkLabel, punkText } from '../apps/api/src/lib/pdf-punk.mjs';

process.env.QR_HMAC_SECRET = process.env.QR_HMAC_SECRET || 'unit-pdf-secret';

const session = {
  pin: 'PDF01',
  seed: 'seed-pdf',
  rows: 3,
  cols: 5,
};

const makeSongs = (offset = 0) => Array.from({ length: 15 }, (_, i) => ({
  artist: `Artista ${i + 1 + offset}`,
  title: i === 0 ? 'Cançó especial' : `Titulo ${i + 1 + offset}`,
}));

const cards = [
  { id: 'c1', number: 1, songs: makeSongs(0) },
  { id: 'c2', number: 2, songs: makeSongs(20) },
];

const bytesA5 = await buildCardsPdf(session, [cards[0]], {
  format: 'a5',
  preset: 'evento',
  showMeta: true,
  baseUrl: 'http://127.0.0.1:8787',
});
assert.ok(bytesA5.length > 1000, 'PDF A5 debe contener contenido');
assert.equal(Buffer.from(bytesA5).subarray(0, 4).toString('utf8'), '%PDF', 'Cabecera PDF valida');

const bytesA4 = await buildCardsPdf(session, cards, {
  format: 'a4-2up',
  preset: 'imprenta',
  showMeta: true,
  baseUrl: 'http://127.0.0.1:8787',
});
assert.ok(bytesA4.length > 1500, 'PDF A4 2up debe contener contenido');
assert.equal(Buffer.from(bytesA4).subarray(0, 4).toString('utf8'), '%PDF', 'Cabecera PDF valida');

const bytesPunk = await buildCardsPdf(session, cards, {
  format: 'a4-2up',
  preset: 'punk',
  title: 'Kina Musikal 2026',
  label: '03',
});
assert.equal(Buffer.from(bytesPunk).subarray(0, 4).toString('utf8'), '%PDF', 'Punk PDF valid');
assert.ok(bytesPunk.length > 20000, 'Punk PDF embeds fonts and logo');
assert.equal(punkLabel('01'), '#01');
assert.equal(punkLabel('#01'), '#01');
assert.equal(punkLabel(''), '');
assert.equal(punkText('L’Empordà'), "L'EMPORDÀ");
assert.equal(punkText('Motörhead  Mōtley'), 'MOTÖRHEAD MOTLEY');

// Titles are never cut and stay inside the cell; characters the font lacks don't stop the PDF.
const doc = await PDFDocument.create();
doc.registerFontkit(fontkit);
const anton = await doc.embedFont(readFileSync(new URL('../apps/api/assets/fonts/Anton-Regular.woff', import.meta.url)));
for (const title of ['Boig per tu', 'No em toquis els collons que ja en tinc prou amb els teus', 'Supercalifragilisticexpialidocious']) {
  const { size, lines } = fitWhole(anton, cartoTitle(title), 95, 50, 26, 1.16);
  assert.equal(lines.join(' '), title.toUpperCase());
  assert.ok(lines.length * size * 1.16 <= 50 && lines.every((l) => anton.widthOfTextAtSize(l, size) <= 95));
}
const qr = qrPath('http://127.0.0.1/validate-card?d=abc');
assert.ok(qr.size >= 21 && qr.path.startsWith('M0 0.5h7'));
await buildCardsPdf(session, [{ ...cards[0], songs: [{ artist: '東京 🎸', title: '東京' }, ...cards[0].songs.slice(1)] }], {});

console.log('unit-pdf passed');
