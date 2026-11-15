// Peces de la interfaz real de quinapp-web, redibuixades a escala de reel (1 px de la web ≈ 2,6 px aquí).
// Les dades són les de la partida de prova "Quina de Nadal" de les gravacions (PIN 489984, cartó C2H7XTLD #21 de la Laia).

var SESSION = 'QUINA DE NADAL', PIN = '489984';
var CARD21 = [
  ["Llença't", "Lax'n'Busto"], ['Last Christmas', 'Wham!'], ['La gent que estimo', 'Oques Grasses'],
  ['Club de fans de John Boy', 'Love of Lesbian'], ['Teresa Rampell', 'Manel'],
  ['Alegria', 'Antònia Font'], ['Fiebre', 'Bad Gyal'], ['Ell i jo', 'Mishima'],
  ["Rockin' Around the Christmas Tree", 'Brenda Lee'], ['Caminem lluny', 'Doctor Prats'],
  ['Som riu', 'Txarango'], ["L'Empordà", 'Sopa de Cabra'], ['Malamente', 'Rosalía'],
  ["It's Beginning to Look a Lot Like Christmas", 'Michael Bublé'], ['All I Want for Christmas Is You', 'Mariah Carey']
];
// Un altre ordre per als cartons de paper: cada cartó és únic.
function shuffled(seed) { var r = rng(seed), a = CARD21.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

// Botó o etiqueta de la web: text en majúscules, vora i ombra dura.
function btn(c, name, str, cx, cy, col, size, opts) { STEP = 'btn';
  return label(c, name, str.toUpperCase(), size || 40, cx, cy, col, C.ink, opts);
}
function hide(l, a, b) { STEP = 'hide';   // opacitat d'una capa (no d'un null) a [a, b)
  var o = tr(l, 'ADBE Opacity'), ts = [0], vs = [a > 0 ? 0 : 100];
  if (a > 0) { ts.push(a); vs.push(100); }
  if (b !== undefined) { ts.push(b); vs.push(0); }
  o.setValuesAtTimes(ts, vs); hold(o);
  return l;
}

// Casella del cartó (CardGrid): blanca amb vora, títol en negreta i artista a sota, alineats a l'esquerra.
// Si markAt és un número, en aquell instant es torna verda amb ✓ i l'artista passa a tinta (com a la web).
function cell(c, parent, song, x, y, w, h, ts, markAt) { STEP = 'cell';
  box(c, parent, x, y, w, h, C.white, { shadow: false, borderW: 6, name: 'Casella' });
  if (typeof markAt === 'number') {
    hide(box(c, parent, x, y, w, h, C.green, { shadow: false, borderW: 6, name: 'Marcada' }), markAt);
    hide(checkMark(c, parent, x + w / 2 - ts * 0.55, y - h / 2 + ts * 0.6, ts * 0.6), markAt);
  }
  var pad = Math.max(8, w * 0.07), inner = w - pad * 2 - (typeof markAt === 'number' ? ts * 0.5 : 0), ta = ts * 0.8;
  var tl = wrap(song[0], ts, inner), al = wrap(song[1], ta, inner);
  var big = 0; for (var i = 0; i < tl.length; i++) big = Math.max(big, lineW(tl[i], ts));
  if (big > inner) ts *= inner / big;   // paraula sola massa llarga: es redueix, no es talla
  var lt = ts * 1.12, la = ta * 1.15, bh = tl.length * lt + al.length * la, top = y - bh / 2, x0 = x - w / 2 + pad;
  text(c, parent, tl.join('\r'), ts, C.ink, x0, top + ts * 0.82, { just: LEFT, leading: lt });
  var ay = top + tl.length * lt + ta * 0.85;
  var a1 = text(c, parent, al.join('\r'), ta, C.muted, x0, ay, { just: LEFT, leading: la, font: FONT_M });
  if (typeof markAt === 'number') {
    hide(a1, 0, markAt);
    hide(text(c, parent, al.join('\r'), ta, C.ink, x0, ay, { just: LEFT, leading: la, font: FONT_M }), markAt);
  }
}
// Graella rows × cols centrada a (cx, cy). marks: { índex: instant }. Torna els centres de les caselles.
function grid(c, parent, songs, cx, cy, gw, gh, rows, cols, ts, marks) { STEP = 'grid';
  var gap = 10, w = (gw - gap * (cols - 1)) / cols, h = (gh - gap * (rows - 1)) / rows, out = [];
  for (var r = 0; r < rows; r++) for (var k = 0; k < cols; k++) {
    var i = r * cols + k, x = cx - gw / 2 + k * (w + gap) + w / 2, y = cy - gh / 2 + r * (h + gap) + h / 2;
    cell(c, parent, songs[i], x, y, w, h, ts, marks ? marks[i] : undefined);
    out.push([x, y]);
  }
  out.w = w; out.h = h;
  return out;
}

// Mòbil: carcassa negra arrodonida, pantalla amb el fons de la web i la barra groga "QUINAPP" de dalt.
function phone(c, name, cx, cy, w, h, bar) { STEP = 'phone';
  var g = el(c, name, cx, cy);
  box(c, g, cx, cy, w, h, C.ink, { name: 'Mòbil', round: w * 0.1, shadowCol: C.ink });
  var sc = shapeLayer(c, 'Pantalla'), sv = group(sc);
  rect(sv, [w - 44, h - 44], [cx, cy], w * 0.07); fill(sv, C.paper); attach(sc, g);
  g.top = cy - h / 2 + 22; g.sw = w - 44; g.sh = h - 44;
  if (bar !== false) {
    var bh = Math.max(70, w * 0.09), by = g.top + 34 + bh / 2;
    box(c, g, cx, by, g.sw, bh, C.yellow, { shadow: false, borderW: 0, name: 'Barra app' });
    var ln = shapeLayer(c, 'Vora barra'), lv = group(ln); rect(lv, [g.sw, 5], [cx, by + bh / 2]); fill(lv, C.ink); attach(ln, g);
    symbol(c, g, cx - g.sw / 2 + 30 + bh * 0.3, by, bh * 0.62, true);
    text(c, g, 'QUINAPP', bh * 0.36, C.ink, cx - g.sw / 2 + 52 + bh * 0.62, by + bh * 0.13, { just: LEFT });
    g.top = by + bh / 2;
  }
  return g;
}

// Pantalla /card/$code: capçalera vermella amb insígnies, graella que es marca tocant, botons i comptador.
// o: { marks: {índex: instant}, sonades: [instants], lineAt }. Torna les caselles i el botó de línia.
function digitalCard(c, g, cx, top, w, o) { STEP = 'digitalCard';
  o = o || {};
  var hh = w * 0.2, hy = top + 30 + hh / 2;
  box(c, g, cx, hy, w, hh, C.red, { name: 'Capçalera' });
  var tx = cx - w / 2 + 24;
  text(c, g, SESSION, w * 0.05, C.ink, tx, hy - hh * 0.08, { just: LEFT });
  text(c, g, 'Cartó C2H7XTLD · #21 · Laia', w * 0.03, C.ink, tx, hy + hh * 0.26, { just: LEFT, font: FONT_M });
  var bs = w * 0.026;
  label(c, 'En directe', 'EN DIRECTE', bs, cx + w * 0.15, hy - hh * 0.2, C.green, C.ink, { shadow: false, borderW: 4, pad: 10 }).parent = g;
  var sn = label(c, 'Sonades', '00 SONADES', bs, cx + w * 0.36, hy - hh * 0.2, C.yellow, C.ink, { shadow: false, borderW: 4, pad: 10 });
  var sons = o.sonades || [], snl = [];
  for (var s = 0; s <= sons.length; s++) snl.push((s + (o.sonadesFrom || 0)) + ' ' + ((s + (o.sonadesFrom || 0)) === 1 ? 'SONADA' : 'SONADES'));
  var stx = c.layer(1);   // l'última capa creada és el text de l'etiqueta
  sn.parent = g;
  steps(stx, sons, snl);
  var gy = hy + hh / 2 + 30, gh = w * 0.82;
  var cells = grid(c, g, CARD21, cx, gy + gh / 2, w, gh, 3, 5, w * 0.029, o.marks);
  var by = gy + gh + 60, bw = (w - 30) / 2;
  var bl = el(c, 'Cantar línia', cx - w / 4 - 7, by); bl.parent = g;
  box(c, bl, cx - w / 4 - 7, by, bw, w * 0.09, o.lineAt ? C.yellow : C.paper, { name: 'Botó línia', border: o.lineAt ? C.ink : C.muted, shadow: !!o.lineAt });
  text(c, bl, 'CANTAR LÍNIA', w * 0.034, o.lineAt ? C.ink : C.muted, cx - w / 4 - 7, by + w * 0.012);
  box(c, g, cx + w / 4 + 7, by, bw, w * 0.09, C.paper, { name: 'Botó quina', border: C.muted, shadow: false });
  text(c, g, 'CANTAR QUINA', w * 0.034, C.muted, cx + w / 4 + 7, by + w * 0.012);
  var keys = [], t2 = [];
  for (var k in (o.marks || {})) keys.push(o.marks[k]);
  keys.sort(function (a, b) { return a - b; });
  var cnt = text(c, g, ' ', w * 0.028, C.ink, cx - w / 2, by + w * 0.1, { just: LEFT });
  var strs = [];
  for (var m = 0; m <= keys.length; m++) strs.push(m + '/15 MARCADES · ' + (o.lineAt && m === keys.length ? '1 LÍNIA' : '0 LÍNIES'));
  steps(cnt, keys, strs);
  return { cells: cells, lineBtn: bl, bottom: by + w * 0.12 };
}

// Cartó de paper tal com surt al PDF (pdf.server.ts): apaïsat, banda vermella amb el símbol, graella amb el
// títol tallat amb "…", QR a baix a la dreta amb el codi i la frase del peu.
function paperCard(c, name, cx, cy, w, songs, num, code) { STEP = 'paperCard';
  var g = el(c, name, cx, cy), k = w / 539, h = 365 * k;
  box(c, g, cx, cy, w, h, C.white, { name: 'Full', borderW: Math.max(3, 2 * k) });
  var top = cy - h / 2, left = cx - w / 2, hb = 46 * k;
  box(c, g, cx, top + hb / 2, w, hb, C.red, { shadow: false, borderW: Math.max(3, 2 * k), name: 'Banda' });
  symbol(c, g, left + 8 * k + 18 * k, top + hb / 2, 36 * k, true);
  text(c, g, SESSION, 16 * k, C.ink, left + 54 * k, top + 21 * k, { just: LEFT });
  text(c, g, 'PIN ' + PIN + '  ·  CARTÓ #' + num, 9 * k, C.ink, left + 54 * k, top + 36 * k, { just: LEFT, font: FONT_M });
  var qs = 74 * k;
  qr(c, g, left + w - 12 * k - qs / 2, top + h - 12 * k - qs / 2, qs * 0.9);
  text(c, g, 'Codi ' + code, 8 * k, C.ink, left + w - 12 * k - qs, top + h - 2 * k, { just: LEFT });
  text(c, g, 'Escaneja el QR per jugar al mòbil o validar el cartó  ·  QUINAPP', 8 * k, C.ink, left + 12 * k, top + h - 14 * k, { just: LEFT, font: FONT_M });
  var gt = top + hb + 14 * k, gb = top + h - qs - 26 * k, gw = w - 24 * k, cwd = gw / 5, chh = (gb - gt) / 3, out = [];
  var ts = 11 * k, ta = 9.5 * k;   // 1,3× el cos del PDF perquè es llegeixi al mòbil
  for (var r = 0; r < 3; r++) for (var q = 0; q < 5; q++) {
    var x = left + 12 * k + q * cwd, y = gt + r * chh;
    var bl = shapeLayer(c, 'Casella paper'), bv = group(bl); rect(bv, [cwd, chh], [x + cwd / 2, y + chh / 2]); stroke(bv, C.ink, Math.max(2, 1.5 * k)); attach(bl, g);
    var sg = songs[r * 5 + q];
    text(c, g, clip(sg[0], ts, cwd - 10 * k), ts, C.ink, x + 5 * k, y + 15 * k, { just: LEFT });
    text(c, g, clip(sg[1], ta, cwd - 10 * k), ta, C.ink, x + 5 * k, y + 28 * k, { just: LEFT, font: FONT_M });
    out.push([x + cwd / 2, y + chh / 2]);
  }
  g.cells = out; g.cw = cwd; g.ch = chh; g.qr = [left + w - 12 * k - qs / 2, top + h - 12 * k - qs / 2, qs];
  return g;
}

// Toc del dit: anell groc que s'obre on es toca.
function ripple(c, x, y, t, s) { STEP = 'ripple';
  var rp = shapeLayer(c, 'Toc'), rv = group(rp);
  ellipse(rv, [s || 150, s || 150], [0, 0]); stroke(rv, C.ink, 8);
  var fv = group(rp); ellipse(fv, [(s || 150) * 0.4, (s || 150) * 0.4], [0, 0]); fill(fv, C.yellow); stroke(fv, C.ink, 5);
  tr(rp, 'ADBE Position').setValue([x, y]);
  tr(rp, 'ADBE Scale').setValuesAtTimes([t - 3 * F, t, t + 8 * F], [[60, 60], [40, 40], [130, 130]]);
  var o = tr(rp, 'ADBE Opacity'); o.setValuesAtTimes([0, t - 3 * F, t + 8 * F], [0, 100, 0]); hold(o);
  return rp;
}
