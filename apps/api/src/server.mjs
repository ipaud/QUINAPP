import http from 'node:http';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import QRCode from 'qrcode';
import { migrate, dbPath } from './data/db.mjs';
import { buildCardsPdf } from './lib/pdf-cards.mjs';

// Punk model: title and number come from the print panel; trimmed here, sanitised in pdf-punk.
function punkOptions(src = {}) {
  if (src.preset !== 'punk') return {};
  return { preset: 'punk', title: String(src.title ?? '').slice(0, 40), label: String(src.label ?? '').slice(0, 8) };
}
import { normalizeSongKey } from './lib/songs.mjs';
import { countCompletedLines } from '../../../packages/core/src/index.mjs';
import { decodeAndVerifyQrQuery } from './lib/qr.mjs';
import { getSseSet, broadcast, startSsePing } from './lib/realtime.mjs';
import {
  createSession,
  getSession,
  createCards,
  drawNextSong,
  peekNextSong,
  undoLastDraw,
  evaluateClaim,
  importSongsToSession,
  getCard,
  listCards,
  listDrawnSongs,
  listAuditLogs,
  authorizeOperator,
  resetSessionRound,
  deleteSession,
  analyzeSongsQuality,
} from './data/repository.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, '../../web');
const ASSETS_ROOT = path.resolve(__dirname, '../assets'); // /fonts/* only

migrate();

// QuinApp's own Spotify app, shipped with every install so hosts only press
// "Connectar" and log in with their account (Premium for in-app playback).
// A PKCE Client ID is public by design: it grants no access on its own.
// SPOTIFY_CLIENT_ID overrides it for self-hosted builds.
const BUILTIN_SPOTIFY_CLIENT_ID = '55fd39eb5e914973affb017f5b9d1fd6';

const sseClients = new Map();
const serverStartedAt = Date.now();

const SSE_PING_INTERVAL_MS = 15_000;
const BODY_SIZE_LIMIT = 20_000_000;
const RATE_WINDOW_MS = 60_000;

// ── Rate limiter ──────────────────────────────────────────────────────────────
// Simple in-memory sliding-window rate limiter (per IP, per key).
// Not persistent across restarts; good enough for a local/LAN server.
const _rateBuckets = new Map(); // key → [timestamps]

function operatorAuth(req, body = {}) {
  return {
    token: String(req.headers['x-quinapp-operator'] || ''),
    adminPin: String(body.adminPin || req.headers['x-quinapp-admin-pin'] || ''),
  };
}

function rateLimit(ip, key, maxHits, windowMs) {
  const bucketKey = `${key}::${ip}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (_rateBuckets.get(bucketKey) || []).filter((t) => t > cutoff);
  hits.push(now);
  _rateBuckets.set(bucketKey, hits);
  if (hits.length > maxHits) {
    throw new Error(`Massa peticions. Torna a intentar-ho en uns moments.`);
  }
}

// Clean stale buckets every 5 minutes to avoid unbounded memory growth.
setInterval(() => {
  const cutoff = Date.now() - 5 * 60 * 1000;
  for (const [k, hits] of _rateBuckets) {
    const fresh = hits.filter((t) => t > cutoff);
    if (fresh.length === 0) _rateBuckets.delete(k);
    else _rateBuckets.set(k, fresh);
  }
}, 5 * 60 * 1000).unref();

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

// ── Security helpers ────────────────────────────────────────────────────────────
// Només l'SDK de Spotify es carrega d'un host extern; jsQR i qrcode són locals/servidor.
const CDN_SCRIPTS = 'https://sdk.scdn.co';

// Content-Security-Policy. Inline <script> in server-rendered pages is allowed only
// via a per-response nonce, so injected markup (stored XSS) cannot execute.
function cspHeader(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${CDN_SCRIPTS}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: https:",
    "media-src 'self' https://*.scdn.co https://*.spotify.com",
    "connect-src 'self' https://*.spotify.com wss://*.spotify.com https://*.scdn.co https://www.googleapis.com",
    "frame-src https://open.spotify.com https://sdk.scdn.co",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self' https://accounts.spotify.com",
  ].join('; ');
}

function htmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// JSON safe to embed inside a <script> block: neutralizes </script> breakout and
// the JS line/paragraph separators that are valid string chars but illegal in JSON.
function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function jsStringLiteral(value) {
  return jsonForScript(String(value ?? ''));
}

// Shared by every phone page. Fonts and styles come from this server: a hall may have no internet.
const pageHead = (title) => `<meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="theme-color" content="#ffe234" />
  <title>${htmlEscape(title)} · QuinApp</title>
  <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
  <link rel="stylesheet" href="/brand/brand.css" />`;

const appBar = (label = '') => `<header class="appbar"><img src="/brand/logo.svg" width="77" height="36" alt="QuinApp" />${label && `<span>${label}</span>`}</header>`;

function sendHtml(res, html, nonce) {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': cspHeader(nonce),
  });
  res.end(html);
}

// Player-facing dead end (phone): a readable page instead of raw JSON.
function sendPlayerError(res, status, title, message) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': cspHeader(randomBytes(16).toString('base64')),
  });
  res.end(`<!doctype html>
<html lang="ca">
<head>
  ${pageHead(title)}
  <style>main{max-width:480px;margin:24px auto;width:calc(100% - 32px)}h1{margin-bottom:8px}</style>
</head>
<body>
  ${appBar()}
  <main class="panel">
    <h1>${htmlEscape(title)}</h1>
    <p>${htmlEscape(message)}</p>
  </main>
</body>
</html>`);
}

function sanitizeFilename(name) {
  return String(name || 'file').replace(/[^A-Za-z0-9._-]/g, '_');
}

// Restrict server-side probe to loopback / RFC1918 / link-local to avoid SSRF.
function isPrivateHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (h === 'localhost' || h === '::1') return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function sendBinary(res, status, type, bytes, fileName) {
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Disposition': `attachment; filename="${sanitizeFilename(fileName)}"`,
  });
  res.end(Buffer.from(bytes));
}

function notFound(res) {
  json(res, 404, { error: 'Aquesta pàgina no existeix' });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > BODY_SIZE_LIMIT) {
        reject(new Error('Fitxer massa gran'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Petició no vàlida'));
      }
    });
    req.on('error', reject);
  });
}

function detectPlaylistProvider(url) {
  if (/youtube\.com\/playlist/.test(url) || /[?&]list=/.test(url)) return 'youtube';
  if (/open\.spotify\.com\/playlist\//.test(url) || /spotify:playlist:/.test(url)) return 'spotify';
  return 'unknown';
}

function parseYouTubePlaylistId(url) {
  try {
    const u = new URL(url);
    const id = u.searchParams.get('list');
    return id || null;
  } catch {
    return null;
  }
}

function parseSpotifyPlaylistId(url) {
  const m = String(url).match(/playlist\/([A-Za-z0-9]+)(?:\?|$)/);
  if (m?.[1]) return m[1];
  const m2 = String(url).match(/spotify:playlist:([A-Za-z0-9]+)/);
  return m2?.[1] || null;
}

// Header names in Catalan, Spanish or English, with or without accents.
const ARTIST_HEADER = /artist|artista/;
const TITLE_HEADER = /title|t[ií]tol|t[ií]tulo|can[cç][oó]|canci[oó]n/;

function parseCSV(text) {
  const rows = [];
  let cur = '';
  let inQ = false;
  let row = [];
  // Normalitzar line endings: \r\n i \r → \n (evita files duplicades amb Windows CSVs)
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const nx = src[i + 1];

    if (inQ) {
      if (ch === '"' && nx === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQ = true;
    } else if (ch === ',' || ch === ';') {
      row.push(cur.trim());
      cur = '';
    } else if (ch === '\n') {
      if (cur !== '' || row.length) {
        row.push(cur.trim());
        rows.push(row);
        row = [];
        cur = '';
      }
    } else {
      cur += ch;
    }
  }

  if (cur !== '' || row.length) {
    row.push(cur.trim());
    rows.push(row);
  }

  const header = rows[0]?.map((h) => String(h).toLowerCase()) || [];
  const hA = header.findIndex((h) => ARTIST_HEADER.test(h));
  const hT = header.findIndex((h) => TITLE_HEADER.test(h));
  const start = hA > -1 && hT > -1 ? 1 : 0;

  const songs = [];
  for (let i = start; i < rows.length; i += 1) {
    const r = rows[i];
    const artist = (hA > -1 ? r[hA] : r[0]) || '';
    const title = (hT > -1 ? r[hT] : r[1]) || '';
    if (artist || title) songs.push({ artist: artist || '(sense artista)', title: title || '(sense títol)' });
  }
  return songs;
}

async function parseXlsxBase64(base64) {
  let buf;
  try {
    buf = Buffer.from(base64, 'base64');
  } catch {
    throw new Error('Base64 invàlid');
  }
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buf);
  } catch {
    throw new Error('Fitxer XLSX invàlid o corrupte');
  }
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];

  const songs = [];
  worksheet.eachRow((row, rowNumber) => {
    const artist = String(row.getCell(1)?.value || '').trim();
    const title = String(row.getCell(2)?.value || '').trim();
    if (rowNumber === 1) {
      const hArtist = artist.toLowerCase();
      const hTitle = title.toLowerCase();
      const looksLikeHeader =
        ARTIST_HEADER.test(hArtist) &&
        TITLE_HEADER.test(hTitle);
      if (looksLikeHeader) return;
    }
    if (artist || title) {
      songs.push({ artist: artist || '(sense artista)', title: title || '(sense títol)' });
    }
  });
  return songs;
}

async function fetchYouTubePlaylistSongs(url, apiKey) {
  if (!apiKey) throw new Error('Cal una clau de YouTube per importar aquesta llista');
  const playlistId = parseYouTubePlaylistId(url);
  if (!playlistId) throw new Error('Aquest enllaç no és d’una llista de YouTube');

  const songs = [];
  let pageToken = '';
  do {
    const endpoint = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
    endpoint.searchParams.set('part', 'snippet');
    endpoint.searchParams.set('maxResults', '50');
    endpoint.searchParams.set('playlistId', playlistId);
    endpoint.searchParams.set('key', apiKey);
    if (pageToken) endpoint.searchParams.set('pageToken', pageToken);

    const res = await fetch(endpoint);
    if (!res.ok) throw new Error(`YouTube no ha deixat llegir la llista (error ${res.status})`);
    const data = await res.json();

    (data.items || []).forEach((item) => {
      const s = item?.snippet || {};
      const full = String(s.title || '').trim();
      const parts = full.split(/\s[-–—]\s/);
      const artist = parts.length >= 2 ? parts[0] : String(s.videoOwnerChannelTitle || '(sense artista)');
      const title = parts.length >= 2 ? parts.slice(1).join(' - ') : String(full || '(sense títol)');
      const vid = s.resourceId?.videoId || null;
      const songUrl = vid ? `https://www.youtube.com/watch?v=${vid}` : null;
      songs.push({ artist, title, provider: 'youtube', url: songUrl });
    });
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return songs;
}

