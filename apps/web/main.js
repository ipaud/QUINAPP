// Errors stay long enough to read and act on; info/success are brief.
const TOAST_DURATION_MS = { error: 9000, default: 4500 };

// ── Lucide icons (inline SVG, sense CDN) ──────────────────────────────────────
const ICONS = {
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  'skip-back': '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>',
  'skip-forward': '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'volume-2': '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  'scan-line': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>',
  dot: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
};

function svgIcon(name, cls = '') {
  const body = ICONS[name] || '';
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

// Substitueix els placeholders <span data-icon="..."></span> per l'SVG.
function renderIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.iconDone) return;
    el.innerHTML = svgIcon(el.dataset.icon, el.dataset.iconClass || '');
    el.dataset.iconDone = '1';
  });
}

const DEMO = `Dua Lipa - Levitating
ABBA - Dancing Queen
Queen - Don't Stop Me Now
Coldplay - Viva la Vida
Kate Bush - Running Up That Hill
Shakira - Hips Don't Lie
Daft Punk - Get Lucky
Michael Jackson - Billie Jean
Rosalia - Despecha
The Weeknd - Blinding Lights
Adele - Rolling in the Deep
Backstreet Boys - I Want It That Way
Oques Grasses - Serem ocells
Txarango - Compta amb mi
Lax'n'Busto - Llenca't
U2 - Beautiful Day
George Michael - Faith`;

const state = {
  session: null,
  cards: [],
  activeCardIndex: 0,
  drawnSongs: [],
  marked: new Set(),
  blockedSongs: new Set(),
  eventSource: null,
  currentSong: null,
  nextSong: null,
  playlistDone: false,
};

const spotifyPlayback = {
  sdkPromise: null,
  player: null,
  deviceId: null,
  ready: false,
  paused: true,
  volume: 0.8,
  snippetTimer: null,
};

const SNIPPET_MS = 30_000; // durada del fragment quan el mode «30 s» està actiu

function snippetEnabled() {
  try { return localStorage.getItem('qm_snippet') !== '0'; } catch { return true; }
}

const els = {
  pin:           document.querySelector('#pin'),
  seed:          document.querySelector('#seed'),
  rows:          document.querySelector('#rows'),
  cols:          document.querySelector('#cols'),
  cardsCount:    document.querySelector('#cardsCount'),
  songs:         document.querySelector('#songs'),
  playlistUrl:   document.querySelector('#playlistUrl'),
  playlistProvider: document.querySelector('#playlistProvider'),
  playlistCredential: document.querySelector('#playlistCredential'),
  spotifyClientId: document.querySelector('#spotifyClientId'),
  spotifyConnect: document.querySelector('#spotifyConnect'),
  spotifyDisconnect: document.querySelector('#spotifyDisconnect'),
  spotifyStatus: document.querySelector('#spotifyStatus'),
  spotifyEmbed: document.querySelector('#spotifyEmbed'),
  spotifyPlayerStatus: document.querySelector('#spotifyPlayerStatus'),
  spotifySdkStatus: document.querySelector('#spotifySdkStatus'),
  spotifyPlayCurrent: document.querySelector('#spotifyPlayCurrent'),
  spotifyOpenCurrent: document.querySelector('#spotifyOpenCurrent'),
  spotifyAutoplay: document.querySelector('#spotifyAutoplay'),
  spotifyPrev: document.querySelector('#spotifyPrev'),
  spotifyToggle: document.querySelector('#spotifyToggle'),
  spotifyNext: document.querySelector('#spotifyNext'),
  spotifySeek: document.querySelector('#spotifySeek'),
  spotifyVolume: document.querySelector('#spotifyVolume'),
  importPlaylist: document.querySelector('#importPlaylist'),
  reviewSongs:    document.querySelector('#reviewSongs'),
  songRules:      document.querySelector('#songRules'),
  importReport:   document.querySelector('#importReport'),
  liveIndicator: document.querySelector('#liveIndicator'),
  serverIndicator: document.querySelector('#serverIndicator'),
  nowArtist:     document.querySelector('#nowArtist'),
  nowTitle:      document.querySelector('#nowTitle'),
  gameNowArtist: document.querySelector('#gameNowArtist'),
  gameNowTitle:  document.querySelector('#gameNowTitle'),
  drawnHistory:  document.querySelector('#drawnHistory'),
  drawnCount:    document.querySelector('#drawnCount'),
  totalSongs:    document.querySelector('#totalSongs'),
  grid:          document.querySelector('#grid'),
  cardMeta:      document.querySelector('#cardMeta'),
  loadSession:   document.querySelector('#loadSession'),
  adminPin:      document.querySelector('#adminPin'),
  resetRound:    document.querySelector('#resetRound'),
  deleteSessionBtn: document.querySelector('#deleteSessionBtn'),
  connectLive:   document.querySelector('#connectLive'),
  createSession: document.querySelector('#createSession'),
  createCards:   document.querySelector('#createCards'),
  drawNext:      document.querySelector('#drawNext'),
  drawSkip:      document.querySelector('#drawSkip'),
  drawRepeat:    document.querySelector('#drawRepeat'),
  drawBlock:     document.querySelector('#drawBlock'),
  undoDraw:      document.querySelector('#undoDraw'),
  locutorFullscreen: document.querySelector('#locutorFullscreen'),
  eventModeToggle: document.querySelector('#eventModeToggle'),
  eventBigCounter: document.querySelector('#eventBigCounter'),
  eventShortcuts: document.querySelector('#eventShortcuts'),
  queueCurrent:  document.querySelector('#queueCurrent'),
  queueNext:     document.querySelector('#queueNext'),
  queueBlockedInfo: document.querySelector('#queueBlockedInfo'),
  exportLogJson: document.querySelector('#exportLogJson'),
  exportLogCsv:  document.querySelector('#exportLogCsv'),
  claimLine:     document.querySelector('#claimLine'),
  claimBingo:    document.querySelector('#claimBingo'),
  prevCard:      document.querySelector('#prevCard'),
  nextCard:      document.querySelector('#nextCard'),
  downloadPdf:   document.querySelector('#downloadPdf'),
  downloadCurrentPdf: document.querySelector('#downloadCurrentPdf'),
  showCardQr:    document.querySelector('#showCardQr'),
  pdfFormat:     document.querySelector('#pdfFormat'),
  pdfScope:      document.querySelector('#pdfScope'),
  pdfPreset:     document.querySelector('#pdfPreset'),
  pdfShowMeta:   document.querySelector('#pdfShowMeta'),
  pdfHighContrast: document.querySelector('#pdfHighContrast'),
  pdfPunkFields: document.querySelector('#pdfPunkFields'),
  pdfPunkTitle:  document.querySelector('#pdfPunkTitle'),
  pdfPunkLabel:  document.querySelector('#pdfPunkLabel'),
  pdfClassicChecks: document.querySelector('#pdfClassicChecks'),
  previewPdf:    document.querySelector('#previewPdf'),
  pdfPreviewWrap: document.querySelector('#pdfPreviewWrap'),
  pdfPreviewFrame: document.querySelector('#pdfPreviewFrame'),
  importCsv:     document.querySelector('#importCsv'),
  importXlsx:    document.querySelector('#importXlsx'),
  cardsList:     document.querySelector('#cardsList'),
  phoneUrl:      document.querySelector('#phoneUrl'),
  phoneUrlBig:   document.querySelector('#phoneUrlBig'),
  refreshPhoneUrl: document.querySelector('#refreshPhoneUrl'),
  copyPhoneUrl:  document.querySelector('#copyPhoneUrl'),
  goToMobileTab: document.querySelector('#goToMobileTab'),
  refreshMobileInfo: document.querySelector('#refreshMobileInfo'),
  shareMobileUrl: document.querySelector('#shareMobileUrl'),
  copyMobileUrl: document.querySelector('#copyMobileUrl'),
  testMobileConnection: document.querySelector('#testMobileConnection'),
  networkHint:   document.querySelector('#networkHint'),
  mobileConnectQr: document.querySelector('#mobileConnectQr'),
  csvFile:       document.querySelector('#csvFile'),
  xlsxFile:      document.querySelector('#xlsxFile'),
  toastContainer:document.querySelector('#toastContainer'),
};

els.songs.value = DEMO;

const SPOT_KEYS = {
  clientId: 'qm_spotify_client_id',
  token: 'qm_spotify_token',
  exp: 'qm_spotify_token_exp',
  refresh: 'qm_spotify_refresh_token',
  verifier: 'qm_spotify_pkce_verifier',
  state: 'qm_spotify_pkce_state',
};

const SPOT_SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-email',
  'user-read-private',
  'streaming',
  'user-read-playback-state',
  'user-modify-playback-state',
];

// ── Tabs ──────────────────────────────────────────────────────────────────────

const VALID_TABS = ['session', 'locutor', 'game', 'mobile'];

function switchTab(id) {
  if (!VALID_TABS.includes(id)) return;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById(`tab-${id}`).classList.remove('hidden');
  document.querySelector(`[data-tab="${id}"]`).classList.add('active');
  // Reflect tab in URL hash so views are deep-linkable / Cmd-clickable.
  if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
}

document.querySelectorAll('[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

window.addEventListener('hashchange', () => {
  switchTab((location.hash || '').replace('#', ''));
});

// ── Toasts ────────────────────────────────────────────────────────────────────

function showToast(text, type = 'info') {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  // Errors interrupt screen readers; the container announces the rest politely.
  if (type === 'error') t.setAttribute('role', 'alert');
  t.textContent = text;
  els.toastContainer.appendChild(t);
  setTimeout(() => t.remove(), TOAST_DURATION_MS[type] || TOAST_DURATION_MS.default);
}

// Native <dialog>: showModal() makes the page inert (focus stays inside) and
// Escape closes it; focus goes back to whatever opened it.
function showQrModal(title, qrDataUrl, url, note = '') {
  const opener = document.activeElement;
  const modal = document.createElement('dialog');
  modal.className = 'modal-overlay modal-content';
  const titleId = `qr-title-${Date.now()}`;
  modal.setAttribute('aria-labelledby', titleId);

  const h3 = document.createElement('h3');
  h3.id = titleId;
  h3.textContent = title;

  const img = document.createElement('img');
  img.src = qrDataUrl;
  img.alt = `Codi QR: ${title}`;
  img.width = 240;
  img.height = 240;

  // A link, not plain text: on a phone you can't scan your own screen.
  const link = document.createElement('a');
  link.className = 'modal-url';
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = url;

  const actions = document.createElement('div');
  actions.className = 'modal-actions';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-ghost';
  closeBtn.textContent = 'Tancar';
  closeBtn.addEventListener('click', () => modal.close());
  actions.appendChild(closeBtn);

  if (navigator.share) {
    const shareBtn = document.createElement('button');
    shareBtn.className = 'btn btn-accent';
    shareBtn.textContent = 'Compartir';
    shareBtn.addEventListener('click', () => navigator.share({ title, url }).catch(() => {}));
    actions.appendChild(shareBtn);
  }

  const copyBtn = document.createElement('button');
  copyBtn.className = 'btn btn-ghost';
  copyBtn.textContent = 'Copiar enllaç';
  copyBtn.addEventListener('click', async () => {
    // Clipboard API is missing on plain http (LAN); only claim success if it worked.
    const copied = await navigator.clipboard?.writeText(url).then(() => true, () => false);
    if (copied) {
      copyBtn.textContent = 'Copiat!';
      setTimeout(() => { copyBtn.textContent = 'Copiar enllaç'; }, 2000);
    } else {
      getSelection()?.selectAllChildren(link);
      showToast('Enllaç seleccionat: copia’l manualment', 'info');
    }
  });
  actions.appendChild(copyBtn);

  modal.append(h3, img, link);
  if (note) {
    const p = document.createElement('p');
    p.className = 'modal-note';
    p.textContent = note;
    modal.append(p);
  }
  modal.append(actions);
  document.body.appendChild(modal);
  modal.addEventListener('close', () => {
    modal.remove();
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
  });
  // Click on the backdrop (the dialog box itself, outside its content) closes it.
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); });
  modal.showModal();
  closeBtn.focus();
}

