// Planos de la demo de quinapp.ipaud.dev para el reel 01.
// Uso: node scenes.mjs host | live | mark | validate | screen | all
// Crea una partida real "Quina de Nadal" en la cuenta del organizador (la de la sesión guardada).
import fs from 'node:fs';
import path from 'node:path';
import { chromium, openHost, SITE, OUT, PHONE } from './pw.mjs';
import { record, tap, typeInto, smoothScroll } from './capture.mjs';

const GAME = 'Quina de Nadal';
// 16 cançons per a cartons de 3×5: gairebé cada cançó que sona és al cartó, i el cartó es marca sovint.
const SONGS = [
  'Mariah Carey - All I Want for Christmas Is You', 'Wham! - Last Christmas', 'Manel - Teresa Rampell',
  'Txarango - Som riu', 'Oques Grasses - La gent que estimo', 'Doctor Prats - Caminem lluny',
  'Els Catarres - Jenifer', 'Antònia Font - Alegria', 'Sopa de Cabra - L\'Empordà', 'Lax\'n\'Busto - Llença\'t',
  'Brenda Lee - Rockin\' Around the Christmas Tree', 'Michael Bublé - It\'s Beginning to Look a Lot Like Christmas',
  'Rosalía - Malamente', 'Mishima - Ell i jo', 'Love of Lesbian - Club de fans de John Boy', 'Bad Gyal - Fiebre',
];
const STATE = path.join(OUT, 'state.json'); // PIN, id de la partida y código de un cartón de papel
const save = (s) => fs.writeFileSync(STATE, JSON.stringify({ ...load(), ...s }, null, 2));
const load = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});
const out = (name) => path.join(OUT, `${name}.mp4`);
const tabs = (page) => page.locator('nav[aria-label="Seccions de la partida"] button');

