// Playwright compartido para grabar demos de quinapp.ipaud.dev.
// No es dependencia del repo: usa una copia local de playwright-core (ruta en
// PW_CORE) cuya versión coincide con el Chromium ya descargado en
// ~/Library/Caches/ms-playwright.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const PW_CORE = process.env.PW_CORE ?? '/Users/pauavila/Downloads/Bingo_del_tesoro_local/node_modules/playwright-core';
export const { chromium } = require(PW_CORE);

const here = path.dirname(fileURLToPath(import.meta.url));
export const SITE = 'https://quinapp.ipaud.dev';
// Perfil propio de la grabación (ignorado por git): guarda la sesión del organizador.
export const PROFILE = path.resolve(here, '../referencia/pw-profile');
export const OUT = path.resolve(here, '../referencia/screen');

// Móvil vertical: 430×932 CSS a 3x → capturas de 1290×2796, nítidas para 1080×1920.
export const PHONE = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

export function openHost({ headless = false } = {}) {
  return chromium.launchPersistentContext(PROFILE, { headless, ...PHONE, locale: 'ca-ES' });
}
