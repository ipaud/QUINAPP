// Abre la página de entrada en el perfil de grabación para que el organizador
// entre a mano (la contraseña nunca pasa por este script). Termina cuando la
// URL llega a /host, con la sesión ya guardada en el perfil.
import { openHost, SITE } from './pw.mjs';

const ctx = await openHost();
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(`${SITE}/auth`);
console.log('Entra con tu cuenta en la ventana de Chromium…');
await page.waitForURL(/\/host/, { timeout: 10 * 60 * 1000 });
console.log('Sesión guardada en el perfil de grabación.');
await ctx.close();