async function fetchSpotifyPlaylistSongs(url, token) {
  if (!token) throw new Error('Connecta Spotify primer');
  const playlistId = parseSpotifyPlaylistId(url);
  if (!playlistId) throw new Error('Aquest enllaç no és d’una llista de Spotify');

  const songs = [];
  let nextUrl = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`;
  while (nextUrl) {
    const res = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Spotify no ha deixat llegir la llista (error ${res.status}). Comprova que sigui pública.`);
    const data = await res.json();
    (data.items || []).forEach((it) => {
      const tr = it?.track;
      if (!tr) return;
      const artist = tr?.artists?.[0]?.name || '(sense artista)';
      const title = tr?.name || '(sense títol)';
      const songUrl = tr?.external_urls?.spotify || null;
      const uri = tr?.uri || null;
      songs.push({ artist, title, provider: 'spotify', url: songUrl, uri });
    });
    nextUrl = data.next || null;
  }
  return songs;
}

function getRealtimeSnapshot(pin) {
  const session = getSession(pin);
  if (!session) return null;
  const drawn = listDrawnSongs(pin);
  return {
    session,
    cardsCount: listCards(pin).length,
    drawnCount: drawn.length,
    lastSong: drawn.length ? drawn[drawn.length - 1] : null,
    ts: Date.now(),
  };
}

function computeCardValidation(pin, card) {
  const drawn = listDrawnSongs(pin);
  const drawnKeys = new Set(drawn.map(normalizeSongKey));
  const total = card.songs.length;
  const missing = [];
  const marked = new Set();
  card.songs.forEach((song, idx) => {
    if (drawnKeys.has(normalizeSongKey(song))) {
      marked.add(idx);
    } else {
      missing.push({ artist: song.artist, title: song.title });
    }
  });
  const matched = marked.size;
  const { rows, cols } = getSession(pin);
  const lines = countCompletedLines(marked, rows, cols);
  return {
    pin,
    cardId: card.id,
    cardNumber: card.number,
    // valid = cartó ple (QUINA). Una línia guanyadora és lines >= 1, no "no vàlid".
    valid: matched === total,
    lines,
    matched,
    total,
    missingSample: missing.slice(0, 8),
    missingCount: missing.length,
    checkedAt: Date.now(),
  };
}