// ── Live indicator ────────────────────────────────────────────────────────────

function setLiveIndicator(connected) {
  els.liveIndicator.innerHTML = `${svgIcon('dot')} ${connected ? 'EN DIRECTE' : 'DESCONNECTAT'}`;
  els.liveIndicator.className = `live-badge ${connected ? 'live-on' : 'live-off'}`;
}

function setServerIndicator(ok) {
  if (!els.serverIndicator) return;
  els.serverIndicator.textContent = ok ? 'SERVIDOR OK' : 'SENSE SERVIDOR';
  els.serverIndicator.className = `server-badge ${ok ? 'server-on' : 'server-off'}`;
}

// ── API helper ────────────────────────────────────────────────────────────────

// Operator token per session PIN, issued by POST /api/sessions. Kept in
// localStorage so a reload on the locutor's machine keeps control of the game.
const OPERATOR_TOKENS_KEY = 'quinapp-operator-tokens';

function loadOperatorTokens() {
  try {
    return JSON.parse(localStorage.getItem(OPERATOR_TOKENS_KEY)) || {};
  } catch {
    return {};
  }
}

function saveOperatorToken(pin, token) {
  try {
    localStorage.setItem(OPERATOR_TOKENS_KEY, JSON.stringify({ ...loadOperatorTokens(), [pin]: token }));
  } catch {
    // storage blocked: token lives only for this request; admin PIN still works
  }
}

function apiHeaders(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const pinMatch = path.match(/^\/api\/sessions\/([^/?]+)/);
  const pin = pinMatch ? decodeURIComponent(pinMatch[1]) : String(body?.pin || '').trim();
  const token = pin && loadOperatorTokens()[pin];
  if (token) headers['X-Quinapp-Operator'] = token;
  const adminPin = els.adminPin?.value?.trim();
  if (adminPin) headers['X-Quinapp-Admin-Pin'] = adminPin;
  return headers;
}

const API_DOWN = 'No hi ha connexió amb el servidor de QUINAPP. Comprova que l’app segueixi oberta i torna-ho a provar.';
const API_FAILED = 'No s’ha pogut fer. Torna-ho a provar.';

async function api(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers: apiHeaders(path, options.body),
    body: options.body ? JSON.stringify(options.body) : null,
  }).catch(() => { throw new Error(API_DOWN); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || API_FAILED);
  if (data.operatorToken && data.pin) saveOperatorToken(data.pin, data.operatorToken);
  return data;
}

async function apiBinary(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers: apiHeaders(path, options.body),
    body: options.body ? JSON.stringify(options.body) : null,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || API_FAILED);
  }
  return res.blob();
}

async function fetchSpotifyConfig() {
  const res = await fetch('/api/tools/spotify-config');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No es pot carregar la configuració de Spotify');
  return data;
}

async function fetchNetworkConfig() {
  const res = await fetch('/api/system/network');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No es pot carregar la configuració de xarxa');
  return data;
}