async function hostScenes() {
  const ctx = await openHost({ headless: true });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto(`${SITE}/host`, { waitUntil: 'networkidle' });

  // S1 · Crear la partida.
  console.log(await record(page, out('s1_crear'), async () => {
    await page.waitForTimeout(600);
    await typeInto(page, page.getByPlaceholder('Ex. Festa Major'), GAME, { delay: 70 });
    await page.waitForTimeout(300);
    await tap(page, page.getByRole('button', { name: /crear partida/i }), { pause: 400 });
    await page.waitForSelector('nav[aria-label="Seccions de la partida"] button', { timeout: 30000 });
    await page.waitForTimeout(1200);
  }));
  const pin = (await page.locator('main header p strong').first().innerText()).trim();
  save({ pin, url: page.url() });
  console.log('PIN', pin);

  // S2 · Afegir cançons: les primeres s'escriuen a mà, la resta s'enganxen de cop.
  console.log(await record(page, out('s2_cancons'), async () => {
    const area = page.locator('textarea').first();
    await typeInto(page, area, SONGS.slice(0, 2).join('\n') + '\n', { delay: 28 });
    await area.evaluate((el, rest) => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      set.call(el, el.value + rest);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, SONGS.slice(2).join('\n'));
    await page.waitForTimeout(700);
    await tap(page, page.getByRole('button', { name: /afegir cançons/i }), { pause: 1500 });
    await smoothScroll(page, 700, 1400);
    await page.waitForTimeout(900);
    await smoothScroll(page, 0, 900);
  }));

  // S3 · Generar cartons.
  await tabs(page).nth(1).click();
  await page.waitForTimeout(800);
  console.log(await record(page, out('s3_cartons'), async () => {
    const qty = page.locator('input').first();
    await tap(page, qty, { pause: 100 });
    await qty.fill('');
    await qty.pressSequentially('20', { delay: 120 });
    await page.waitForTimeout(300);
    await tap(page, page.getByRole('button', { name: /generar/i }).first(), { pause: 2500 });
    await smoothScroll(page, 650, 1300);
    await page.waitForTimeout(1200);
  }));
  const code = await page.locator('main').getByText(/#\d+ · [A-Z0-9]{8}/).first().innerText().catch(() => '');
  save({ paperCode: (code.match(/[A-Z0-9]{8}/) || [''])[0] });
  await ctx.close();
}

// Consola en "Directe", sin reproducir Spotify (el reproductor no arranca en headless y mostraría un error).
async function openConsole(ctx) {
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto(load().url, { waitUntil: 'networkidle' });
  await page.waitForSelector('nav[aria-label="Seccions de la partida"] button', { timeout: 30000 });
  await tabs(page).nth(2).click();
  await page.waitForTimeout(800);
  const auto = page.getByLabel(/reproduir a spotify/i);
  if (await auto.isChecked().catch(() => false)) await auto.uncheck();
  return page;
}
const nextSong = (host) => host.getByRole('button', { name: /següent cançó/i }).click();

async function liveScenes() {
  const hostCtx = await openHost({ headless: true });
  const host = await openConsole(hostCtx);

  // S6 · El locutor saca dos canciones: "SONA ARA".
  console.log(await record(host, out('s6_directe'), async () => {
    await page_wait(host, 600);
    await tap(host, host.getByRole('button', { name: /següent cançó/i }), { pause: 1800 });
    await tap(host, host.getByRole('button', { name: /següent cançó/i }), { pause: 1800 });
  }));

  // S4 · Un jugador sin cuenta entra con el PIN y coge un cartón digital.
  const browser = await chromium.launch({ headless: true });
  const playerCtx = await browser.newContext({ ...PHONE, locale: 'ca-ES' });
  const player = await playerCtx.newPage();
  await player.goto(SITE, { waitUntil: 'networkidle' });
  console.log(await record(player, out('s4_jugador_entra'), async () => {
    await page_wait(player, 500);
    await typeInto(player, player.getByPlaceholder('PIN de la partida'), load().pin, { delay: 110 });
    await tap(player, player.getByRole('button', { name: /^jugar$/i }), { pause: 1500 });
    await player.waitForSelector('text=/agafar un cartó/i', { timeout: 30000 });
    await typeInto(player, player.getByLabel(/el teu nom/i), 'Laia', { delay: 90 });
    await tap(player, player.getByRole('button', { name: /^agafar un cartó$/i }), { pause: 400 });
    await player.waitForURL(/\/card\//, { timeout: 30000 });
    await page_wait(player, 1500);
  }));
  const cardCode = player.url().split('/card/')[1];
  save({ cardCode });

  console.log(await markByTaps(host, player));
  await browser.close();
  await hostCtx.close();
}

// S5 · Suena una canción y el jugador la toca en su cartón (nada se marca solo); canta línea en cuanto la tiene.
async function markByTaps(host, player) {
  const claimLine = player.getByRole('button', { name: /cantar línia/i });
  const nowPlaying = async () => {
    const m = (await host.locator('main').innerText()).match(/SONA ARA\s*\n+\s*(.+?)\s*\n/i);
    return m ? m[1].trim() : '';
  };
  return record(player, out('s5_marca'), async () => {
    await page_wait(player, 700);
    for (let i = 0; i < 16 && !(await claimLine.isEnabled().catch(() => false)); i++) {
      await nextSong(host);
      await page_wait(host, 900);
      const title = await nowPlaying();
      const cell = player.locator('ol button', { hasText: title }).first();
      if (title && (await cell.count())) await tap(player, cell, { pause: 900 });
      else await page_wait(player, 700);   // no és al cartó: el jugador espera
    }
    await tap(player, claimLine, { pause: 2400 });
  }, { tail: 1.5 });
}

// Solo S5 sobre la partida ya creada: reinicia los sorteos y abre el cartón del jugador.
async function markScene() {
  const hostCtx = await openHost({ headless: true });
  const host = await openConsole(hostCtx);
  host.once('dialog', (d) => d.accept());   // "Tornar a començar" demana confirmació amb confirm()
  await host.getByRole('button', { name: /tornar a començar/i }).click();
  await page_wait(host, 1500);
  const browser = await chromium.launch({ headless: true });
  const player = await (await browser.newContext({ ...PHONE, locale: 'ca-ES' })).newPage();
  await player.goto(`${SITE}/card/${load().cardCode}`, { waitUntil: 'networkidle' });
  await player.waitForSelector('ol button[aria-pressed]', { timeout: 30000 });
  console.log(await markByTaps(host, player));
  await browser.close();
  await hostCtx.close();
}

// S8 · Validar el cartón del jugador por su código (en headless no hay cámara: se escribe).
async function validateScene() {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ ...PHONE, locale: 'ca-ES' })).newPage();
  await page.goto(`${SITE}/validate/${load().pin}`, { waitUntil: 'networkidle' });
  console.log(await record(page, out('s8_validar'), async () => {
    await page_wait(page, 700);
    const field = page.getByLabel(/codi/i).first();
    await typeInto(page, field, load().cardCode, { delay: 110 });
    await field.press('Enter');
    await page_wait(page, 2600);
  }));
  await browser.close();
}

// S7 · Pantalla gran (projector) a 16:9: 1280×720 a 1,5x → 1920×1080.
async function screenScene() {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: 'ca-ES' })).newPage();
  await page.goto(`${SITE}/screen/${load().pin}`, { waitUntil: 'networkidle' });
  const r = await record(page, out('s7_pantalla'), async () => { await page_wait(page, 3500); }, { width: 1920, height: 1080 });
  console.log(r);
  await browser.close();
}

function page_wait(page, ms) { return page.waitForTimeout(ms); }

const which = process.argv[2];
if (which === 'host' || which === 'all') await hostScenes();
if (which === 'live' || which === 'all') await liveScenes();
if (which === 'mark') await markScene();
if (which === 'validate' || which === 'all') await validateScene();
if (which === 'screen' || which === 'all') await screenScene();
console.log('estado', load());