function renderValidateCardHtml(nonce) {
  return `<!doctype html>
<html lang="ca">
<head>
  ${pageHead('Validar cartó')}
  <style>
    .wrap{max-width:560px;margin:0 auto;padding:24px 16px}
    .badge{padding:20px 16px;border:var(--border);border-bottom:0;font-size:56px;text-align:center}
    .badge.valid{background:var(--accent)}
    .badge.line{background:var(--live)}
    .badge.invalid{background:var(--brand)}
    .badge.loading{background:var(--panel)}
    .progress{font-size:20px;font-weight:700}
    .meta{margin-top:4px}
    .missing{margin-top:20px;border-top:var(--border);padding-top:16px}
    .missing h2{font-size:20px;margin-bottom:8px}
    ul{list-style:none}
    li{padding:4px 0}
    .btn{width:100%;margin-top:20px}
    .refresh{margin-top:12px;font-size:14px;color:var(--muted)}
  </style>
</head>
<body>
  ${appBar('Validar cartó')}
  <main class="wrap">
    <h1 id="badge" class="badge loading" role="status" aria-live="polite">Mirant…</h1>
    <section class="panel">
      <p class="progress" id="progress"></p>
      <p class="meta" id="metaCard"></p>
      <div class="missing" id="missingWrap" hidden>
        <h2>Encara han de sonar</h2>
        <ul id="missingList"></ul>
      </div>
      <a id="playLink" class="btn btn-primary big-btn" hidden>Jugar amb el mòbil</a>
    </section>
    <p class="refresh" id="metaChecked"></p>
  </main>
  <script nonce="${nonce}">
    const params = new URLSearchParams(location.search);
    const d = params.get('d');
    const s = params.get('s');
    const badgeEl = document.getElementById('badge');
    const progressEl = document.getElementById('progress');
    const cardEl = document.getElementById('metaCard');
    const checkedEl = document.getElementById('metaChecked');
    const missingWrap = document.getElementById('missingWrap');
    const missingList = document.getElementById('missingList');
    async function refresh(){
      try{
        const res = await fetch('/api/validate-card?d='+encodeURIComponent(d||'')+'&s='+encodeURIComponent(s||''));
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || 'No es pot validar');
        const verdict = data.valid ? ['Quina!', 'valid'] : data.lines > 0 ? ['Línia!', 'line'] : ['Encara no', 'invalid'];
        badgeEl.textContent = verdict[0];
        badgeEl.className = 'badge ' + verdict[1];
        const playLink = document.getElementById('playLink');
        playLink.href = '/play-card?pin=' + encodeURIComponent(data.pin) + '&card=' + encodeURIComponent(data.cardId);
        playLink.hidden = false;
        progressEl.textContent = 'Han sonat ' + data.matched + ' de ' + data.total + ' cançons del cartó.';
        cardEl.textContent = 'Cartó ' + data.cardNumber + ' · PIN ' + data.pin;
        checkedEl.textContent = 'Actualitzat: ' + new Date(data.checkedAt).toLocaleTimeString();
        missingList.innerHTML = '';
        const missing = data.missingSample || [];
        if(!data.valid && missing.length){
          missingWrap.hidden = false;
          missing.forEach((song)=>{const li=document.createElement('li');const b=document.createElement('strong');b.textContent=song.title;li.append(b,' · '+song.artist);missingList.appendChild(li);});
        } else {
          missingWrap.hidden = true;
        }
      }catch(err){
        badgeEl.textContent = 'No es pot validar';
        badgeEl.className = 'badge invalid';
        progressEl.textContent = err.message;
      }
    }
    refresh();
    setInterval(refresh, 4000);
  </script>
</body>
</html>`;
}