async function fetchServerHealth() {
  const res = await fetch('/api/system/health');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Servidor no disponible');
  return data;
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Run an async action while showing a busy state on its trigger button.
async function withBusy(btn, busyText, fn) {
  if (!btn) return fn();
  const prevHtml = btn.innerHTML; // preserva icones/SVG dins el botó
  const prevDisabled = btn.disabled;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = busyText;
  try {
    return await fn();
  } finally {
    btn.disabled = prevDisabled;
    btn.removeAttribute('aria-busy');
    btn.innerHTML = prevHtml;
  }
}

// QR generat al servidor per a un path de l'app (sense CDN/adblock). Retorna
// { url, qrDataUrl } amb la URL LAN, perquè el QR sigui escanejable des del mòbil.
async function serverQr(path) {
  const res = await fetch('/api/system/qr?path=' + encodeURIComponent(path));
  const data = await res.json().catch(() => ({}));
  return data;
}

// Punk cards have no QR or meta: swap the checkboxes for the title/number fields.
function applyPdfPreset(preset) {
  if (els.pdfPunkFields) els.pdfPunkFields.hidden = preset !== 'punk';
  if (els.pdfClassicChecks) els.pdfClassicChecks.hidden = preset === 'punk';
  if (!els.pdfShowMeta || !els.pdfHighContrast) return;
  if (preset === 'imprenta') {
    els.pdfShowMeta.checked = true;
    els.pdfHighContrast.checked = true;
  } else if (preset === 'ahorro') {
    els.pdfShowMeta.checked = false;
    els.pdfHighContrast.checked = true;
  } else {
    els.pdfShowMeta.checked = true;
    els.pdfHighContrast.checked = false;
  }
}

function pickBestPhoneUrl(urls = []) {
  if (!Array.isArray(urls) || !urls.length) return '';
  const lan = urls.find((u) => /^http:\/\/(?!127\.0\.0\.1|localhost)/.test(String(u)));
  return lan || urls[0];
}

async function refreshPhoneConnectionUrl() {
  if (!els.phoneUrl && !els.phoneUrlBig) return;
  try {
    const cfg = await fetchNetworkConfig();
    const best = cfg.selectedUrl || pickBestPhoneUrl(cfg.urls);
    if (els.phoneUrl) els.phoneUrl.value = best || '';
    if (els.phoneUrlBig) els.phoneUrlBig.value = best || '';
    if (els.mobileConnectQr) {
      if (cfg.qrDataUrl) {
        els.mobileConnectQr.src = cfg.qrDataUrl;
        els.mobileConnectQr.style.display = 'block';
      } else {
        els.mobileConnectQr.removeAttribute('src');
        els.mobileConnectQr.style.display = 'none';
      }
    }
    if (els.networkHint) {
      const host = location.hostname;
      const isLocalHost = host === '127.0.0.1' || host === 'localhost';
      const hasLan = Boolean(best) && !best.includes('127.0.0.1') && !best.includes('localhost');
      els.networkHint.textContent = hasLan
        ? 'Xarxa a punt: escaneja el QR des del mòbil (mateixa Wi-Fi).'
        : isLocalHost
          ? 'Estàs obrint l’app des de localhost: el mòbil no la trobarà. Obre-la amb l’adreça de xarxa.'
          : 'Comprova que l’ordinador i el mòbil siguin a la mateixa Wi-Fi.';
    }
  } catch {
    if (els.phoneUrl) els.phoneUrl.value = '';
    if (els.phoneUrlBig) els.phoneUrlBig.value = '';
    if (els.networkHint) els.networkHint.textContent = 'No es pot carregar la xarxa local.';
  }
}

async function refreshServerHealthIndicator() {
  try {
    await fetchServerHealth();
    setServerIndicator(true);
  } catch {
    setServerIndicator(false);
  }
}

function lsSet(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

function lsGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function lsDel(key) {
  try { localStorage.removeItem(key); } catch {}
}

function b64url(bytes) {
  let binary = '';
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function sha256ToB64Url(input) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return b64url(new Uint8Array(digest));
}

function randomString(length = 64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const out = [];
  const values = new Uint8Array(length);
  crypto.getRandomValues(values);
  for (let i = 0; i < length; i += 1) out.push(chars[values[i] % chars.length]);
  return out.join('');
}

function detectPlaylistProvider(url) {
  if (/youtube\.com\/playlist/.test(url) || /[?&]list=/.test(url)) return 'youtube';
  if (/open\.spotify\.com\/playlist\//.test(url) || /spotify:playlist:/.test(url)) return 'spotify';
  return 'unknown';
}

function parseSongsFromTextarea(text) {
  return String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      // Prefer a spaced separator so "Jay-Z - Song" keeps the artist's hyphen.
      const m = line.match(/^(.*?)\s+[—–-]\s+(.*)$/) || line.match(/^(.*?)[—–-](.*)$/);
      return { artist: (m?.[1] || line).trim(), title: (m?.[2] || '').trim() };
    });
}

function renderImportReport(report) {
  if (!els.importReport) return;
  if (!report) {
    els.importReport.textContent = '';
    return;
  }
  const txt = [
    `Importació: ${report.newCount || 0} noves`,
    `${report.duplicateCount || 0} duplicades`,
    `${report.conflictiveCount || 0} conflictives`,
    `(uniques: ${report.uniqueCount || 0}/${report.total || 0})`,
  ].join(' · ');
  els.importReport.textContent = txt;
  if (els.songRules && Array.isArray(report.normalizationRules)) {
    els.songRules.innerHTML = report.normalizationRules.map((r) => `· ${r}`).join('<br>');
  }
}

function currentSpotifyClientId() {
  return (els.spotifyClientId?.value || '').trim() || lsGet(SPOT_KEYS.clientId) || '';
}

function spotifyConnected() {
  const token = lsGet(SPOT_KEYS.token);
  const exp = Number(lsGet(SPOT_KEYS.exp) || 0);
  return Boolean(token && Date.now() < exp - 30_000);
}

function updateSpotifyStatus() {
  const connected = spotifyConnected();
  if (els.spotifyStatus) {
    els.spotifyStatus.textContent = connected ? 'Spotify: connectat' : 'Spotify: no connectat';
  }
}

function setSpotifySdkStatus(text) {
  if (els.spotifySdkStatus) els.spotifySdkStatus.textContent = `SDK: ${text}`;
  if (window.updateWizSdk) window.updateWizSdk(text);
}

async function loadSpotifySdk() {
  if (window.Spotify?.Player) return window.Spotify;
  if (spotifyPlayback.sdkPromise) return spotifyPlayback.sdkPromise;
  spotifyPlayback.sdkPromise = new Promise((resolve, reject) => {
    const done = () => resolve(window.Spotify);
    window.onSpotifyWebPlaybackSDKReady = done;
    const s = document.createElement('script');
    s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.async = true;
    s.onload = () => {
      if (window.Spotify?.Player) done();
    };
    s.onerror = () => reject(new Error('No es pot carregar el SDK de Spotify'));
    document.head.appendChild(s);
  });
  return spotifyPlayback.sdkPromise;
}

async function spotifyApi(path, options = {}) {
  const token = options.token || await spotifyGetValidToken();
  if (!token) throw new Error('Spotify no connectat');
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Spotify API ${res.status}`);
  return data;
}

async function ensureSpotifyPlayer() {
  if (!spotifyConnected()) {
    setSpotifySdkStatus('connecta Spotify primer');
    return false;
  }
  if (spotifyPlayback.player && spotifyPlayback.ready && spotifyPlayback.deviceId) return true;
  try {
    setSpotifySdkStatus('carregant...');
    await loadSpotifySdk();
    const token = await spotifyGetValidToken();
    if (!token) throw new Error('Spotify no connectat');

    if (!spotifyPlayback.player) {
      let resolveReady;
      spotifyPlayback.readyPromise = new Promise((r) => { resolveReady = r; });

      spotifyPlayback.player = new window.Spotify.Player({
        name: 'QUINAPP',
        getOAuthToken: async (cb) => {
          const tk = await spotifyGetValidToken();
          cb(tk || '');
        },
        volume: spotifyPlayback.volume,
      });

      spotifyPlayback.player.addListener('ready', ({ device_id }) => {
        spotifyPlayback.deviceId = device_id;
        spotifyPlayback.ready = true;
        setSpotifySdkStatus('a punt');
        resolveReady(device_id);
      });
      spotifyPlayback.player.addListener('not_ready', () => {
        spotifyPlayback.ready = false;
        setSpotifySdkStatus('dispositiu no disponible');
      });
      spotifyPlayback.player.addListener('player_state_changed', (s) => {
        spotifyPlayback.paused = Boolean(s?.paused ?? true);
        if (els.spotifyToggle) els.spotifyToggle.innerHTML = spotifyPlayback.paused ? svgIcon('play') : svgIcon('pause');
        if (els.spotifySeek && s?.duration) {
          const ratio = Math.max(0, Math.min(1, Number(s.position || 0) / Number(s.duration)));
          els.spotifySeek.value = String(Math.floor(ratio * 1000));
        }
      });
      spotifyPlayback.player.addListener('initialization_error', ({ message }) => setSpotifySdkStatus(`error init (${message})`));
      spotifyPlayback.player.addListener('authentication_error', ({ message }) => setSpotifySdkStatus(`error auth (${message})`));
      spotifyPlayback.player.addListener('account_error', ({ message }) => setSpotifySdkStatus(`cal Spotify Premium (${message})`));

      const ok = await spotifyPlayback.player.connect();
      if (!ok) throw new Error('No es pot connectar el SDK de Spotify');
    }

    // Espera que el dispositiu SDK estigui registrat (event 'ready') abans de tornar.
    if (!spotifyPlayback.deviceId && spotifyPlayback.readyPromise) {
      await Promise.race([
        spotifyPlayback.readyPromise,
        new Promise((r) => setTimeout(r, 8000)),
      ]);
    }
    return Boolean(spotifyPlayback.deviceId);
  } catch (error) {
    setSpotifySdkStatus(`fallback embed (${error.message})`);
    return false;
  }
}

async function spotifyTransferToSdkDevice(play = false) {
  if (!spotifyPlayback.deviceId) return;
  await spotifyApi('/me/player', {
    method: 'PUT',
    body: { device_ids: [spotifyPlayback.deviceId], play },
  });
}

// Espera fins que el dispositiu SDK aparegui a la llista de dispositius de Spotify.
// El backend de Spotify triga uns ms a registrar el dispositiu després de connectar,
// i si no hi és la crida de play retorna 404 "Device not found".
async function waitForSpotifyDevice(timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (spotifyPlayback.deviceId) {
      try {
        const data = await spotifyApi('/me/player/devices');
        if (data?.devices?.some((d) => d.id === spotifyPlayback.deviceId)) return true;
      } catch {}
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return Boolean(spotifyPlayback.deviceId);
}

async function spotifyPlaySong(song, forceAutoplay = false) {
  const trackId = getSpotifyTrackId(song);
  if (!trackId) {
    updateSpotifyPlayer(song, forceAutoplay);
    return;
  }
  const wantAuto = forceAutoplay || Boolean(els.spotifyAutoplay?.checked);
  const sdkReady = await ensureSpotifyPlayer();
  if (!sdkReady || !spotifyPlayback.deviceId) {
    updateSpotifyPlayer(song, wantAuto);
    return;
  }
  await waitForSpotifyDevice();
  const deviceId = spotifyPlayback.deviceId;
  const snippet = wantAuto && snippetEnabled();

  // Posició d'inici: en mode fragment, comença a ≈1/3 (1a tornada). Es passa
  // directament a la crida de play (position_ms) per evitar el race del seek.
  let positionMs = 0;
  if (snippet) {
    try {
      const tr = await spotifyApi(`/tracks/${encodeURIComponent(trackId)}`);
      const dur = Number(tr?.duration_ms || 0);
      if (dur > SNIPPET_MS) positionMs = Math.min(Math.floor(dur * 0.33), dur - SNIPPET_MS);
    } catch {}
  }

  const play = () => spotifyApi(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
    method: 'PUT',
    body: { uris: [`spotify:track:${trackId}`], position_ms: positionMs },
  });
  try {
    try {
      await play();
    } catch (err) {
      // Si el dispositiu encara no estava actiu: transfereix-hi i reintenta un cop.
      if (/not found|404|no active device/i.test(String(err.message))) {
        await spotifyTransferToSdkDevice(true);
        await new Promise((r) => setTimeout(r, 700));
        await play();
      } else {
        throw err;
      }
    }
    if (!wantAuto) await spotifyPlayback.player.pause();
    setSpotifySdkStatus('a punt');
    updateSpotifyPlayer(song, wantAuto);
    // Mode fragment: pausa 30 s després del punt d'inici.
    clearTimeout(spotifyPlayback.snippetTimer);
    if (snippet) {
      spotifyPlayback.snippetTimer = setTimeout(() => {
        spotifyPlayback.player?.pause().catch(() => {});
      }, SNIPPET_MS);
    }
  } catch (error) {
    setSpotifySdkStatus(`fallback embed (${error.message})`);
    updateSpotifyPlayer(song, wantAuto);
  }
}

async function spotifyGetValidToken() {
  const now = Date.now();
  const token = lsGet(SPOT_KEYS.token);
  const exp = Number(lsGet(SPOT_KEYS.exp) || 0);
  if (token && now < exp - 60_000) return token;

  const refreshToken = lsGet(SPOT_KEYS.refresh);
  const clientId = currentSpotifyClientId();
  if (!refreshToken || !clientId) return null;

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.access_token) return null;
  lsSet(SPOT_KEYS.token, data.access_token);
  lsSet(SPOT_KEYS.exp, String(Date.now() + (Number(data.expires_in || 3600) * 1000)));
  if (data.refresh_token) lsSet(SPOT_KEYS.refresh, data.refresh_token);
  updateSpotifyStatus();
  return data.access_token;
}

function spotifyLogout() {
  lsDel(SPOT_KEYS.token);
  lsDel(SPOT_KEYS.exp);
  lsDel(SPOT_KEYS.refresh);
  lsDel(SPOT_KEYS.verifier);
  lsDel(SPOT_KEYS.state);
  updateSpotifyStatus();
}

const SPOTIFY_POPUP_NAME = 'qm-spotify-login';

async function buildSpotifyAuthUrl() {
  const clientId = currentSpotifyClientId();
  if (!clientId) throw new Error('Spotify no està configurat en aquest equip. Omple el Client ID o continua manualment.');
  lsSet(SPOT_KEYS.clientId, clientId);

  const verifier = randomString(96);
  const challenge = await sha256ToB64Url(verifier);
  const stateValue = randomString(24);
  lsSet(SPOT_KEYS.verifier, verifier);
  lsSet(SPOT_KEYS.state, stateValue);

  const redirectUri = `${location.origin}/`;
  const auth = new URL('https://accounts.spotify.com/authorize');
  auth.searchParams.set('response_type', 'code');
  auth.searchParams.set('client_id', clientId);
  auth.searchParams.set('scope', SPOT_SCOPES.join(' '));
  auth.searchParams.set('redirect_uri', redirectUri);
  auth.searchParams.set('state', stateValue);
  auth.searchParams.set('code_challenge_method', 'S256');
  auth.searchParams.set('code_challenge', challenge);
  return auth.toString();
}

// Full-page redirect login (mode avançat).
async function spotifyStartLogin() {
  location.href = await buildSpotifyAuthUrl();
}

// Popup login (assistent): obre una finestra nova com fan altres apps.
// Resol true quan el token ja és vàlid; cau a redirect si el popup està bloquejat.
async function spotifyStartLoginPopup() {
  const url = await buildSpotifyAuthUrl();
  const w = 480;
  const h = 730;
  const left = (window.screenX ?? 0) + Math.max(0, ((window.outerWidth || 1024) - w) / 2);
  const top = (window.screenY ?? 0) + Math.max(0, ((window.outerHeight || 768) - h) / 2);
  const popup = window.open(url, SPOTIFY_POPUP_NAME, `width=${w},height=${h},left=${left},top=${top}`);
  if (!popup) {
    // Popup bloquejat pel navegador → torna al redirect de pàgina sencera.
    lsSet('qm_wiz_resume', '2');
    location.href = url;
    return false;
  }
  return new Promise((resolve) => {
    const start = Date.now();
    const timer = setInterval(() => {
      if (spotifyConnected()) {
        clearInterval(timer);
        try { popup.close(); } catch {}
        resolve(true);
      } else if (popup.closed || Date.now() - start > 180_000) {
        clearInterval(timer);
        resolve(spotifyConnected());
      }
    }, 700);
  });
}

async function spotifyHandleRedirect() {
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  const stateValue = params.get('state');
  if (!code) return;

  const expectedState = lsGet(SPOT_KEYS.state);
  const verifier = lsGet(SPOT_KEYS.verifier);
  const clientId = currentSpotifyClientId();
  if (!stateValue || stateValue !== expectedState || !verifier || !clientId) {
    throw new Error('Callback de Spotify no valid');
  }

  const redirectUri = `${location.origin}/`;
  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error('No es pot completar el login de Spotify');
  const data = await res.json();
  if (!data.access_token) throw new Error('Spotify no ha retornat cap token');

  lsSet(SPOT_KEYS.token, data.access_token);
  lsSet(SPOT_KEYS.exp, String(Date.now() + (Number(data.expires_in || 3600) * 1000)));
  if (data.refresh_token) lsSet(SPOT_KEYS.refresh, data.refresh_token);
  lsDel(SPOT_KEYS.verifier);
  lsDel(SPOT_KEYS.state);
  updateSpotifyStatus();

  // Si això corre dins el popup de login, tanca'l: l'obridor detecta el token
  // (localStorage compartit) i continua l'assistent.
  if (window.opener && window.name === SPOTIFY_POPUP_NAME) {
    try { window.close(); } catch {}
    return;
  }

  const clean = new URL(location.href);
  clean.searchParams.delete('code');
  clean.searchParams.delete('state');
  history.replaceState({}, '', clean.pathname + clean.search);
  showToast('Spotify connectat', 'success');
}

async function hydrateSpotifyClientIdFromServer() {
  try {
    const cfg = await fetchSpotifyConfig();
    const serverClientId = String(cfg.clientId || '').trim();
    if (!serverClientId) return;

    if (!lsGet(SPOT_KEYS.clientId)) {
      lsSet(SPOT_KEYS.clientId, serverClientId);
    }
    if (els.spotifyClientId && !els.spotifyClientId.value.trim()) {
      els.spotifyClientId.value = serverClientId;
    }
  } catch {
    // fallback silencioso: input manual sigue funcionando
  }
}

function arrayBufferToBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

// ── Card rendering ────────────────────────────────────────────────────────────

function activeCard() {
  return state.cards[state.activeCardIndex] || null;
}

function renderCard(card) {
  if (!card || !state.session) {
    els.grid.innerHTML = '';
    els.cardMeta.textContent = 'Sense cartó';
    return;
  }

  const cols = state.session.cols;
  els.grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  els.grid.innerHTML = '';

  card.songs.forEach((song, idx) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `cell${state.marked.has(idx) ? ' marked' : ''}`;
    cell.setAttribute('aria-pressed', String(state.marked.has(idx)));
    const artist = document.createElement('div');
    artist.className = 'artist';
    artist.textContent = song.artist;
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = song.title;
    cell.append(artist, title);
    cell.addEventListener('click', () => {
      // Repaint in place: rebuilding the grid would drop keyboard focus.
      if (state.marked.has(idx)) state.marked.delete(idx);
      else state.marked.add(idx);
      const on = state.marked.has(idx);
      cell.classList.toggle('marked', on);
      cell.setAttribute('aria-pressed', String(on));
      renderCardMeta(card);
    });
    els.grid.appendChild(cell);
  });

  renderCardMeta(card);
}

function renderCardMeta(card) {
  els.cardMeta.textContent = `#${card.number}  ·  ${state.activeCardIndex + 1}/${state.cards.length}  ·  ${state.marked.size}/${card.songs.length} marcades`;
}

function syncMarksFromDrawn() {
  const card = activeCard();
  if (!card) return;
  state.marked = new Set();
  const keys = new Set(state.drawnSongs.map((s) => `${s.artist}::${s.title}`));
  card.songs.forEach((song, idx) => {
    if (keys.has(`${song.artist}::${song.title}`)) state.marked.add(idx);
  });
}

// ── Cards list rendering ───────────────────────────────────────────────────────

async function renderCardsList() {
  if (!els.cardsList || !state.session || !state.cards.length) {
    if (els.cardsList) els.cardsList.innerHTML = '';
    return;
  }

  els.cardsList.innerHTML = '';
  for (const card of state.cards) {
    const cardPath = `/play-card?pin=${encodeURIComponent(state.session.pin)}&card=${encodeURIComponent(card.id)}`;
    let qrDataUrl = '';
    let playUrl = `${location.origin}${cardPath}`;
    try {
      const qr = await serverQr(cardPath); // QR del servidor → URL LAN, escanejable al mòbil
      qrDataUrl = qr.qrDataUrl || '';
      if (qr.url) playUrl = qr.url;
    } catch (err) {
      qrDataUrl = '';
    }

    const item = document.createElement('div');
    item.className = 'card-item';

    const info = document.createElement('div');
    info.className = 'card-info';
    const strong = document.createElement('strong');
    strong.textContent = `Cartó #${card.number}`;
    const small = document.createElement('small');
    small.textContent = `${card.songs.length} cançons`;
    info.append(strong, document.createElement('br'), small);

    const qrBtn = document.createElement('button');
    qrBtn.type = 'button';
    qrBtn.className = 'card-qr';
    qrBtn.setAttribute('aria-label', `Mostrar QR del cartó ${card.number}`);
    if (qrDataUrl) {
      const qrImg = document.createElement('img');
      qrImg.src = qrDataUrl;
      qrImg.alt = `QR cartó ${card.number}`;
      qrImg.width = 200;
      qrImg.height = 200;
      qrBtn.appendChild(qrImg);
    } else {
      qrBtn.textContent = 'QR';
    }
    qrBtn.addEventListener('click', () => showQrModal(`QR Cartó #${card.number}`, qrDataUrl, playUrl));

    item.append(info, qrBtn);
    els.cardsList.appendChild(item);
  }
}

// ── Now playing ───────────────────────────────────────────────────────────────

function getSpotifyTrackId(song) {
  if (!song) return null;
  const fromUri = String(song.uri || '').match(/spotify:track:([A-Za-z0-9]+)/);
  if (fromUri?.[1]) return fromUri[1];
  const fromUrl = String(song.url || '').match(/open\.spotify\.com\/track\/([A-Za-z0-9]+)/);
  if (fromUrl?.[1]) return fromUrl[1];
  return null;
}

function buildSpotifyTrackUrl(song) {
  const trackId = getSpotifyTrackId(song);
  if (trackId) return `https://open.spotify.com/track/${trackId}`;
  if (song?.url && /open\.spotify\.com/.test(String(song.url))) return String(song.url);
  return null;
}

function updateSpotifyPlayer(song, forceAutoplay = false) {
  const embed = els.spotifyEmbed;
  const status = els.spotifyPlayerStatus;
  if (!embed || !status) return;

  if (!song) {
    embed.src = 'about:blank';
    status.textContent = 'Importa una llista de Spotify per reproduir les cançons.';
    return;
  }

  const trackId = getSpotifyTrackId(song);
  if (!trackId) {
    status.textContent = 'La cançó actual no té enllaç de Spotify.';
    return;
  }

  const autoplay = forceAutoplay || Boolean(els.spotifyAutoplay?.checked);
  const src = `https://open.spotify.com/embed/track/${trackId}?utm_source=generator${autoplay ? '&autoplay=1' : ''}`;
  if (embed.src !== src) embed.src = src;
  status.textContent = `Spotify: ${song.artist} — ${song.title}`;
}

function songKey(song) {
  return `${String(song?.artist || '').trim()}::${String(song?.title || '').trim()}`;
}

function updateQueueUi(current = null, next = null) {
  state.nextSong = next || null;
  if (els.queueCurrent) {
    els.queueCurrent.textContent = current
      ? `Actual: ${current.artist} — ${current.title}`
      : 'Actual: —';
  }
  if (els.queueNext) {
    els.queueNext.textContent = next
      ? `Següent: ${next.artist} — ${next.title}`
      : 'Següent: —';
  }
  if (els.queueBlockedInfo) {
    els.queueBlockedInfo.textContent = `Bloquejades: ${state.blockedSongs.size}`;
  }
  if (window.updateWizQueue) window.updateWizQueue(next);
}

async function warmSpotifyTrack(song) {
  const trackId = getSpotifyTrackId(song);
  if (!trackId || !spotifyConnected()) return;
  try {
    await spotifyApi(`/tracks/${encodeURIComponent(trackId)}`);
  } catch {
    // warming best effort
  }
}

async function refreshNextInQueue() {
  if (!state.session) {
    updateQueueUi(state.currentSong, null);
    return;
  }
  try {
    const peek = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/draw/peek`);
    const next = peek.done ? null : peek.song;
    updateQueueUi(state.currentSong, next);
    if (next) warmSpotifyTrack(next);
  } catch {
    updateQueueUi(state.currentSong, null);
  }
}

async function spotifyTogglePlayback() {
  const ok = await ensureSpotifyPlayer();
  if (!ok || !spotifyPlayback.player) return;
  await spotifyPlayback.player.togglePlay();
}

async function spotifyNextTrack() {
  const ok = await ensureSpotifyPlayer();
  if (!ok || !spotifyPlayback.player) return;
  await spotifyPlayback.player.nextTrack();
}

async function spotifyPreviousTrack() {
  const ok = await ensureSpotifyPlayer();
  if (!ok || !spotifyPlayback.player) return;
  await spotifyPlayback.player.previousTrack();
}

async function spotifySeekToRatio(ratio) {
  const ok = await ensureSpotifyPlayer();
  if (!ok || !spotifyPlayback.player) return;
  const stateNow = await spotifyPlayback.player.getCurrentState();
  const total = Number(stateNow?.duration || 0);
  if (!total) return;
  const pos = Math.max(0, Math.min(total, Math.floor(total * ratio)));
  await spotifyPlayback.player.seek(pos);
}

async function spotifySetVolume(v) {
  const ok = await ensureSpotifyPlayer();
  if (!ok || !spotifyPlayback.player) return;
  spotifyPlayback.volume = Math.max(0, Math.min(1, v));
  await spotifyPlayback.player.setVolume(spotifyPlayback.volume);
}

function updateNow(song) {
  state.currentSong = song || null;
  const blocked = song ? state.blockedSongs.has(songKey(song)) : false;
  if (!song) {
    els.nowArtist.textContent = '—';
    els.nowTitle.textContent = 'Esperant primera cançó';
    els.gameNowArtist.textContent = '—';
    els.gameNowTitle.textContent = 'Esperant...';
    updateSpotifyPlayer(null);
    updateQueueUi(null, null);
    return;
  }
  els.nowArtist.textContent = song.artist;
  els.nowTitle.textContent = blocked ? `${song.title} (bloquejada)` : song.title;
  els.gameNowArtist.textContent = song.artist;
  els.gameNowTitle.textContent = blocked ? `${song.title} (bloquejada)` : song.title;
  if (blocked) {
    setSpotifySdkStatus('cançó sense reproducció');
    updateSpotifyPlayer(song, false);
  } else {
    spotifyPlaySong(song, Boolean(els.spotifyAutoplay?.checked));
  }
  updateQueueUi(song, null);
}

// ── Drawn history ─────────────────────────────────────────────────────────────

function addToHistory(song, index) {
  const empty = els.drawnHistory.querySelector('.drawn-empty');
  if (empty) empty.remove();

  const li = document.createElement('li');
  const num = document.createElement('span');
  num.className = 'd-num';
  num.textContent = String(index);
  const artist = document.createElement('span');
  artist.className = 'd-artist';
  artist.textContent = song.artist;
  const sep = document.createElement('span');
  sep.className = 'd-sep';
  sep.textContent = ' — ';
  const title = document.createElement('span');
  title.className = 'd-title';
  title.textContent = song.title;
  li.append(num, artist, sep, title);
  els.drawnHistory.prepend(li);
}

function rebuildHistory(songs) {
  els.drawnHistory.innerHTML = '';
  if (!songs.length) {
    els.drawnHistory.innerHTML = '<li class="drawn-empty">Encara no ha sonat cap cançó.</li>';
    return;
  }
  songs.forEach((song, i) => addToHistory(song, i + 1));
}

// ── Apply a drawn song (SSE or manual draw) ───────────────────────────────────

function applyDrawSong(song, drawnCount) {
  if (!song) {
    state.playlistDone = true;
    els.nowArtist.textContent = 'Fi de partida';
    els.nowTitle.textContent = `Han sonat totes les cançons (${drawnCount})`;
    els.gameNowArtist.textContent = 'Fi de partida';
    els.gameNowTitle.textContent = `Han sonat totes les cançons (${drawnCount})`;
    if (els.eventBigCounter) els.eventBigCounter.textContent = `${drawnCount} / ${els.totalSongs.textContent || '—'}`;
    if (els.drawNext) { els.drawNext.disabled = true; els.drawNext.innerHTML = svgIcon('check') + ' Playlist finalitzada'; }
    updateQueueUi(null, null);
    showToast('Totes les cançons han sonat!', 'success');
    if (window.updateWizNow) window.updateWizNow(null, drawnCount);
    return;
  }
  const key = `${song.artist}::${song.title}`;
  if (!state.drawnSongs.find((s) => `${s.artist}::${s.title}` === key)) {
    state.drawnSongs.push(song);
    addToHistory(song, drawnCount);
  }
  updateNow(song);
  els.drawnCount.textContent = drawnCount;
  if (els.eventBigCounter) els.eventBigCounter.textContent = `${drawnCount} / ${els.totalSongs.textContent || '—'}`;
  syncMarksFromDrawn();
  renderCard(activeCard());
  refreshNextInQueue();
  if (window.updateWizNow) window.updateWizNow(song, drawnCount);
}

// ── SSE connection ────────────────────────────────────────────────────────────

function connectLiveSSE(pin) {
  if (state.eventSource) {
    state.eventSource.close();
    state.eventSource = null;
  }

  const es = new EventSource(`/api/sessions/${encodeURIComponent(pin)}/events`);
  state.eventSource = es;

  es.onopen  = () => setLiveIndicator(true);
  es.onerror = () => setLiveIndicator(false);

  es.addEventListener('draw.next', (evt) => {
    const data = JSON.parse(evt.data);
    applyDrawSong(data.song, data.drawn);
  });

  es.addEventListener('session.snapshot', (evt) => {
    const data = JSON.parse(evt.data);
    if (!data?.session) return;
    if (!state.session || state.session.pin === data.session.pin) {
      els.totalSongs.textContent = data.session.songs;
      els.drawnCount.textContent = data.drawnCount ?? 0;
      if (data.lastSong) updateNow(data.lastSong);
    }
  });

  es.addEventListener('cards.created', (evt) => {
    const data = JSON.parse(evt.data);
    if (Array.isArray(data.cards) && data.cards.length) {
      state.cards = data.cards;
      state.activeCardIndex = 0;
      syncMarksFromDrawn();
      renderCard(activeCard());
      showToast(`Cartons actualitzats (${data.cards.length})`, 'success');
    }
  });

  es.addEventListener('session.updated', (evt) => {
    const data = JSON.parse(evt.data);
    if (!data?.session) return;
    if (state.session && state.session.pin === data.session.pin) {
      state.session = data.session;
      els.totalSongs.textContent = data.session.songs;
      showToast('Sessió sincronitzada', 'info');
    }
  });

  es.addEventListener('claim.checked', (evt) => {
    const data = JSON.parse(evt.data);
    const card = state.cards.find((c) => c.id === data.cardId);
    const message = claimMessage(data.result?.type, Boolean(data.result?.valid), card?.number);
    showToast(message, data.result?.valid ? 'success' : 'error');
    logClaim(message, Boolean(data.result?.valid));
  });

  es.addEventListener('ping', () => {
    setLiveIndicator(true);
  });
}

// ── Hydrate session ───────────────────────────────────────────────────────────

async function hydrateSession(pin) {
  const session = await api(`/api/sessions/${encodeURIComponent(pin)}`);
  const [cardsData, drawnData] = await Promise.all([
    api(`/api/sessions/${encodeURIComponent(pin)}/cards`),
    api(`/api/sessions/${encodeURIComponent(pin)}/drawn`),
  ]);

  state.session = session;
  renderImportReport(null);
  state.cards = cardsData.cards || [];
  state.activeCardIndex = 0;
  state.drawnSongs = drawnData.drawn || [];
  state.playlistDone = state.drawnSongs.length >= session.songs;

  els.rows.value = session.rows;
  els.cols.value = session.cols;
  els.seed.value = session.seed;
  els.totalSongs.textContent = session.songs;
  els.drawnCount.textContent = state.drawnSongs.length;
  if (els.eventBigCounter) els.eventBigCounter.textContent = `${state.drawnSongs.length} / ${session.songs}`;

  if (state.playlistDone) {
    els.drawNext.disabled = true;
    els.drawNext.innerHTML = svgIcon('check') + ' Playlist finalitzada';
  } else {
    els.drawNext.disabled = false;
    els.drawNext.innerHTML = svgIcon('play') + ' Següent cançó';
  }

  rebuildHistory(state.drawnSongs);
  syncMarksFromDrawn();

  if (state.drawnSongs.length > 0) {
    updateNow(state.drawnSongs[state.drawnSongs.length - 1]);
  } else {
    updateNow(null);
  }

  renderCard(activeCard());
  refreshNextInQueue();
  connectLiveSSE(pin);
  renderCardsList();
  showToast(`Sessió ${pin} carregada`, 'success');
}

// ── Event listeners ───────────────────────────────────────────────────────────

els.loadSession.addEventListener('click', async () => {
  try {
    const pin = els.pin.value.trim();
    if (!pin) throw new Error('Cal el PIN');
    await hydrateSession(pin);
    switchTab('locutor');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.connectLive.addEventListener('click', () => {
  const pin = els.pin.value.trim() || state.session?.pin;
  if (!pin) { showToast('Cal el PIN per al temps real', 'error'); return; }
  connectLiveSSE(pin);
  showToast('Connectant en temps real...', 'info');
});

els.spotifyConnect?.addEventListener('click', async () => {
  try {
    await spotifyStartLogin();
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.spotifyDisconnect?.addEventListener('click', () => {
  spotifyLogout();
  showToast('Spotify desconnectat', 'info');
});

els.spotifyPlayCurrent?.addEventListener('click', () => {
  if (!state.currentSong) {
    showToast('Encara no sona cap cançó', 'error');
    return;
  }
  const trackId = getSpotifyTrackId(state.currentSong);
  if (!trackId) {
    showToast('La cançó actual no està enllaçada a Spotify', 'error');
    return;
  }
  updateSpotifyPlayer(state.currentSong, true);
  showToast('Cançó carregada al reproductor de Spotify', 'info');
});

els.spotifyOpenCurrent?.addEventListener('click', () => {
  if (!state.currentSong) {
    showToast('Encara no sona cap cançó', 'error');
    return;
  }
  const url = buildSpotifyTrackUrl(state.currentSong);
  if (!url) {
    showToast('La cançó actual no és a Spotify', 'error');
    return;
  }
  window.open(url, '_blank');
});

els.spotifyToggle?.addEventListener('click', async () => {
  try {
    await spotifyTogglePlayback();
  } catch (error) {
    showToast(error.message || 'No es pot canviar la reproducció', 'error');
  }
});

els.spotifyNext?.addEventListener('click', async () => {
  try {
    await spotifyNextTrack();
  } catch (error) {
    showToast(error.message || 'No es pot avancar', 'error');
  }
});

els.spotifyPrev?.addEventListener('click', async () => {
  try {
    await spotifyPreviousTrack();
  } catch (error) {
    showToast(error.message || 'No es pot retrocedir', 'error');
  }
});

els.spotifySeek?.addEventListener('change', async () => {
  const ratio = Number(els.spotifySeek.value || 0) / 1000;
  try {
    await spotifySeekToRatio(ratio);
  } catch (error) {
    showToast(error.message || 'No es pot moure', 'error');
  }
});

els.spotifyVolume?.addEventListener('input', async () => {
  const v = Number(els.spotifyVolume.value || 80) / 100;
  try {
    await spotifySetVolume(v);
  } catch {
    // keep silent for slider moves
  }
});

els.drawRepeat?.addEventListener('click', async () => {
  if (!state.currentSong) {
    showToast('Encara no sona cap cançó per repetir', 'error');
    return;
  }
  await spotifyPlaySong(state.currentSong, true);
});

els.drawBlock?.addEventListener('click', () => {
  if (!state.currentSong) {
    showToast('Encara no sona cap cançó', 'error');
    return;
  }
  const key = songKey(state.currentSong);
  if (state.blockedSongs.has(key)) {
    state.blockedSongs.delete(key);
    showToast('Es tornarà a reproduir automàticament', 'info');
  } else {
    state.blockedSongs.add(key);
    showToast('No es reproduirà automàticament', 'info');
  }
  updateNow(state.currentSong);
  updateQueueUi(state.currentSong, null);
});

els.drawSkip?.addEventListener('click', () => {
  els.drawNext?.click();
});

els.eventModeToggle?.addEventListener('click', () => {
  document.body.classList.toggle('event-mode');
  const active = document.body.classList.contains('event-mode');
  if (els.eventModeToggle) els.eventModeToggle.textContent = active ? 'Sortir mode esdeveniment' : 'Mode esdeveniment';
  showToast(active ? 'Mode esdeveniment activat' : 'Mode esdeveniment desactivat', 'info');
});

els.spotifyClientId?.addEventListener('change', () => {
  const v = (els.spotifyClientId.value || '').trim();
  if (v) lsSet(SPOT_KEYS.clientId, v);
});

els.reviewSongs?.addEventListener('click', async () => {
  try {
    const songs = parseSongsFromTextarea(els.songs.value);
    const existingSongs = [];
    const report = await withBusy(els.reviewSongs, 'Revisant…',
      () => api('/api/tools/analyze-songs', {
        method: 'POST',
        body: { songs, existingSongs },
      }));
    renderImportReport(report);
    showToast(`Revisio llesta: ${report.duplicateCount} duplicades, ${report.conflictiveCount} conflictives`, 'info');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.goToMobileTab?.addEventListener('click', () => {
  switchTab('mobile');
  refreshPhoneConnectionUrl();
});

els.refreshPhoneUrl?.addEventListener('click', async () => {
  await refreshPhoneConnectionUrl();
  if (els.phoneUrl?.value) showToast('Adreça per al mòbil actualitzada', 'info');
});

els.copyPhoneUrl?.addEventListener('click', async () => {
  const value = (els.phoneUrl?.value || '').trim();
  if (!value) { showToast('Falta l’adreça per al mòbil', 'error'); return; }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const tmp = document.createElement('input');
      tmp.value = value;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
    }
    showToast('URL copiada', 'success');
  } catch {
    showToast('No es pot copiar la URL', 'error');
  }
});

els.refreshMobileInfo?.addEventListener('click', async () => {
  await refreshPhoneConnectionUrl();
  if (els.phoneUrlBig?.value) showToast('Informacio del mobil actualitzada', 'info');
});

els.copyMobileUrl?.addEventListener('click', async () => {
  const value = (els.phoneUrlBig?.value || els.phoneUrl?.value || '').trim();
  if (!value) { showToast('URL buida', 'error'); return; }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const tmp = document.createElement('input');
      tmp.value = value;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
    }
    showToast('URL copiada', 'success');
  } catch {
    showToast('No s\'ha pogut copiar l\'URL', 'error');
  }
});

els.shareMobileUrl?.addEventListener('click', async () => {
  const value = (els.phoneUrlBig?.value || els.phoneUrl?.value || '').trim();
  if (!value) { showToast('URL buida', 'error'); return; }
  try {
    if (navigator.share) {
      await navigator.share({
        title: 'Connexió mòbil QUINAPP',
        url: value
      });
    } else {
      showToast('Compartir no disponible en aquest navegador', 'error');
    }
  } catch {
    // User cancelled share or error
  }
});

els.testMobileConnection?.addEventListener('click', async () => {
  const value = (els.phoneUrlBig?.value || els.phoneUrl?.value || '').trim();
  if (!value) { showToast('URL del mobil buida', 'error'); return; }
  try {
    const probe = await api('/api/system/probe', {
      method: 'POST',
      body: { url: value },
    });
    if (probe.ok) {
      showToast('El mòbil hi pot arribar', 'success');
    } else {
      showToast('El mòbil no arriba a l’app. Comprova que siguin a la mateixa Wi-Fi.', 'error');
    }
  } catch (error) {
    showToast(error.message || 'No s’ha pogut provar la connexió', 'error');
  }
});

els.playlistProvider?.addEventListener('change', () => {
  els.playlistCredential.placeholder =
    els.playlistProvider.value === 'youtube'
      ? 'YouTube Data API key'
      : els.playlistProvider.value === 'spotify'
        ? 'Token de Spotify (opcional si ja l’has connectat)'
        : 'API Key / Token';
});

els.pdfPreset?.addEventListener('change', () => {
  applyPdfPreset(els.pdfPreset.value || 'evento');
});

els.importPlaylist?.addEventListener('click', async () => {
  try {
    const playlistUrl = els.playlistUrl.value.trim();
    if (!playlistUrl) throw new Error('Falta la URL de la llista');
    const provider = els.playlistProvider.value || 'auto';
    const credential = els.playlistCredential.value.trim();
    const detected = provider === 'auto' ? detectPlaylistProvider(playlistUrl) : provider;
    let spotifyToken = '';
    let youtubeApiKey = '';
    if (detected === 'spotify') {
      spotifyToken = credential || await spotifyGetValidToken() || '';
      if (!spotifyToken) {
        throw new Error('Falta la credencial de Spotify: prem "Connectar Spotify (PKCE)" i revisa Client ID + Redirect URI, o enganxa un token OAuth manual');
      }
    } else if (detected === 'youtube') {
      youtubeApiKey = credential;
      if (!youtubeApiKey) throw new Error('Falta la clau YouTube Data API v3: enganxa la clau al camp de credencial');
    }

    const parsed = await withBusy(els.importPlaylist, 'Important llista…',
      () => api('/api/tools/import-playlist', {
        method: 'POST',
        body: {
          url: playlistUrl,
          provider,
          apiKey: youtubeApiKey,
          token: spotifyToken,
        },
      }));
    if (!parsed.songs?.length) throw new Error('Llista buida o no llegible');
    els.songs.value = parsed.songs.map((s) => `${s.artist} - ${s.title}`).join('\n');
    showToast(`Llista ${parsed.provider} importada (${parsed.count})`, 'success');

    if (state.session) {
      const updated = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/import-songs`, {
        method: 'POST',
        body: { songs: parsed.songs },
      });
      state.session = updated;
      state.cards = [];
      state.activeCardIndex = 0;
      state.drawnSongs = [];
      state.marked = new Set();
      els.totalSongs.textContent = updated.songs;
      els.drawnCount.textContent = 0;
      rebuildHistory([]);
      updateNow(null);
      renderCard(null);
      showToast('Sessió actualitzada amb la llista', 'info');
      if (updated.importReport) renderImportReport(updated.importReport);
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.createSession.addEventListener('click', async () => {
  try {
    const seed = els.seed.value.trim() || Date.now().toString(36);
    const payload = {
      pin: els.pin.value.trim(),
      seed,
      rows: Number(els.rows.value),
      cols: Number(els.cols.value),
      songsText: els.songs.value,
      adminPin: (els.adminPin?.value || '').trim(),
      preventDupes: true,
    };
    const session = await withBusy(els.createSession, 'Creant sessió…',
      () => api('/api/sessions', { method: 'POST', body: payload }));
    state.session = session;
    renderImportReport(null);
    state.cards = [];
    state.activeCardIndex = 0;
    state.drawnSongs = [];
    state.marked = new Set();
    state.playlistDone = false;
    els.drawNext.disabled = false;
    els.drawNext.innerHTML = svgIcon('play') + ' Següent cançó';
    els.totalSongs.textContent = session.songs;
    els.drawnCount.textContent = 0;
    rebuildHistory([]);
    updateNow(null);
    renderCard(null);
    connectLiveSSE(session.pin);
    showToast(`Sessió ${session.pin} creada`, 'success');
    switchTab('locutor');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.createCards.addEventListener('click', async () => {
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    const count = Number(els.cardsCount.value || 2);
    const data = await withBusy(els.createCards, 'Generant cartons…',
      () => api(`/api/sessions/${encodeURIComponent(state.session.pin)}/cards`, {
        method: 'POST',
        body: { count },
      }));
    state.cards = data.cards;
    state.activeCardIndex = 0;
    syncMarksFromDrawn();
    renderCard(activeCard());
    renderCardsList();
    showToast(`${data.cards.length} cartons generats`, 'success');
    switchTab('game');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.resetRound?.addEventListener('click', async () => {
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    const adminPin = (els.adminPin?.value || '').trim();
    const ok = confirm(`Nova tanda a ${state.session.pin}? Esborra els cartons i sortejos d'aquesta sessió. No es pot desfer.`);
    if (!ok) return;
    const updated = await withBusy(els.resetRound, 'Reiniciant…',
      () => api(`/api/sessions/${encodeURIComponent(state.session.pin)}/reset-round`, {
        method: 'POST',
        body: { adminPin },
      }));
    state.session = updated;
    state.cards = [];
    state.activeCardIndex = 0;
    state.drawnSongs = [];
    state.marked = new Set();
    els.drawnCount.textContent = 0;
    rebuildHistory([]);
    updateNow(null);
    renderCard(null);
    showToast('Nova tanda creada (sense cartons ni sortejos previs)', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.deleteSessionBtn?.addEventListener('click', async () => {
  try {
    if (!state.session) throw new Error('No hi ha cap sessió activa');
    const adminPin = (els.adminPin?.value || '').trim();
    const ok = confirm(`Esborrar la sessió ${state.session.pin}? Aquesta acció no es pot desfer.`);
    if (!ok) return;
    await api(`/api/sessions/${encodeURIComponent(state.session.pin)}`, {
      method: 'DELETE',
      body: { adminPin },
    });
    state.session = null;
    state.cards = [];
    state.activeCardIndex = 0;
    state.drawnSongs = [];
    state.marked = new Set();
    rebuildHistory([]);
    updateNow(null);
    renderCard(null);
    showToast('Sessió esborrada', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.drawNext.addEventListener('click', async () => {
  if (els.drawNext.disabled) return;
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    els.drawNext.disabled = true;
    const data = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/draw/next`, { method: 'POST' });
    if (data.done) {
      applyDrawSong(null, data.drawn);
      els.drawNext.disabled = true;
      els.drawNext.innerHTML = svgIcon('check') + ' Playlist finalitzada';
      return;
    }
    applyDrawSong(data.song, data.drawn);
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    if (!state.playlistDone) els.drawNext.disabled = false;
  }
});

els.undoDraw?.addEventListener('click', async () => {
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    const adminPin = els.adminPin?.value?.trim();
    const data = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/draw/undo`, {
      method: 'POST',
      body: adminPin ? { adminPin } : {},
    });
    if (!data.undone) {
      showToast('No hi ha sortejos per desfer', 'info');
      return;
    }
    await hydrateSession(state.session.pin);
    showToast('Ultim sorteig desfet', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.locutorFullscreen?.addEventListener('click', async () => {
  try {
    const root = document.documentElement;
    if (!document.fullscreenElement) {
      await root.requestFullscreen();
      switchTab('locutor');
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    showToast(error.message || 'No es pot canviar la pantalla completa', 'error');
  }
});

els.exportLogJson?.addEventListener('click', () => {
  if (!state.session) { showToast('Primer crea o carrega una sessió', 'error'); return; }
  window.open(`/api/sessions/${encodeURIComponent(state.session.pin)}/log-export?format=json`, '_blank');
});

els.exportLogCsv?.addEventListener('click', () => {
  if (!state.session) { showToast('Primer crea o carrega una sessió', 'error'); return; }
  window.open(`/api/sessions/${encodeURIComponent(state.session.pin)}/log-export?format=csv`, '_blank');
});

const CLAIM_LABELS = { linea: 'Línia', bingo: 'Quina' };

// Claims arrive while the host may be looking away: keep them in a list too.
function logClaim(message, valid) {
  const list = document.getElementById('wizClaims');
  if (!list) return;
  list.querySelector('.drawn-empty')?.remove();
  const li = document.createElement('li');
  li.className = `claim-item ${valid ? 'claim-ok' : 'claim-bad'}`;
  li.textContent = `${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${message}`;
  list.prepend(li);
}

function claimMessage(type, valid, cardNumber) {
  const label = CLAIM_LABELS[type] || 'Reclamació';
  const card = cardNumber ? ` · Cartó #${cardNumber}` : '';
  return valid ? `${label} vàlida!${card}` : `${label} no vàlida${card}`;
}

async function submitClaim(type) {
  try {
    if (!state.session || !activeCard()) throw new Error('Primer crea una sessió i genera cartons');
    const result = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/claims`, {
      method: 'POST',
      body: { cardId: activeCard().id, type },
    });
    showToast(claimMessage(type, result.valid, activeCard().number), result.valid ? 'success' : 'error');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

els.claimLine.addEventListener('click', () => submitClaim('linea'));
els.claimBingo.addEventListener('click', () => submitClaim('bingo'));

els.prevCard.addEventListener('click', () => {
  if (!state.cards.length) return;
  state.activeCardIndex = Math.max(0, state.activeCardIndex - 1);
  syncMarksFromDrawn();
  renderCard(activeCard());
});

els.nextCard.addEventListener('click', () => {
  if (!state.cards.length) return;
  state.activeCardIndex = Math.min(state.cards.length - 1, state.activeCardIndex + 1);
  syncMarksFromDrawn();
  renderCard(activeCard());
});

els.downloadCurrentPdf?.addEventListener('click', () => {
  const card = activeCard();
  if (!state.session || !card) { showToast('Primer crea una sessió i genera cartons', 'error'); return; }
  window.open(`/api/sessions/${encodeURIComponent(state.session.pin)}/cards/${encodeURIComponent(card.id)}/pdf`, '_blank');
});

els.showCardQr?.addEventListener('click', async () => {
  const card = activeCard();
  if (!state.session || !card) { showToast('Primer crea una sessió i genera cartons', 'error'); return; }
  const cardPath = `/play-card?pin=${encodeURIComponent(state.session.pin)}&card=${encodeURIComponent(card.id)}`;
  try {
    const qr = await serverQr(cardPath);
    if (!qr.qrDataUrl) throw new Error('no qr');
    showQrModal(`QR Cartó #${card.number}`, qr.qrDataUrl, qr.url || `${location.origin}${cardPath}`);
  } catch (err) {
    showToast('Error generant el QR', 'error');
  }
});

els.downloadPdf?.addEventListener('click', async () => {
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    if (!state.cards.length) throw new Error('No hi ha cartons per exportar');
    const card = activeCard();
    const scope = els.pdfScope?.value || 'all';
    const payload = {
      format: els.pdfFormat?.value || 'a4-2up',
      preset: els.pdfPreset?.value || 'evento',
      showMeta: Boolean(els.pdfShowMeta?.checked),
      highContrast: Boolean(els.pdfHighContrast?.checked),
      title: els.pdfPunkTitle?.value || '',
      label: els.pdfPunkLabel?.value || '',
      cardIds: scope === 'current' && card ? [card.id] : null,
    };
    const blob = await withBusy(els.downloadPdf, 'Generant PDF…',
      () => apiBinary(`/api/sessions/${encodeURIComponent(state.session.pin)}/pdf-pro`, {
        method: 'POST',
        body: payload,
      }));
    const suffix = payload.cardIds ? `card-${card?.number || 1}` : 'all-cards';
    downloadBlob(blob, `quinapp-${state.session.pin}-${suffix}.pdf`);
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.previewPdf?.addEventListener('click', async () => {
  try {
    const card = activeCard();
    if (!state.session || !card) throw new Error('Primer crea una sessió i genera cartons');
    const blob = await withBusy(els.previewPdf, 'Generant…', async () => {
      const q = new URLSearchParams({
        preset: els.pdfPreset?.value || 'evento',
        title: els.pdfPunkTitle?.value || '',
        label: els.pdfPunkLabel?.value || '',
      });
      const res = await fetch(`/api/sessions/${encodeURIComponent(state.session.pin)}/cards/${encodeURIComponent(card.id)}/pdf?${q}`);
      if (!res.ok) throw new Error('No es pot generar la previsualitzacio PDF');
      return res.blob();
    });
    const url = URL.createObjectURL(blob);
    if (els.pdfPreviewFrame) els.pdfPreviewFrame.src = url;
    if (els.pdfPreviewWrap) els.pdfPreviewWrap.classList.remove('hidden');
    showToast('Previsualització del PDF generada', 'info');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

els.importCsv.addEventListener('click', () => els.csvFile.click());
els.importXlsx.addEventListener('click', () => els.xlsxFile.click());

els.csvFile.addEventListener('change', async () => {
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    const file = els.csvFile.files?.[0];
    if (!file) return;
    const csvText = await file.text();
    const { parsed, updated } = await withBusy(els.importCsv, 'Important CSV…', async () => {
      const parsed = await api('/api/tools/parse-csv', { method: 'POST', body: { csvText } });
      const updated = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/import-songs`, {
        method: 'POST',
        body: { songs: parsed.songs },
      });
      return { parsed, updated };
    });
    state.session = updated;
    state.cards = [];
    state.activeCardIndex = 0;
    state.drawnSongs = [];
    state.marked = new Set();
    els.songs.value = parsed.songs.map((s) => `${s.artist} - ${s.title}`).join('\n');
    renderCard(null);
    showToast(`${parsed.songs.length} cançons importades del CSV`, 'success');
    if (updated.importReport) renderImportReport(updated.importReport);
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    els.csvFile.value = '';
  }
});

els.xlsxFile.addEventListener('change', async () => {
  try {
    if (!state.session) throw new Error('Primer crea o carrega una sessió');
    const file = els.xlsxFile.files?.[0];
    if (!file) return;
    const arrBuf = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(arrBuf);
    const { parsed, updated } = await withBusy(els.importXlsx, 'Important XLSX…', async () => {
      const parsed = await api('/api/tools/parse-xlsx', { method: 'POST', body: { base64 } });
      const updated = await api(`/api/sessions/${encodeURIComponent(state.session.pin)}/import-songs`, {
        method: 'POST',
        body: { songs: parsed.songs },
      });
      return { parsed, updated };
    });
    state.session = updated;
    state.cards = [];
    state.activeCardIndex = 0;
    state.drawnSongs = [];
    state.marked = new Set();
    els.songs.value = parsed.songs.map((s) => `${s.artist} - ${s.title}`).join('\n');
    renderCard(null);
    showToast(`${parsed.songs.length} cançons importades de l’Excel`, 'success');
    if (updated.importReport) renderImportReport(updated.importReport);
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    els.xlsxFile.value = '';
  }
});

// ── Init ──────────────────────────────────────────────────────────────────────
renderIcons();
setLiveIndicator(false);
setServerIndicator(false);
applyPdfPreset(els.pdfPreset?.value || 'evento');
if (els.spotifyClientId) {
  els.spotifyClientId.value = lsGet(SPOT_KEYS.clientId) || '';
}
if (els.playlistProvider) {
  els.playlistProvider.dispatchEvent(new Event('change'));
}
updateSpotifyStatus();
updateSpotifyPlayer(null);

(async function initSpotifyAuth() {
  try {
    await refreshServerHealthIndicator();
    await refreshPhoneConnectionUrl();
    await hydrateSpotifyClientIdFromServer();
    await spotifyHandleRedirect();
    if (window.__wizResume) window.__wizResume();
    // Optional deep-link: ?load=PIN opens the app already on that session.
    const loadPin = new URLSearchParams(location.search).get('load');
    if (loadPin) {
      els.pin.value = loadPin;
      await hydrateSession(loadPin).catch(() => {});
    }
    // Restore the tab from the URL hash (deep-linkable views).
    const initialTab = (location.hash || '').replace('#', '');
    if (VALID_TABS.includes(initialTab)) switchTab(initialTab);
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    updateSpotifyStatus();
    setInterval(refreshServerHealthIndicator, 6000);
  }
})();

document.addEventListener('keydown', (event) => {
  // One-key shortcuts only on the visible locutor tab: never over browser
  // shortcuts (Cmd+R/F/S), focused controls (Space must press the button) or a modal.
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target?.closest?.('input, textarea, select, button, a, summary, [role="button"], [contenteditable="true"]')) return;
  if (document.querySelector('.modal-overlay')) return;
  const locutorVisible = document.body.classList.contains('advanced')
    && !document.getElementById('tab-locutor')?.classList.contains('hidden');
  if (!locutorVisible) return;
  const key = String(event.key || '').toLowerCase();

  if (event.code === 'Space') {
    event.preventDefault();
    els.drawNext?.click();
    return;
  }
  if (key === 's' || key === 'n') {
    event.preventDefault();
    els.drawSkip?.click();
    return;
  }
  if (key === 'r') {
    event.preventDefault();
    els.drawRepeat?.click();
    return;
  }
  if (key === 'b') {
    event.preventDefault();
    els.drawBlock?.click();
    return;
  }
  if (key === 'u') {
    event.preventDefault();
    els.undoDraw?.click();
    return;
  }
  if (key === 'f') {
    event.preventDefault();
    els.locutorFullscreen?.click();
  }
});

// ── Assistent guiat (vista base, 5 passos) ────────────────────────────────────
(function initWizard() {
  const W = {
    section: document.getElementById('wizard'),
    dots: Array.from(document.querySelectorAll('.wiz-step-dot')),
    panels: Array.from(document.querySelectorAll('.wiz-panel')),
    modeToggle: document.getElementById('modeToggle'),
    spotConnect: document.getElementById('wizSpotifyConnect'),
    spotStatus: document.getElementById('wizSpotifyStatus'),
    clientIdWrap: document.getElementById('wizClientIdWrap'),
    redirectUri: document.getElementById('wizRedirectUri'),
    spotPlan: document.getElementById('wizSpotifyPlan'),
    paste: document.getElementById('wizPaste'),
    pasteAdd: document.getElementById('wizPasteAdd'),
    fileBtn: document.getElementById('wizFileBtn'),
    file: document.getElementById('wizFile'),
    clientId: document.getElementById('wizClientId'),
    skipSpotify: document.getElementById('wizSkipSpotify'),
    next1: document.getElementById('wizNext1'),
    playlistUrl: document.getElementById('wizPlaylistUrl'),
    importBtn: document.getElementById('wizImport'),
    importStatus: document.getElementById('wizImportStatus'),
    next2: document.getElementById('wizNext2'),
    songList: document.getElementById('wizSongList'),
    songCount: document.getElementById('wizSongCount'),
    addSong: document.getElementById('wizAddSong'),
    next3: document.getElementById('wizNext3'),
    count: document.getElementById('wizCount'),
    generate: document.getElementById('wizGenerate'),
    genResult: document.getElementById('wizGenResult'),
    pinOut: document.getElementById('wizPin'),
    downloadPdf: document.getElementById('wizDownloadPdf'),
    model: document.getElementById('wizModel'),
    punkFields: document.getElementById('wizPunkFields'),
    punkTitle: document.getElementById('wizPunkTitle'),
    punkLabel: document.getElementById('wizPunkLabel'),
    next4: document.getElementById('wizNext4'),
    drawNext: document.getElementById('wizDrawNext'),
    nowArtist: document.getElementById('wizNowArtist'),
    nowTitle: document.getElementById('wizNowTitle'),
    counter: document.getElementById('wizCounter'),
    nextSong: document.getElementById('wizNextSong'),
    togglePlay: document.getElementById('wizTogglePlay'),
    snippet: document.getElementById('wizSnippet'),
    check: document.getElementById('wizCheck'),
    project: document.getElementById('wizProject'),
    history: document.getElementById('wizHistory'),
    spotifyHint: document.getElementById('wizSpotifyHint'),
    openConsole: document.getElementById('wizOpenConsole'),
    restart: document.getElementById('wizRestart'),
  };
  if (!W.section) return;

  const MODE_KEY = 'qm_mode';
  const RESUME_KEY = 'qm_wiz_resume';
  const STATE_KEY = 'qm_wiz_state';
  const MIN_SONGS = 15; // 3×5 per defecte
  const wstate = { songs: [], pin: null };
  let curStep = 1;

  function saveWiz() {
    try { lsSet(STATE_KEY, JSON.stringify({ songs: wstate.songs, pin: wstate.pin, step: curStep })); } catch {}
  }

  function setMode(advanced) {
    document.body.classList.toggle('advanced', advanced);
    lsSet(MODE_KEY, advanced ? 'advanced' : 'wizard');
    if (W.modeToggle) W.modeToggle.textContent = advanced ? 'Tornar a l’assistent' : 'Mode avançat';
    // The skip link must target the visible view (#main is hidden in wizard mode).
    document.querySelector('.skip-link')?.setAttribute('href', advanced ? '#main' : '#wizard');
  }
  W.modeToggle?.addEventListener('click', () => setMode(!document.body.classList.contains('advanced')));
  // La vista per defecte és SEMPRE l'assistent; només el deep-link ?mode=advanced l'obre.
  setMode(new URLSearchParams(location.search).get('mode') === 'advanced');

  function showStep(n) {
    curStep = n;
    W.panels.forEach((p) => { p.hidden = Number(p.dataset.wiz) !== n; });
    W.dots.forEach((d) => {
      const s = Number(d.dataset.step);
      d.classList.toggle('active', s === n);
      d.classList.toggle('done', s < n);
    });
    saveWiz();
  }

  // Pas 1 — Spotify
  // Each host brings their own Spotify app (Client ID). Spotify only accepts
  // https or the loopback IP as redirect, so the guide shows the right one.
  if (W.redirectUri) {
    const loopback = ['127.0.0.1', 'localhost'].includes(location.hostname);
    W.redirectUri.textContent = loopback ? `http://127.0.0.1:${location.port || 80}/` : `${location.origin}/`;
  }

  // Premium is needed for in-app playback; say so right after connecting,
  // not in the middle of the event.
  let spotifyPlanChecked = false;
  async function checkSpotifyPlan() {
    if (spotifyPlanChecked || !W.spotPlan) return;
    spotifyPlanChecked = true;
    try {
      const me = await spotifyApi('/me');
      W.spotPlan.textContent = me?.product === 'premium'
        ? 'Compte Premium: les cançons sonaran soles durant la partida.'
        : 'Compte gratuït: pots importar llistes, però QUINAPP no pot fer sonar la música. Posa-la tu des de l’app de Spotify.';
      W.spotPlan.hidden = false;
    } catch {
      spotifyPlanChecked = false;
    }
  }

  function refreshSpotifyStep() {
    const connected = spotifyConnected();
    if (W.spotStatus) {
      W.spotStatus.innerHTML = connected ? (svgIcon('check') + ' Connectat') : 'No connectat';
      W.spotStatus.classList.toggle('ok', connected);
    }
    if (W.next1) W.next1.disabled = !connected;
    if (connected) checkSpotifyPlan();
  }
  W.spotConnect?.addEventListener('click', async () => {
    try {
      const cid = (W.clientId?.value || '').trim() || currentSpotifyClientId();
      if (!cid) {
        // Cap Client ID configurat: revela el camp un sol cop en lloc de fallar.
        if (W.clientIdWrap) { W.clientIdWrap.hidden = false; W.clientIdWrap.open = true; }
        W.clientId?.focus();
        showToast('Spotify no està configurat en aquest equip. Omple el Client ID o continua manualment.', 'info');
        return;
      }
      if ((W.clientId?.value || '').trim()) lsSet(SPOT_KEYS.clientId, cid);
      // No usem withBusy: canviaria textContent i eliminaria el logo SVG.
      if (W.spotConnect) W.spotConnect.disabled = true;
      let ok = false;
      try { ok = await spotifyStartLoginPopup(); }
      finally { if (W.spotConnect) W.spotConnect.disabled = false; }
      refreshSpotifyStep();
      if (ok || spotifyConnected()) {
        showToast('Spotify connectat', 'success');
        showStep(2);
      }
    } catch (e) { showToast(e.message, 'error'); }
  });
  W.skipSpotify?.addEventListener('click', () => {
    if (!wstate.songs.length) wstate.songs = [{ artist: '', title: '' }];
    renderSongs();
    showStep(3);
  });
  W.next1?.addEventListener('click', () => showStep(2));

  // Pas 2 — import playlist
  W.importBtn?.addEventListener('click', async () => {
    try {
      const url = (W.playlistUrl?.value || '').trim();
      if (!url) throw new Error("Enganxa l'enllaç d'una llista de Spotify");
      const provider = detectPlaylistProvider(url);
      if (provider === 'youtube') throw new Error("Les llistes de YouTube s'importen des del Mode avançat.");
      let token = '';
      if (provider === 'spotify' || provider === 'unknown') token = (await spotifyGetValidToken()) || '';
      const parsed = await withBusy(W.importBtn, 'Important…', () => api('/api/tools/import-playlist', {
        method: 'POST', body: { url, provider: 'auto', token },
      }));
      if (!parsed.songs?.length) throw new Error('Llista buida o no llegible');
      // Conserva uri/url/provider per mantenir l'enllaç de Spotify (reproducció).
      wstate.songs = parsed.songs.map((s) => ({
        artist: s.artist || '',
        title: s.title || '',
        url: s.url || null,
        uri: s.uri || null,
        provider: s.provider || null,
      }));
      if (W.importStatus) W.importStatus.textContent = `${parsed.songs.length} cançons importades.`;
      if (W.next2) W.next2.disabled = false;
      saveWiz();
    } catch (e) { showToast(e.message, 'error'); }
  });
  W.next2?.addEventListener('click', () => { renderSongs(); showStep(3); });

  // Pas 3 — editar
  function validSongs() {
    return wstate.songs.filter((s) => (s.artist || '').trim() && (s.title || '').trim());
  }
  function updateCount() {
    const n = validSongs().length;
    if (W.songCount) {
      W.songCount.textContent = `${n} cançons (mínim ${MIN_SONGS})`;
      W.songCount.classList.toggle('bad', n < MIN_SONGS);
    }
    if (W.next3) W.next3.disabled = n < MIN_SONGS;
    saveWiz();
  }
  function renderSongs() {
    if (!W.songList) return;
    W.songList.innerHTML = '';
    wstate.songs.forEach((song, i) => {
      const row = document.createElement('div');
      row.className = 'wiz-song-row';
      const a = document.createElement('input');
      a.value = song.artist || ''; a.placeholder = 'Artista'; a.setAttribute('aria-label', 'Artista');
      const t = document.createElement('input');
      t.value = song.title || ''; t.placeholder = 'Títol'; t.setAttribute('aria-label', 'Títol');
      a.addEventListener('input', () => { wstate.songs[i].artist = a.value; updateCount(); });
      t.addEventListener('input', () => { wstate.songs[i].title = t.value; updateCount(); });
      const del = document.createElement('button');
      del.type = 'button'; del.textContent = '✕'; del.setAttribute('aria-label', 'Esborrar cançó');
      del.addEventListener('click', () => { wstate.songs.splice(i, 1); renderSongs(); });
      row.append(a, t, del);
      W.songList.appendChild(row);
    });
    updateCount();
  }
  // No Spotify: paste "Artista - Títol" lines or upload a CSV/Excel file.
  function addSongs(list) {
    const added = list.filter((x) => (x.artist || '').trim() && (x.title || '').trim())
      .map((x) => ({ artist: x.artist.trim(), title: x.title.trim() }));
    if (!added.length) throw new Error('No hem trobat cap cançó. Fes servir el format «Artista - Títol».');
    wstate.songs = [...wstate.songs.filter((x) => (x.artist || '').trim() || (x.title || '').trim()), ...added];
    renderSongs();
    showToast(`${added.length} cançons afegides`, 'success');
  }
  W.pasteAdd?.addEventListener('click', () => {
    try {
      addSongs(parseSongsFromTextarea(W.paste?.value || ''));
      if (W.paste) W.paste.value = '';
    } catch (e) { showToast(e.message, 'error'); }
  });
  W.fileBtn?.addEventListener('click', () => W.file?.click());
  W.file?.addEventListener('change', async () => {
    const file = W.file.files?.[0];
    if (!file) return;
    try {
      const parsed = await withBusy(W.fileBtn, 'Llegint el fitxer…', async () => (/\.xlsx$/i.test(file.name)
        ? api('/api/tools/parse-xlsx', { method: 'POST', body: { base64: arrayBufferToBase64(await file.arrayBuffer()) } })
        : api('/api/tools/parse-csv', { method: 'POST', body: { csvText: await file.text() } })));
      addSongs(parsed.songs || []);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      W.file.value = '';
    }
  });

  W.addSong?.addEventListener('click', () => {
    wstate.songs.push({ artist: '', title: '' });
    renderSongs();
    W.songList.lastElementChild?.querySelector('input')?.focus();
  });
  W.next3?.addEventListener('click', () => showStep(4));

  // Pas 4 — generar
  function genPin() { return String(1000 + Math.floor(Math.random() * 9000)); }
  async function downloadWizPdf() {
    if (!wstate.pin) return;
    const blob = await apiBinary(`/api/sessions/${encodeURIComponent(wstate.pin)}/pdf-pro`, {
      method: 'POST',
      body: {
        format: 'a4-2up', preset: W.model?.value || 'evento', showMeta: true, highContrast: false, cardIds: null,
        title: W.punkTitle?.value || '', label: W.punkLabel?.value || '',
      },
    });
    downloadBlob(blob, `quinapp-${wstate.pin}-cartons.pdf`);
  }
  async function doGenerate() {
    const songs = validSongs();
    if (songs.length < MIN_SONGS) throw new Error(`Calen almenys ${MIN_SONGS} cançons`);
    const pin = genPin();
    const songsText = songs.map((s) => `${s.artist} - ${s.title}`).join('\n');
    await api('/api/sessions', { method: 'POST', body: { pin, songsText, rows: 3, cols: 5, preventDupes: true } });
    // Re-importa amb els objectes complets perquè es guardin uri/url de Spotify.
    if (songs.some((s) => s.uri || s.url)) {
      await api(`/api/sessions/${encodeURIComponent(pin)}/import-songs`, { method: 'POST', body: { songs } });
    }
    const count = Math.max(1, Math.min(200, Number(W.count?.value || 20)));
    await api(`/api/sessions/${encodeURIComponent(pin)}/cards`, { method: 'POST', body: { count } });
    wstate.pin = pin;
    saveWiz();
    await hydrateSession(pin);
    await downloadWizPdf();
    if (W.pinOut) W.pinOut.textContent = pin;
    if (W.genResult) W.genResult.hidden = false;
    if (W.next4) W.next4.disabled = false;
  }
  W.generate?.addEventListener('click', async () => {
    if (wstate.pin && !confirm(`Ja hi ha una partida (PIN ${wstate.pin}). Generar-ne una de nova? Els cartons que ja has imprès deixaran de servir.`)) return;
    try { await withBusy(W.generate, 'Generant…', doGenerate); }
    catch (e) { showToast(e.message, 'error'); }
  });
  W.model?.addEventListener('change', () => {
    if (W.punkFields) W.punkFields.hidden = W.model.value !== 'punk';
  });
  W.downloadPdf?.addEventListener('click', async () => {
    try { await withBusy(W.downloadPdf, 'Descarregant…', downloadWizPdf); }
    catch (e) { showToast(e.message, 'error'); }
  });
  W.next4?.addEventListener('click', () => {
    showStep(5);
    updateWizNow(state.currentSong, state.drawnSongs.length);
    if (window.updateWizQueue) window.updateWizQueue(state.nextSong);
    refreshNextInQueue();
    // Pre-connecta el reproductor (gest d'usuari) perquè el 1r sorteig ja soni.
    if (spotifyConnected()) ensureSpotifyPlayer().catch(() => {});
  });

  // Pas 5 — jugar
  W.drawNext?.addEventListener('click', () => els.drawNext?.click());
  W.togglePlay?.addEventListener('click', async () => {
    try { await spotifyTogglePlayback(); }
    catch (e) { showToast(e.message || 'No es pot canviar la reproducció', 'error'); }
  });
  if (W.snippet) {
    W.snippet.checked = snippetEnabled();
    W.snippet.addEventListener('change', () => {
      try { localStorage.setItem('qm_snippet', W.snippet.checked ? '1' : '0'); } catch {}
    });
  }
  W.openConsole?.addEventListener('click', () => { setMode(true); switchTab('locutor'); });
  // Second window for the projector: current song + counter only, never the next one.
  W.project?.addEventListener('click', () => {
    if (!wstate.pin) { showToast('Primer genera els cartons', 'error'); return; }
    window.open(`/projector.html?pin=${encodeURIComponent(wstate.pin)}`, 'quinapp-projector');
  });
  W.check?.addEventListener('click', async () => {
    try {
      // QR generat al servidor (no depèn de cap CDN, immune a adblockers).
      // secure=1 → URL HTTPS perquè la càmera del mòbil funcioni.
      const res = await fetch('/api/system/qr?path=/validate-batch&secure=1');
      const data = await res.json().catch(() => ({}));
      if (data.qrDataUrl) {
        const certNote = String(data.url || '').startsWith('https:')
          ? 'El mòbil avisarà que la connexió no és privada. És normal: el certificat el crea aquest ordinador. A l’iPhone toca «Mostrar detalls» → «visitar aquest lloc web»; a Android, «Configuració avançada» → «Continua».'
          : '';
        showQrModal('Escàner de validació de cartons', data.qrDataUrl, data.url, certNote);
        return;
      }
      window.open(data.url || `${location.origin}/validate-batch`, '_blank');
      showToast('Escàner obert en una pestanya nova', 'info');
    } catch {
      window.open(`${location.origin}/validate-batch`, '_blank');
      showToast('Escàner obert en una pestanya nova', 'info');
    }
  });
  W.restart?.addEventListener('click', () => {
    if (wstate.pin && !confirm('Tancar aquesta quina i començar-ne una de nova? Els cartons impresos deixaran de servir.')) return;
    wstate.songs = []; wstate.pin = null;
    lsDel(STATE_KEY);
    if (W.importStatus) W.importStatus.textContent = '';
    if (W.genResult) W.genResult.hidden = true;
    if (W.next2) W.next2.disabled = true;
    if (W.next4) W.next4.disabled = true;
    if (W.playlistUrl) W.playlistUrl.value = '';
    refreshSpotifyStep();
    showStep(1);
  });

  document.querySelectorAll('[data-wiz-back]').forEach((b) => {
    b.addEventListener('click', () => showStep(Number(b.dataset.wizBack)));
  });

  function renderWizHistory() {
    if (!W.history) return;
    const songs = state.drawnSongs || [];
    if (!songs.length) {
      W.history.innerHTML = '<li class="drawn-empty">Encara cap cançó.</li>';
      return;
    }
    W.history.innerHTML = '';
    songs.slice().reverse().forEach((s, idx) => {
      const li = document.createElement('li');
      const n = document.createElement('span'); n.className = 'd-num'; n.textContent = String(songs.length - idx);
      const a = document.createElement('span'); a.className = 'd-artist'; a.textContent = s.artist;
      const sep = document.createElement('span'); sep.className = 'd-sep'; sep.textContent = ' — ';
      const t = document.createElement('span'); t.className = 'd-title'; t.textContent = s.title;
      li.append(n, a, sep, t);
      W.history.appendChild(li);
    });
  }

  // Mirall del sorteig al pas 5 (cridat des d'applyDrawSong)
  window.updateWizNow = function (song, drawn) {
    if (!W.nowArtist) return;
    const total = els.totalSongs?.textContent || '—';
    if (!song) {
      W.nowArtist.textContent = '—';
      W.nowTitle.textContent = state.playlistDone ? 'Fi de la partida' : 'Prem «Següent cançó»';
    } else {
      W.nowArtist.textContent = song.artist;
      W.nowTitle.textContent = song.title;
    }
    if (W.counter) W.counter.textContent = `${drawn ?? 0} / ${total}`;
    if (W.drawNext) {
      W.drawNext.disabled = Boolean(state.playlistDone);
      if (state.playlistDone) W.drawNext.innerHTML = svgIcon('check') + ' Totes sonades';
    }
    if (W.spotifyHint) {
      const noLink = song && !getSpotifyTrackId(song);
      W.spotifyHint.textContent = noLink ? 'Aquesta cançó no té enllaç a Spotify (no es reprodueix sola).' : '';
    }
    renderWizHistory();
  };

  // Mirall de la cua (cridat des d'updateQueueUi)
  window.updateWizQueue = function (next) {
    if (W.nextSong) W.nextSong.textContent = next ? `${next.artist} — ${next.title}` : '—';
  };

  // Estat del reproductor Spotify al pas 5 (cridat des de setSpotifySdkStatus)
  window.updateWizSdk = function (text) {
    if (!W.spotifyHint) return;
    const t = String(text || '');
    if (/premium/i.test(t)) {
      W.spotifyHint.innerHTML = svgIcon('alert-triangle') + ' Reproducció dins l\'app: cal Spotify Premium. Sense Premium, usa «Obrir Spotify» a la consola.';
    } else if (/a punt|listo/i.test(t)) {
      W.spotifyHint.innerHTML = svgIcon('volume-2') + ' Reproductor Spotify a punt.';
    } else if (/error|no disponible|fallback/i.test(t)) {
      W.spotifyHint.textContent = `Reproductor: ${t}`;
    }
  };

  // Resume després del redirect PKCE de Spotify (cridat des de l'init async)
  window.__wizResume = function () {
    const r = lsGet(RESUME_KEY);
    if (r && spotifyConnected()) {
      lsDel(RESUME_KEY);
      setMode(false);
      refreshSpotifyStep();
      showStep(Number(r) || 2);
    }
  };

  // Restaura l'estat del wizard si l'usuari recarrega a mig flux.
  (function restoreWiz() {
    refreshSpotifyStep();
    let saved = null;
    try { saved = JSON.parse(lsGet(STATE_KEY) || 'null'); } catch {}
    if (saved && (saved.songs?.length || saved.pin)) {
      wstate.songs = Array.isArray(saved.songs) ? saved.songs : [];
      wstate.pin = saved.pin || null;
      if (wstate.songs.length) {
        renderSongs();
        if (W.importStatus) W.importStatus.textContent = `${wstate.songs.length} cançons.`;
        if (W.next2) W.next2.disabled = false;
      }
      if (wstate.pin) {
        if (W.pinOut) W.pinOut.textContent = wstate.pin;
        if (W.genResult) W.genResult.hidden = false;
        if (W.next4) W.next4.disabled = false;
        hydrateSession(wstate.pin).then(() => {
          updateWizNow(state.currentSong, state.drawnSongs.length);
          if (window.updateWizQueue) window.updateWizQueue(state.nextSong);
        }).catch(() => {});
      }
      showStep(Math.min(5, Math.max(1, Number(saved.step) || 1)));
    } else {
      showStep(1);
    }
  })();
  setInterval(refreshSpotifyStep, 2500);
})();
