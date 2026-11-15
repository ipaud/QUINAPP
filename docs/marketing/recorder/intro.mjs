// Graba el animatic de la intro "HE FET AIXÒ!" a 1080×1920.
// Uso: node intro.mjs [proyecto] [episodio] [accent] [estilo]   (sirve el HTML en http://127.0.0.1:8767)
// estilo: taller | editorial | terminal | brutal
import path from 'node:path';
import { chromium, OUT } from './pw.mjs';
import { record } from './capture.mjs';

const [p = 'quinapp', ep = '01', c = '4d98e8', style = 'taller'] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true });
// 405×720 CSS a 2,667x = 1080×1920.
const page = await (await browser.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 1080 / 405 })).newPage();
const url = `http://127.0.0.1:8767/serie/intro-animatic.html?full=1&style=${style}&p=${encodeURIComponent(p)}&ep=${ep}&c=${c}`;
await page.goto(url, { waitUntil: 'networkidle' });
// Esperar a las fuentes web: si no, la grabación arranca antes y se corta el final.
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const file = path.join(OUT, `intro_${style}_${p}.mp4`);
console.log(await record(page, file, async () => {
  await page.evaluate(() => document.getElementById('replay').click());
  await page.waitForTimeout(4300);
}, { width: 1080, height: 1920, tail: 0.1 }));
await browser.close();