function renderValidateBatchHtml(nonce) {
  return `<!doctype html>
<html lang="ca">
<head>
  ${pageHead('Escàner de cartons')}
  <style>
    .wrap{max-width:980px;margin:0 auto;padding:24px 16px 44px}
    .head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:20px}
    .head-actions,.controls{display:flex;gap:8px;flex-wrap:wrap}
    .controls{margin-top:12px}
    .hint,.small,.summary{font-size:14px;color:var(--muted)}
    /* Two panels, one line between them. */
    .grid{display:grid;grid-template-columns:360px 1fr;gap:3px;padding:3px;background:var(--ink)}
    .grid .panel{border:0;min-width:0;padding:16px}
    @media(max-width:900px){.grid{grid-template-columns:minmax(0,1fr)}}
    video{display:block;width:100%;aspect-ratio:3/4;background:var(--ink)}
    .btn svg{width:18px;height:18px;flex-shrink:0}
    input,select{border:var(--border);border-radius:0;background:var(--bg);color:var(--ink);padding:10px 12px;width:100%;min-height:44px}
    .status{margin-top:12px;font-weight:700}
    .label{display:block;font-size:14px;font-weight:500;margin:16px 0 4px}
    .filters{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
    .list{margin-top:12px;max-height:72vh;overflow:auto}
    .item{border-top:var(--border);padding:12px 0}
    .top{display:flex;justify-content:space-between;gap:8px;align-items:center}
    .badge{font-size:24px;padding:2px 10px}
    .item.ok .badge{background:var(--accent)}
    .item.line .badge{background:var(--live)}
    .item.bad .badge{background:var(--brand)}
    .meta{margin-top:8px}
    .actions{margin-top:8px}
    ul{margin-top:8px;list-style:none;font-size:14px}
  </style>
</head>
<body>
  ${appBar('Escàner')}
  <main class="wrap">
    <div class="head">
      <div>
        <h1>Escàner de cartons</h1>
        <div class="hint">Un QR darrere l’altre: aquí veus quin cartó canta i quin no.</div>
      </div>
      <div class="head-actions">
        <button id="exportCsvBtn" class="btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg> Exportar CSV</button>
        <button id="clearBtn" class="btn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg> Esborrar resultats</button>
      </div>
    </div>
    <section class="grid">
      <div class="panel">
        <video id="video" autoplay playsinline muted></video>
        <div class="controls">
          <button id="startBtn" class="btn btn-primary"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg> Obrir la càmera</button>
          <button id="stopBtn" class="btn" disabled>Aturar</button>
          <button id="photoBtn" class="btn btn-accent"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg> Fer foto del QR</button>
        </div>
        <div class="status" id="status" role="status" aria-live="polite">A punt.</div>
        <label class="label" for="manualInput">O enganxa l’enllaç del QR</label>
        <input id="manualInput" placeholder="https://…" type="url" autocapitalize="off" spellcheck="false" />
        <input id="photoInput" type="file" accept="image/*" capture="environment" hidden />
        <div class="controls">
          <button id="manualBtn" class="btn">Comprovar enllaç</button>
        </div>
      </div>
      <div class="panel">
        <div class="filters">
          <select id="filterStatus" aria-label="Filtrar per estat">
            <option value="all">Tots</option>
            <option value="invalid">Els que encara no</option>
            <option value="valid">Línia o quina</option>
          </select>
          <select id="filterWindow" aria-label="Filtrar per temps">
            <option value="all">Tot el temps</option>
            <option value="5">Últims 5 min</option>
            <option value="15">Últims 15 min</option>
          </select>
        </div>
        <div id="summary" class="summary">0 resultats</div>
        <div id="results" class="list"></div>
      </div>
    </section>
  </main>
  <script nonce="${nonce}">
    const video = document.getElementById('video');
    const statusEl = document.getElementById('status');
    const resultsEl = document.getElementById('results');
    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    const clearBtn = document.getElementById('clearBtn');
    const manualInput = document.getElementById('manualInput');
    const manualBtn = document.getElementById('manualBtn');
    const photoBtn = document.getElementById('photoBtn');
    const photoInput = document.getElementById('photoInput');
    const filterStatus = document.getElementById('filterStatus');
    const filterWindow = document.getElementById('filterWindow');
    const summaryEl = document.getElementById('summary');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const seen = new Map();
    const rows = [];
    let stream = null;
    let timer = null;
    let detector = null;
    let jsQrFn = null;
    let scanCanvas = null;
    let scanCtx = null;
    let audioCtx = null;

    function setStatus(text){ statusEl.textContent = text; }
    function isLocalhostHost() {
      const h = String(location.hostname || '').toLowerCase();
      return h === 'localhost' || h === '127.0.0.1' || h === '::1';
    }
    async function ensureJsQr(){
      if(jsQrFn) return jsQrFn;
      if(typeof window.jsQR === 'function'){
        jsQrFn = window.jsQR;
        return jsQrFn;
      }
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/vendor/jsQR.js';
        s.async = true;
        s.onload = resolve;
        s.onerror = () => reject(new Error('No es pot carregar la llibreria QR'));
        document.head.appendChild(s);
      });
      if(typeof window.jsQR !== 'function') throw new Error('Llibreria QR no disponible');
      jsQrFn = window.jsQR;
      return jsQrFn;
    }
    function loadImageFromFile(file){
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('No es pot llegir la imatge'));
          img.src = String(reader.result || '');
        };
        reader.onerror = () => reject(new Error('No es pot llegir el fitxer'));
        reader.readAsDataURL(file);
      });
    }
    async function decodeQrFromImageFile(file){
      if(!file) return null;
      const jsqr = await ensureJsQr();
      const img = await loadImageFromFile(file);
      if(!scanCanvas){
        scanCanvas = document.createElement('canvas');
        scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
      }
      if(!scanCtx) throw new Error('Canvas no disponible');
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if(!w || !h) throw new Error('Imatge no vàlida');
      scanCanvas.width = w;
      scanCanvas.height = h;
      scanCtx.drawImage(img, 0, 0, w, h);
      const data = scanCtx.getImageData(0, 0, w, h);
      const qr = jsqr(data.data, w, h, { inversionAttempts: 'attemptBoth' });
      return qr?.data || null;
    }
    function ensureAudio(){
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if(!Ctx) return null;
      if(!audioCtx) audioCtx = new Ctx();
      if(audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
      return audioCtx;
    }
    function beep(freq, duration, at){
      const ctx = ensureAudio();
      if(!ctx) return;
      const now = ctx.currentTime + (at || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }
    function playFeedback(valid){
      try{
        if(valid){
          beep(920, 0.09, 0);
          if(navigator.vibrate) navigator.vibrate(70);
        }else{
          beep(240, 0.1, 0);
          beep(190, 0.12, 0.14);
          if(navigator.vibrate) navigator.vibrate([60,45,60]);
        }
      }catch{}
    }
    function extractDs(raw){
      try{
        const u = raw.startsWith('http') ? new URL(raw) : new URL(raw, location.origin);
        const d = u.searchParams.get('d');
        const s = u.searchParams.get('s');
        if (d && s) return {d,s};
      }catch{}
      return null;
    }
    function shouldProcess(key){
      const now = Date.now();
      const last = seen.get(key) || 0;
      if (now - last < 5000) return false;
      seen.set(key, now);
      return true;
    }
    function applyFilters(){
      const mode = filterStatus.value;
      const win = filterWindow.value;
      const now = Date.now();
      let shown = 0;
      const all = Array.from(resultsEl.children);
      for(const item of all){
        const isValid = item.dataset.valid === '1';
        const ts = Number(item.dataset.ts || 0);
        let ok = true;
        if(mode === 'valid') ok = isValid;
        if(mode === 'invalid') ok = !isValid;
        if(ok && win !== 'all'){
          const maxAgeMs = Number(win) * 60 * 1000;
          ok = (now - ts) <= maxAgeMs;
        }
        item.hidden = !ok;
        if(ok) shown += 1;
      }
      summaryEl.textContent = shown + ' visibles / ' + all.length + ' totals';
    }
    function csvEscape(value){
      const text = String(value ?? '');
      if(/[",\\n\\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
      return text;
    }
    function exportCsv(){
      if(!rows.length){
        setStatus('Encara no hi ha resultats per exportar.');
        return;
      }
      const header = ['timestamp','pin','cardNumber','result','matched','total','missing'];
      const lines = [header.join(',')];
      for(const row of rows){
        lines.push([
          new Date(row.checkedAt).toISOString(),
          row.pin,
          row.cardNumber,
          row.result,
          row.matched,
          row.total,
          row.missing.join(' | ')
        ].map(csvEscape).join(','));
      }
      const csv = lines.join('\\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ts = new Date().toISOString().replace(/[.:]/g, '-');
      a.href = url;
      a.download = 'validate-batch-' + ts + '.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus('CSV exportat.');
    }
    function renderResult(data){
      const item = document.createElement('article');
      const winner = data.valid || data.lines > 0;
      const verdict = data.valid ? 'Quina' : data.lines > 0 ? 'Línia' : 'Encara no';
      item.className = 'item ' + (data.valid ? 'ok' : data.lines > 0 ? 'line' : 'bad');
      item.dataset.valid = winner ? '1' : '0';
      item.dataset.ts = String(data.checkedAt || Date.now());
      const top = document.createElement('div'); top.className = 'top';
      const t1 = document.createElement('div');
      t1.className = 'badge display';
      t1.textContent = verdict;
      const t2 = document.createElement('div');
      t2.className = 'small';
      t2.textContent = new Date(data.checkedAt || Date.now()).toLocaleTimeString();
      top.append(t1,t2);
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = 'Cartó ' + data.cardNumber + ' · PIN ' + data.pin + ' · han sonat ' + data.matched + ' de ' + data.total;
      item.append(top, meta);
      if(data.validationUrl){
        item.dataset.validationUrl = data.validationUrl;
      }
      if(!winner && Array.isArray(data.missingSample) && data.missingSample.length){
        const ul = document.createElement('ul');
        data.missingSample.forEach((s)=>{const li=document.createElement('li');const b=document.createElement('strong');b.textContent=s.title;li.append(b,' · '+s.artist);ul.appendChild(li);});
        item.appendChild(ul);
      }
      if(data.validationUrl){
        const actions = document.createElement('div');
        actions.className = 'actions';
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn';
        copyBtn.dataset.action = 'copy-link';
        copyBtn.textContent = 'Copiar enllaç';
        actions.appendChild(copyBtn);
        item.appendChild(actions);
      }
      resultsEl.prepend(item);
      rows.unshift({
        checkedAt: Number(data.checkedAt || Date.now()),
        pin: data.pin || '',
        cardNumber: data.cardNumber || '',
        result: verdict,
        matched: Number(data.matched || 0),
        total: Number(data.total || 0),
        missing: Array.isArray(data.missingSample) ? data.missingSample.map((s)=> (s.artist || '') + ' - ' + (s.title || '')) : [],
      });
      playFeedback(winner);
      setStatus(verdict + ' · Cartó ' + data.cardNumber);
      applyFilters();
    }
    async function validateDs(d,s){
      const key = d + '::' + s;
      if (!shouldProcess(key)) return;
      const res = await fetch('/api/validate-card?d='+encodeURIComponent(d)+'&s='+encodeURIComponent(s));
      const data = await res.json().catch(()=>({error:'Resposta no vàlida'}));
      if(!res.ok) throw new Error(data.error || 'No es pot validar');
      renderResult({ ...data, validationUrl: location.origin + '/validate-card?d=' + encodeURIComponent(d) + '&s=' + encodeURIComponent(s) });
    }
    async function processRaw(raw){
      const q = extractDs(raw);
      if(!q){ setStatus('Aquest QR no és d’un cartó de QuinApp.'); return; }
      try{
        await validateDs(q.d, q.s);
      }catch(err){
        setStatus(err.message);
      }
    }
    async function scanFrame(){
      if(!video.videoWidth) return;
      try{
        if(detector){
          const barcodes = await detector.detect(video);
          for(const code of barcodes){
            const raw = code.rawValue || '';
            if(raw) await processRaw(raw);
          }
          return;
        }
        if(!scanCanvas){
          scanCanvas = document.createElement('canvas');
          scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
        }
        if(!scanCtx) return;
        const w = video.videoWidth;
        const h = video.videoHeight;
        if(!w || !h) return;
        scanCanvas.width = w;
        scanCanvas.height = h;
        scanCtx.drawImage(video, 0, 0, w, h);
        const img = scanCtx.getImageData(0, 0, w, h);
        const qr = jsQrFn ? jsQrFn(img.data, w, h, { inversionAttempts: 'attemptBoth' }) : null;
        if(qr?.data){
          await processRaw(qr.data);
        }
      }catch{}
    }
    async function startCam(){
      if(!navigator.mediaDevices?.getUserMedia){
        setStatus('Aquest navegador no pot obrir la càmera. Fes una foto del QR o enganxa’n l’enllaç.');
        return;
      }
      const secureLike = window.isSecureContext || isLocalhostHost();
      if(!secureLike){
        setStatus('La càmera necessita una connexió segura (https). Obre l’enllaç amb https o fes servir «Fer foto del QR».');
      }
      detector = null;
      if('BarcodeDetector' in window){
        try{
          detector = new BarcodeDetector({ formats: ['qr_code'] });
          setStatus('Escanejant…');
        }catch{
          detector = null;
        }
      }
      if(!detector){
        await ensureJsQr();
        setStatus('Escanejant…');
      }
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio:false });
      video.srcObject = stream;
      startBtn.disabled = true; stopBtn.disabled = false;
      timer = setInterval(scanFrame, 450);
    }
    function stopCam(){
      if(timer){ clearInterval(timer); timer = null; }
      if(stream){ stream.getTracks().forEach(t=>t.stop()); stream = null; }
      detector = null;
      video.srcObject = null;
      startBtn.disabled = false; stopBtn.disabled = true;
      setStatus('Càmera aturada.');
    }
    startBtn.addEventListener('click', async()=>{ try{ await startCam(); }catch(e){ setStatus(e.message || 'No es pot obrir la càmera'); }});
    stopBtn.addEventListener('click', stopCam);
    clearBtn.addEventListener('click', ()=>{
      if(rows.length && !confirm('Esborrar ' + rows.length + ' resultats? Exporta el CSV abans si els necessites.')) return;
      resultsEl.innerHTML=''; rows.length = 0; seen.clear(); applyFilters();
    });
    exportCsvBtn.addEventListener('click', exportCsv);
    resultsEl.addEventListener('click', async (event) => {
      const btn = event.target.closest('button[data-action="copy-link"]');
      if(!btn) return;
      const article = btn.closest('.item');
      const link = article?.dataset?.validationUrl || '';
      if(!link){
        setStatus('Aquest resultat no té enllaç.');
        return;
      }
      try{
        if(navigator.clipboard?.writeText){
          await navigator.clipboard.writeText(link);
        }else{
          const temp = document.createElement('input');
          temp.value = link;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }
        setStatus('Enllaç copiat.');
      }catch{
        setStatus('No s’ha pogut copiar l’enllaç.');
      }
    });
    manualBtn.addEventListener('click', ()=> processRaw(manualInput.value.trim()));
    photoBtn?.addEventListener('click', () => {
      if(!photoInput) return;
      photoInput.value = '';
      photoInput.click();
    });
    photoInput?.addEventListener('change', async () => {
      const file = photoInput.files?.[0];
      if(!file) return;
      try{
        setStatus('Mirant la foto…');
        const raw = await decodeQrFromImageFile(file);
        if(!raw){
          setStatus('No es veu cap QR a la foto. Torna-ho a provar de més a prop.');
          return;
        }
        await processRaw(raw);
      }catch(err){
        setStatus(err.message || 'No es pot processar la foto');
      }
    });
    filterStatus.addEventListener('change', applyFilters);
    filterWindow.addEventListener('change', applyFilters);
    applyFilters();
  </script>
</body>
</html>`;
}

