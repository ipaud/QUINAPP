// Exploración: abre una ruta con la sesión del organizador, guarda una captura
// y lista los controles visibles. Uso: node probe.mjs /host [nombre]
import fs from 'node:fs';
import path from 'node:path';
import { openHost, SITE, OUT } from './pw.mjs';

const route = process.argv[2] ?? '/host';
const name = process.argv[3] ?? 'probe';
fs.mkdirSync(OUT, { recursive: true });
const ctx = await openHost({ headless: true });
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(SITE + route, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
const controls = await page.$$eval('button, a, input, textarea, select, [role=tab]', (els) =>
  els.filter((e) => e.offsetParent !== null).map((e) => `${e.tagName.toLowerCase()} | ${(e.innerText || e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.getAttribute('href') || '').trim().slice(0, 60)}`),
);
console.log(page.url());
console.log(controls.join('\n'));
await ctx.close();
