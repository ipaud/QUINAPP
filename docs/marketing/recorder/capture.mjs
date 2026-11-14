// Grabación nítida de una página con el screencast de Chrome (CDP).
// Playwright recordVideo graba a píxeles CSS (borroso en móvil); el screencast
// entrega los fotogramas a la densidad real (3x → 1290×2796).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * Graba `page` mientras corre `steps()` y deja `file` (MP4 H.264, 30 fps CFR).
 * El screencast solo emite fotogramas cuando la página cambia, así que cada
 * fotograma dura hasta el siguiente (concat demuxer con duraciones).
 */
export async function record(page, file, steps, { tail = 0.8, width = 1290, height = 2796 } = {}) {
  const dir = `${file}.frames`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const name = `f${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(data, 'base64'));
    frames.push({ name, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
  await page.waitForTimeout(400);
  await steps();
  await page.waitForTimeout(tail * 1000);
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  if (!frames.length) throw new Error(`Sin fotogramas para ${file}`);
  const lines = ['ffconcat version 1.0'];
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : end;
    lines.push(`file '${f.name}'`, `duration ${Math.max(next - f.t, 1 / 30).toFixed(4)}`);
  });
  lines.push(`file '${frames[frames.length - 1].name}'`);
  fs.writeFileSync(path.join(dir, 'list.ffconcat'), lines.join('\n'));
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.ffconcat'),
    '-vf', `fps=30,scale=${width}:-2:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', file]);
  fs.rmSync(dir, { recursive: true, force: true });
  return { file, frames: frames.length, seconds: +(end - frames[0].t).toFixed(2) };
}

// Toque visible con la estética de QuinApp: círculo amarillo con borde de tinta que se expande.
export async function tap(page, locator, { pause = 350 } = {}) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box) {
    await page.evaluate(({ x, y }) => {
      const d = document.createElement('div');
      d.setAttribute('aria-hidden', 'true');
      Object.assign(d.style, {
        position: 'fixed', left: `${x - 26}px`, top: `${y - 26}px`, width: '52px', height: '52px', borderRadius: '50%',
        background: 'rgba(255,226,52,.85)', border: '3px solid #0d0d0d', zIndex: 2147483647, pointerEvents: 'none',
        transform: 'scale(.4)', opacity: '1', transition: 'transform 380ms cubic-bezier(.2,.9,.3,1.4), opacity 380ms ease 260ms',
      });
      document.body.appendChild(d);
      requestAnimationFrame(() => { d.style.transform = 'scale(1)'; d.style.opacity = '0'; });
      setTimeout(() => d.remove(), 900);
    }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await page.waitForTimeout(160);
  }
  await locator.click();
  await page.waitForTimeout(pause);
}

// Escritura a ritmo humano en un campo.
export async function typeInto(page, locator, text, { delay = 55 } = {}) {
  await tap(page, locator, { pause: 150 });
  await locator.pressSequentially(text, { delay });
}

// Scroll suave (el screencast captura el movimiento).
export async function smoothScroll(page, y, ms = 900) {
  await page.evaluate(({ y, ms }) => new Promise((done) => {
    const from = window.scrollY, start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / ms), e = 1 - Math.pow(1 - k, 3);
      window.scrollTo(0, from + (y - from) * e);
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  }), { y, ms });
}