function renderPlayCardHtml(pin, card, nonce, cols = 5) {
  const safeCols = Math.max(1, Math.min(8, Number(cols) || 5));
  return `<!doctype html>
<html lang="ca">
<head>
  ${pageHead(`Cartó ${card.number}`)}
  <style>
    .wrap{max-width:640px;margin:0 auto;padding:16px 12px 44px}
    .head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
    .now{margin:12px 0;padding:12px 16px;background:var(--accent);border:var(--border);text-align:center}
    .now .display{font-size:28px;overflow-wrap:anywhere}
    .tip,.status{min-height:32px;margin-top:12px;text-align:center;font-size:22px}
    .actions{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
    .actions .btn{min-height:60px;padding-inline:4px}
    @media(max-width:350px){.actions .btn{font-size:20px}}
  </style>
</head>
<body>
  ${appBar()}
  <main class="wrap">
    <div class="head"><h1>Cartó ${htmlEscape(card.number)}</h1><span>PIN ${htmlEscape(pin)}</span></div>
    <div class="now" role="status" aria-live="polite">
      <p>Sona ara</p>
      <p id="nowTitle" class="display">Encara res</p>
      <p id="nowArtist">Orelles a punt!</p>
    </div>
    <div id="grid"></div>
    <p id="tip" class="tip display" role="status" aria-live="polite"></p>
    <div class="actions">
      <button id="claimLine" class="btn btn-accent big-btn" type="button">Cantar línia</button>
      <button id="claimBingo" class="btn btn-primary big-btn" type="button">Cantar quina</button>
    </div>
    <p id="status" class="status display" role="status" aria-live="polite"></p>
  </main>

  <script type="module" nonce="${nonce}">
    import { buildCarto } from '/brand/carto.js';
    const pin = ${jsStringLiteral(pin)};
    const cardId = ${jsStringLiteral(card.id)};
    const cardSongs = ${jsonForScript(card.songs)};
    // Only the player marks the card: a tap toggles a cell, nothing is marked
    // automatically when a song plays. Mistakes stay until the player fixes
    // them; the server checks claims against the songs actually drawn.
    const marksKey = \`quinapp-\${pin}-\${cardId}-marks\`;
    let marked = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(marksKey) || '[]');
      if (Array.isArray(saved)) saved.forEach(idx => { if (Number.isInteger(idx) && idx >= 0 && idx < cardSongs.length) marked.add(idx); });
    } catch {}
    let drawnSongs = [];
    let eventSource = null;

    const paint = buildCarto(document.getElementById('grid'), cardSongs, ${safeCols}, toggleMark);
    renderGrid();

    function renderGrid() {
      const lines = paint(marked);
      document.getElementById('tip').textContent = marked.size === cardSongs.length
        ? 'Tens quina. Crida-ho fort!'
        : lines ? 'Tens línia. Crida-ho fort!' : '';
    }

    function toggleMark(idx) {
      if (marked.has(idx)) {
        marked.delete(idx);
      } else {
        marked.add(idx);
      }
      try { localStorage.setItem(marksKey, JSON.stringify([...marked])); } catch {}
      renderGrid();
    }

    function updateNowPlaying() {
      const last = drawnSongs[drawnSongs.length - 1];
      document.getElementById('nowTitle').textContent = last ? last.title : 'Encara res';
      document.getElementById('nowArtist').textContent = last ? last.artist : 'Orelles a punt!';
    }

    async function claim(type) {
      const status = document.getElementById('status');
      status.textContent = 'Ho comprovem…';
      try {
        const res = await fetch(\`/api/sessions/\${pin}/claims\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId, type })
        });
        const data = await res.json();
        if (res.ok) {
          const label = type === 'linea' ? 'Línia' : 'Quina';
          status.textContent = data.valid ? \`\${label} bona! Ensenya-ho al locutor.\` : \`Encara no tens \${label.toLowerCase()}: falten cançons per sonar.\`;
        } else {
          status.textContent = data.error || 'No s’ha pogut comprovar. Torna-ho a provar.';
        }
      } catch (err) {
        status.textContent = 'No s’ha enviat. Mira si tens connexió i torna-ho a provar.';
      }
      // The result stays on screen so the player can show it to the host.
    }

    function refreshDrawn() {
      fetch(\`/api/sessions/\${pin}/drawn\`)
        .then(r => r.json())
        .then(d => {
          drawnSongs = d.drawn || [];
          updateNowPlaying();
        })
        .catch(() => {});
    }

    function connectSSE() {
      if (eventSource) eventSource.close();
      eventSource = new EventSource(\`/api/sessions/\${pin}/events\`);
      // Server emits named SSE events, so onmessage (default 'message') never fires.
      ['draw.next', 'draw.undo', 'session.snapshot', 'session.updated'].forEach((name) => {
        eventSource.addEventListener(name, refreshDrawn);
      });
      eventSource.onerror = () => {
        setTimeout(connectSSE, 5000);
      };
    }

    document.getElementById('claimLine').addEventListener('click', () => claim('linea'));
    document.getElementById('claimBingo').addEventListener('click', () => claim('bingo'));

    // Initial load. SSE connects even if this first fetch fails (flaky Wi-Fi);
    // its session.snapshot event resyncs the card. Phones waking from sleep resync too.
    refreshDrawn();
    connectSSE();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDrawn(); });
  </script>
</body>
</html>`;
}

function requestBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL && process.env.PUBLIC_BASE_URL.trim()) {
    return process.env.PUBLIC_BASE_URL.trim();
  }
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = protoHeader || (req.socket?.encrypted ? 'https' : 'http');
  const host = req.headers.host || '127.0.0.1:3000';
  return `${proto}://${host}`;
}

function listNetworkUrls(port) {
  const urls = [];
  const seen = new Set();
  const add = (u) => {
    if (!u || seen.has(u)) return;
    seen.add(u);
    urls.push(u);
  };

  add(`http://127.0.0.1:${port}`);
  add(`http://localhost:${port}`);

  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    for (const inf of entries || []) {
      if (!inf || inf.internal || inf.family !== 'IPv4') continue;
      const ip = String(inf.address || '').trim();
      if (!ip) continue;
      add(`http://${ip}:${port}`);
    }
  }
  return urls;
}

const ssePingTimer = startSsePing(sseClients, SSE_PING_INTERVAL_MS);

async function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const root = pathname.startsWith('/fonts/') ? ASSETS_ROOT : WEB_ROOT;
  const filePath = path.join(root, safePath);

  if (!filePath.startsWith(root + path.sep)) {
    notFound(res);
    return;
  }

  try {
    const content = await readFile(filePath);
    const ext = path.extname(filePath);
    const type =
      ext === '.html' ? 'text/html; charset=utf-8' :
      ext === '.js' ? 'text/javascript; charset=utf-8' :
      ext === '.css' ? 'text/css; charset=utf-8' :
      ext === '.json' ? 'application/json; charset=utf-8' :
      ext === '.svg' ? 'image/svg+xml' :
      ext === '.png' ? 'image/png' :
      ext === '.woff' ? 'font/woff' :
      'application/octet-stream';

    const headers = { 'Content-Type': type };
    // index.html ships no inline <script>, so a nonce-less CSP still allows it
    // while blocking any injected inline script.
    if (ext === '.html') headers['Content-Security-Policy'] = cspHeader(randomBytes(16).toString('base64'));
    res.writeHead(200, headers);
    res.end(content);
  } catch {
    notFound(res);
  }
}

