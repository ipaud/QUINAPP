// Audience screen for a projector: /projector.html?pin=1234.
// Reads only public data (songs already drawn); it never asks for the next one.
const pin = new URLSearchParams(location.search).get('pin') || '';
const $ = (id) => document.getElementById(id);

const HISTORY_MAX = 12;
const LONG_TITLE = 22;

function show(title, artist) {
  $('projTitle').textContent = title;
  $('projTitle').classList.toggle('long', title.length > LONG_TITLE);
  $('projArtist').textContent = artist;
}

async function refresh() {
  try {
    const [drawnRes, sessionRes] = await Promise.all([
      fetch(`/api/sessions/${encodeURIComponent(pin)}/drawn`),
      fetch(`/api/sessions/${encodeURIComponent(pin)}`),
    ]);
    if (!drawnRes.ok || !sessionRes.ok) throw new Error('missing');
    const { drawn = [] } = await drawnRes.json();
    const session = await sessionRes.json();
    const last = drawn[drawn.length - 1];
    show(last ? last.title : 'Encara res', last ? last.artist : 'Orelles a punt!');
    $('projList').replaceChildren(...drawn.slice(0, -1).reverse().slice(0, HISTORY_MAX).map(({ title, artist }) => {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = title;
      li.append(strong, ` · ${artist}`);
      return li;
    }));
    $('projHistory').hidden = drawn.length < 2;
    $('projLabel').hidden = !last;
    $('projCounter').textContent = `${drawn.length} / ${session.songs ?? '—'}`;
  } catch {
    $('projLabel').hidden = true;
    show('No trobem la partida', 'Obre aquesta pantalla des del botó «Projectar» de l’assistent.');
  }
}

function connect() {
  const es = new EventSource(`/api/sessions/${encodeURIComponent(pin)}/events`);
  ['draw.next', 'draw.undo', 'session.snapshot', 'session.updated'].forEach((name) => es.addEventListener(name, refresh));
  // EventSource retries by itself; resync when the laptop wakes up.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}

document.body.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
});

refresh();
if (pin) connect();
