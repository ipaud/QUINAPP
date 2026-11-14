// Exploración de la consola de una partida: captura cada pestaña y lista sus controles.
// Uso: node tour.mjs "Prova 1"
import fs from 'node:fs';
import path from 'node:path';
import { openHost, SITE, OUT } from './pw.mjs';

const gameName = process.argv[2] ?? 'Prova 1';
fs.mkdirSync(OUT, { recursive: true });
const ctx = await openHost({ headless: true });
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(`${SITE}/host`, { waitUntil: 'networkidle' });
await page.getByRole('link', { name: new RegExp(gameName) }).click();
await page.waitForLoadState('networkidle');
await page.waitForSelector('nav[aria-label="Seccions de la partida"] button', { timeout: 30000 });
console.log('URL', page.url());
const tabs = await page.$$eval('nav[aria-label="Seccions de la partida"] button', (b) => b.map((x) => x.innerText.trim()));
console.log('TABS', tabs);
// innerText sale en mayúsculas por CSS; se pulsa por posición, no por nombre.
for (const [i, t] of tabs.entries()) {
  await page.locator('nav[aria-label="Seccions de la partida"] button').nth(i).click();
  await page.waitForTimeout(900);
  const slug = t.toLowerCase().replace(/[^a-z]+/g, '-');
  await page.screenshot({ path: path.join(OUT, `tab-${slug}.png`), fullPage: true });
  const controls = await page.$$eval('main button, main input, main textarea, main select, main a', (els) =>
    els.filter((e) => e.offsetParent !== null).map((e) => `${e.tagName.toLowerCase()} | ${(e.innerText || e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 50)}`),
  );
  console.log(`\n== ${t}\n${controls.join('\n')}`);
}
await ctx.close();