const requestHandler = async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;

  if (pathname.startsWith('/api/')) {
    try {
      if (req.method === 'GET' && pathname === '/api/validate-card') {
        const d = url.searchParams.get('d') || '';
        const s = url.searchParams.get('s') || '';
        const payload = decodeAndVerifyQrQuery(d, s);
        // QR TTL: reject payloads older than QR_TTL_DAYS (default 30 days)
        const ttlDays = Math.max(1, Number(process.env.QR_TTL_DAYS || 30));
        if (payload.issuedAt && Date.now() - payload.issuedAt > ttlDays * 86_400_000) {
          json(res, 400, { error: `Aquest QR ha caducat (val ${ttlDays} dies). Genera els cartons de nou.` });
          return;
        }
        const session = getSession(payload.pin);
        if (!session) {
          json(res, 404, { error: 'No hi ha cap partida amb aquest PIN' });
          return;
        }
        const card = getCard(payload.pin, payload.cardId);
        if (!card) {
          json(res, 404, { error: 'Aquest cartó no és d’aquesta partida' });
          return;
        }
        const result = computeCardValidation(payload.pin, card);
        json(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/sessions') {
        rateLimit(clientIp(req), 'create-session', 10, RATE_WINDOW_MS);
        const body = await parseBody(req);
        const existingPin = String(body.pin || '').trim();
        if (existingPin && getSession(existingPin)) authorizeOperator(existingPin, operatorAuth(req, body));
        const { operatorToken, ...session } = createSession(body);
        broadcast(sseClients, session.pin, 'session.updated', { session });
        json(res, 201, { ...session, operatorToken });
        return;
      }

      const sessionMatch = pathname.match(/^\/api\/sessions\/([^/]+)$/);
      if (req.method === 'GET' && sessionMatch) {
        const pin = decodeURIComponent(sessionMatch[1]);
        const session = getSession(pin);
        if (!session) {
          json(res, 404, { error: 'No hi ha cap partida amb aquest PIN' });
          return;
        }
        json(res, 200, session);
        return;
      }

      const sessionEventsMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/events$/);
      if (req.method === 'GET' && sessionEventsMatch) {
        const pin = decodeURIComponent(sessionEventsMatch[1]);
        const snapshot = getRealtimeSnapshot(pin);
        if (!snapshot) {
          json(res, 404, { error: 'No hi ha cap partida amb aquest PIN' });
          return;
        }

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });
        res.write('retry: 1000\n\n');
        res.write(`event: session.snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);

        const clients = getSseSet(sseClients, pin);
        clients.add(res);

        req.on('close', () => {
          clients.delete(res);
        });
        return;
      }

      const drawnMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/drawn$/);
      if (req.method === 'GET' && drawnMatch) {
        const pin = decodeURIComponent(drawnMatch[1]);
        const session = getSession(pin);
        if (!session) {
          json(res, 404, { error: 'No hi ha cap partida amb aquest PIN' });
          return;
        }
        json(res, 200, { drawn: listDrawnSongs(pin) });
        return;
      }

      const cardsMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/cards$/);
      if (cardsMatch) {
        const pin = decodeURIComponent(cardsMatch[1]);
        if (req.method === 'POST') {
          const body = await parseBody(req);
          authorizeOperator(pin, operatorAuth(req, body));
          const cards = createCards(pin, body.count);
          broadcast(sseClients, pin, 'cards.created', { count: cards.length, cards });
          json(res, 201, { cards });
          return;
        }
        if (req.method === 'GET') {
          json(res, 200, { cards: listCards(pin) });
          return;
        }
      }

      const cardMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/cards\/([^/]+)$/);
      if (req.method === 'GET' && cardMatch) {
        const pin = decodeURIComponent(cardMatch[1]);
        const cardId = decodeURIComponent(cardMatch[2]);
        const card = getCard(pin, cardId);
        if (!card) {
          json(res, 404, { error: 'Aquest cartó no és d’aquesta partida' });
          return;
        }
        json(res, 200, { card });
        return;
      }

      const cardPdfMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/cards\/([^/]+)\/pdf$/);
      if (req.method === 'GET' && cardPdfMatch) {
        const pin = decodeURIComponent(cardPdfMatch[1]);
        const cardId = decodeURIComponent(cardPdfMatch[2]);
        const session = getSession(pin);
        if (!session) {
          json(res, 404, { error: 'No hi ha cap partida amb aquest PIN' });
          return;
        }
        const card = getCard(pin, cardId);
        if (!card) {
          json(res, 404, { error: 'Aquest cartó no és d’aquesta partida' });
          return;
        }

        const pdfBytes = await buildCardsPdf(session, [card], {
          format: 'a5',
          showMeta: true,
          highContrast: true,
          baseUrl: requestBaseUrl(req),
          ...punkOptions(Object.fromEntries(url.searchParams)),
        });
        sendBinary(res, 200, 'application/pdf', pdfBytes, `quinapp-${pin}-card-${card.number}.pdf`);
        return;
      }

      const sessionPdfMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/pdf-pro$/);
      if (req.method === 'POST' && sessionPdfMatch) {
        const pin = decodeURIComponent(sessionPdfMatch[1]);
        const session = getSession(pin);
        if (!session) {
          json(res, 404, { error: 'No hi ha cap partida amb aquest PIN' });
          return;
        }
        const body = await parseBody(req);
        const allCards = listCards(pin);
        if (!allCards.length) throw new Error('Encara no hi ha cartons. Genera’ls primer.');

        const wantedIds = Array.isArray(body.cardIds) ? new Set(body.cardIds) : null;
        const cards = wantedIds ? allCards.filter((c) => wantedIds.has(c.id)) : allCards;
        if (!cards.length) throw new Error('No hi ha cartons per exportar');

        const format = body.format === 'a5' ? 'a5' : 'a4-2up';
        const showMeta = body.showMeta !== false;
        const highContrast = Boolean(body.highContrast);
        const pdfBytes = await buildCardsPdf(session, cards, {
          format,
          preset: String(body.preset || 'evento'),
          showMeta,
          highContrast,
          baseUrl: requestBaseUrl(req),
          ...punkOptions(body),
        });
        sendBinary(res, 200, 'application/pdf', pdfBytes, `quinapp-${pin}-${format}.pdf`);
        return;
      }

      const drawMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/draw\/next$/);
      if (req.method === 'POST' && drawMatch) {
        const pin = decodeURIComponent(drawMatch[1]);
        rateLimit(clientIp(req), `draw::${pin}`, 60, RATE_WINDOW_MS);
        authorizeOperator(pin, operatorAuth(req));
        const result = drawNextSong(pin);
        if (!result.done) {
          broadcast(sseClients, pin, 'draw.next', result);
        }
        json(res, 200, result);
        return;
      }

      const drawPeekMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/draw\/peek$/);
      if (req.method === 'GET' && drawPeekMatch) {
        const pin = decodeURIComponent(drawPeekMatch[1]);
        rateLimit(clientIp(req), `draw::${pin}`, 60, RATE_WINDOW_MS);
        authorizeOperator(pin, operatorAuth(req));
        const result = peekNextSong(pin);
        json(res, 200, result);
        return;
      }

      const undoMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/draw\/undo$/);
      if (req.method === 'POST' && undoMatch) {
        const pin = decodeURIComponent(undoMatch[1]);
        const body = await parseBody(req);
        rateLimit(clientIp(req), `undo::${pin}`, 10, RATE_WINDOW_MS);
        authorizeOperator(pin, operatorAuth(req, body));
        const result = undoLastDraw(pin, 'locutor');
        broadcast(sseClients, pin, 'draw.undo', result);
        json(res, 200, result);
        return;
      }

      const claimMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/claims$/);
      if (req.method === 'POST' && claimMatch) {
        const pin = decodeURIComponent(claimMatch[1]);
        rateLimit(clientIp(req), `claim::${pin}`, 30, RATE_WINDOW_MS);
        const body = await parseBody(req);
        const result = evaluateClaim(pin, body.cardId, body.type);
        broadcast(sseClients, pin, 'claim.checked', { cardId: body.cardId, result });
        json(res, 200, result);
        return;
      }

      const importSongsMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/import-songs$/);
      if (req.method === 'POST' && importSongsMatch) {
        const pin = decodeURIComponent(importSongsMatch[1]);
        const body = await parseBody(req);
        authorizeOperator(pin, operatorAuth(req, body));
        const session = importSongsToSession(pin, body.songs || []);
        broadcast(sseClients, pin, 'session.updated', { session });
        json(res, 200, session);
        return;
      }

      const resetRoundMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/reset-round$/);
      if (req.method === 'POST' && resetRoundMatch) {
        const pin = decodeURIComponent(resetRoundMatch[1]);
        // Throttle admin-PIN attempts per IP+session to slow brute force.
        rateLimit(clientIp(req), `admin::${pin}`, 10, RATE_WINDOW_MS);
        const body = await parseBody(req);
        authorizeOperator(pin, operatorAuth(req, body));
        const session = resetSessionRound(pin, 'admin');
        broadcast(sseClients, pin, 'session.updated', { session });
        json(res, 200, session);
        return;
      }

      const deleteSessionMatch = pathname.match(/^\/api\/sessions\/([^/]+)$/);
      if (req.method === 'DELETE' && deleteSessionMatch) {
        const pin = decodeURIComponent(deleteSessionMatch[1]);
        rateLimit(clientIp(req), `admin::${pin}`, 10, RATE_WINDOW_MS);
        const body = await parseBody(req);
        authorizeOperator(pin, operatorAuth(req, body));
        const result = deleteSession(pin, 'admin');
        json(res, 200, result);
        return;
      }

      const auditMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/audit$/);
      if (req.method === 'GET' && auditMatch) {
        const pin = decodeURIComponent(auditMatch[1]);
        const limit = Number(url.searchParams.get('limit') || 300);
        const logs = listAuditLogs(pin, limit);
        json(res, 200, { logs });
        return;
      }

      const logExportMatch = pathname.match(/^\/api\/sessions\/([^/]+)\/log-export$/);
      if (req.method === 'GET' && logExportMatch) {
        const pin = decodeURIComponent(logExportMatch[1]);
        const format = (url.searchParams.get('format') || 'json').toLowerCase();
        const logs = listAuditLogs(pin, 2000);
        if (format === 'csv') {
          const esc = (v) => {
            const s = String(v ?? '');
            return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
          };
          const lines = ['id,createdAt,actor,action,details'];
          logs.slice().reverse().forEach((l) => {
            lines.push([
              l.id,
              l.createdAt,
              l.actor,
              l.action,
              JSON.stringify(l.details || {}),
            ].map(esc).join(','));
          });
          sendBinary(res, 200, 'text/csv; charset=utf-8', Buffer.from(lines.join('\n'), 'utf8'), `quinapp-${pin}-log.csv`);
          return;
        }
        sendBinary(
          res,
          200,
          'application/json; charset=utf-8',
          Buffer.from(JSON.stringify({ pin, logs: logs.slice().reverse() }, null, 2), 'utf8'),
          `quinapp-${pin}-log.json`
        );
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tools/parse-csv') {
        const body = await parseBody(req);
        const songs = parseCSV(String(body.csvText || ''));
        json(res, 200, { songs });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tools/parse-xlsx') {
        const body = await parseBody(req);
        if (!body.base64) throw new Error('Falta el fitxer');
        const songs = await parseXlsxBase64(body.base64);
        json(res, 200, { songs });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tools/import-playlist') {
        const body = await parseBody(req);
        const playlistUrl = String(body.url || '').trim();
        if (!playlistUrl) throw new Error('Enganxa l’enllaç d’una llista');
        const provider = body.provider && body.provider !== 'auto'
          ? String(body.provider)
          : detectPlaylistProvider(playlistUrl);

        let songs = [];
        if (provider === 'youtube') {
          songs = await fetchYouTubePlaylistSongs(playlistUrl, String(body.apiKey || '').trim());
        } else if (provider === 'spotify') {
          songs = await fetchSpotifyPlaylistSongs(playlistUrl, String(body.token || '').trim());
        } else {
          throw new Error('Només es poden importar llistes de Spotify o YouTube');
        }

        json(res, 200, { provider, count: songs.length, songs });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/tools/spotify-config') {
        const clientId = String(process.env.SPOTIFY_CLIENT_ID || BUILTIN_SPOTIFY_CLIENT_ID).trim();
        json(res, 200, {
          clientId,
          configured: Boolean(clientId),
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tools/analyze-songs') {
        const body = await parseBody(req);
        const songs = Array.isArray(body.songs) ? body.songs : [];
        const existingSongs = Array.isArray(body.existingSongs) ? body.existingSongs : [];
        const report = analyzeSongsQuality(songs, existingSongs);
        json(res, 200, report);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/system/network') {
        const port = Number(process.env.PORT || 3000);
        const urls = listNetworkUrls(port);
        const selectedUrl = process.env.PUBLIC_BASE_URL || urls.find((u) => !u.includes('127.0.0.1') && !u.includes('localhost')) || urls[0] || '';
        let qrDataUrl = '';
        try {
          if (selectedUrl) {
            qrDataUrl = await QRCode.toDataURL(selectedUrl, {
              errorCorrectionLevel: 'M',
              margin: 1,
              width: 320,
              color: { dark: '#000000', light: '#FFFFFF' },
            });
          }
        } catch {
          qrDataUrl = '';
        }
        json(res, 200, {
          port,
          urls,
          selectedUrl,
          qrDataUrl,
          publicBaseUrl: process.env.PUBLIC_BASE_URL || '',
        });
        return;
      }

      // QR del path indicat, generat al servidor (sense dependre de CDN/adblock).
      // ?secure=1 → URL HTTPS (LAN) perquè la càmera del mòbil funcioni.
      if (req.method === 'GET' && pathname === '/api/system/qr') {
        const secure = url.searchParams.get('secure') === '1' && process.env.QUINAPP_HTTPS !== '0';
        const httpsPort = Number(process.env.HTTPS_PORT || 3443);
        const httpPort = Number(process.env.PORT || 3000);
        const lan = listNetworkUrls(secure ? httpsPort : httpPort)
          .find((u) => !u.includes('127.0.0.1') && !u.includes('localhost'));
        let base;
        if (secure) {
          base = (lan ? lan.replace('http://', 'https://') : `https://127.0.0.1:${httpsPort}`);
        } else {
          base = process.env.PUBLIC_BASE_URL || lan || `http://127.0.0.1:${httpPort}`;
        }
        let path = String(url.searchParams.get('path') || '/');
        if (!path.startsWith('/')) path = `/${path}`;
        const target = `${String(base).replace(/\/$/, '')}${path}`;
        let qrDataUrl = '';
        try {
          qrDataUrl = await QRCode.toDataURL(target, {
            errorCorrectionLevel: 'M', margin: 1, width: 320,
            color: { dark: '#000000', light: '#FFFFFF' },
          });
        } catch {
          qrDataUrl = '';
        }
        json(res, 200, { url: target, qrDataUrl });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/system/health') {
        json(res, 200, {
          ok: true,
          ts: Date.now(),
          uptimeMs: Date.now() - serverStartedAt,
          pid: process.pid,
          host: process.env.HOST || '127.0.0.1',
          port: Number(process.env.PORT || 3000),
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/system/probe') {
        const body = await parseBody(req);
        const target = String(body.url || '').trim();
        if (!target) throw new Error('Falta l’adreça');
        let endpoint;
        try {
          const u = new URL(target);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('proto');
          if (!isPrivateHost(u.hostname)) throw new Error('host');
          endpoint = new URL('/api/system/health', `${u.protocol}//${u.host}`).toString();
        } catch {
          throw new Error('URL no permesa (només LAN/local)');
        }
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 2500);
        try {
          const r = await fetch(endpoint, { method: 'GET', signal: ctrl.signal });
          const data = await r.json().catch(() => ({}));
          json(res, 200, {
            ok: r.ok && Boolean(data.ok),
            status: r.status,
            endpoint,
          });
        } catch {
          json(res, 200, { ok: false, status: 0, endpoint });
        } finally {
          clearTimeout(to);
        }
        return;
      }

      notFound(res);
      return;
    } catch (error) {
      json(res, error.status || 400, { error: error.message || 'No s’ha pogut fer. Torna-ho a provar.' });
      return;
    }
  }

  if (req.method === 'GET' && pathname === '/validate-card') {
    const nonce = randomBytes(16).toString('base64');
    sendHtml(res, renderValidateCardHtml(nonce), nonce);
    return;
  }

  if (req.method === 'GET' && pathname === '/validate-batch') {
    const nonce = randomBytes(16).toString('base64');
    sendHtml(res, renderValidateBatchHtml(nonce), nonce);
    return;
  }

  if (req.method === 'GET' && pathname === '/play-card') {
    const pin = url.searchParams.get('pin') || '';
    const cardId = url.searchParams.get('card') || '';
    if (!pin || !cardId) {
      sendPlayerError(res, 400, 'Falta un tros d’enllaç', 'Torna a escanejar el QR del cartó.');
      return;
    }
    const session = getSession(pin);
    if (!session) {
      sendPlayerError(res, 404, 'Partida acabada', 'Aquesta partida ja no existeix. Demana un cartó nou a qui l’organitza.');
      return;
    }
    const card = getCard(pin, cardId);
    if (!card) {
      sendPlayerError(res, 404, 'No trobem el teu cartó', 'Aquest cartó ja no és de la partida. Demana’n un de nou a qui l’organitza.');
      return;
    }
    const nonce = randomBytes(16).toString('base64');
    sendHtml(res, renderPlayCardHtml(pin, card, nonce, session.cols), nonce);
    return;
  }

  await serveStatic(req, res, pathname);
};

const server = http.createServer(requestHandler);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log(`QuinApp corrent a http://${HOST}:${PORT}`);
  console.log(`SQLite: ${dbPath}`);
});

server.on('close', () => {
  clearInterval(ssePingTimer);
});

// ── HTTPS (cert autosignat) per a la càmera del mòbil ─────────────────────────
// getUserMedia exigeix context segur; per LAN cal HTTPS. Desactiva amb QUINAPP_HTTPS=0.
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
if (process.env.QUINAPP_HTTPS !== '0') {
  (async () => {
    try {
      const https = await import('node:https');
      const { getOrCreateCert } = await import('./lib/tls.mjs');
      const { key, cert } = await getOrCreateCert();
      const httpsServer = https.createServer({ key, cert }, requestHandler);
      httpsServer.listen(HTTPS_PORT, HOST, () => {
        const ip = listNetworkUrls(HTTPS_PORT).find((u) => !u.includes('127.0.0.1') && !u.includes('localhost'));
        const lan = ip ? ip.replace('http://', 'https://') : `https://${HOST}:${HTTPS_PORT}`;
        console.log(`QuinApp HTTPS (càmera mòbil) a ${lan}`);
      });
      httpsServer.on('error', (err) => {
        console.error('[HTTPS] no disponible:', err.message);
      });
      httpsServer.on('close', () => clearInterval(ssePingTimer));
    } catch (err) {
      console.error('[HTTPS] error iniciant:', err.message);
    }
  })();
}

export { HTTPS_PORT };
