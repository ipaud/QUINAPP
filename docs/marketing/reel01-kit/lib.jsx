/*
 * Kit de motion del reel 01 de QuinApp per a EffectCraft (ExtendScript compatible amb AE).
 * Aquest fitxer és la llibreria; build.sh l'ajunta amb els plans en un sol script.
 *
 * Límits d'EffectCraft que condicionen el codi:
 * - Les expressions no admeten crides (Math.*, substr…): només aritmètica, ternaris i arrays.
 * - Les capes de forma neixen al centre de la comp: es porten a [0,0] i el contingut va en coordenades de comp.
 * - Una expressió en una capa emparentada dona coordenades del pare.
 */
var STEP = '';   // últim pas executat, per als missatges d'error
var W = 1080, H = 1920, FPS = 30, F = 1 / FPS;
function hex(h) { STEP = 'hex'; return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
// Marca QuinApp: groc = el que importa, vermell = adhesius i accions, verd = ha sonat / vàlid.
var C = {
  paper: hex('#faf9f6'), ink: hex('#0d0d0d'), yellow: hex('#ffe234'), red: hex('#ff4b4b'),
  green: hex('#2ec493'), white: hex('#ffffff'), dot: hex('#e4e1d8'), muted: hex('#767676'), spotify: hex('#3fc65a')
};   // verd = --live i verd Spotify = --spotify de styles.css
var FONT = 'SpaceGrotesk-Bold', FONT_M = 'SpaceGrotesk-Medium';
var BORDER = 8, SHADOW = 14;   // vora de 3 px i ombra de 5 px de la web, a escala 1080
var LEFT = ParagraphJustification.LEFT_JUSTIFY, CENTER = ParagraphJustification.CENTER_JUSTIFY;

function tr(l, p) { STEP = 'tr'; return l.property('ADBE Transform Group').property(p); }
function findItem(name) { STEP = 'findItem';
  for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name === name) return app.project.item(i);
  return null;
}
function rng(seed) { STEP = 'rng'; var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function hold(p) { STEP = 'hold'; for (var k = 1; k <= p.numKeys; k++) try { p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD); } catch (e) {} }
function easeAll(p) { STEP = 'easeAll';
  for (var k = 1; k <= p.numKeys; k++) {
    var n = p.value instanceof Array ? p.value.length : 1, a = [], b = [];
    for (var d = 0; d < n; d++) { a.push(new KeyframeEase(0, 60)); b.push(new KeyframeEase(0, 60)); }
    try { p.setTemporalEaseAtKey(k, a, b); } catch (e) {}
  }
}
// Valor de base d'una propietat. A EffectCraft valueAtTime no torna números: es fa servir el valor estàtic,
// i per això cada propietat només s'anima un cop (slideIn, press…) abans de tenir claus.
function now(p) { STEP = 'now'; return p.value; }
function add(a, b) { STEP = 'add'; var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] + (b[i] || 0)); return r; }   // la posició ve com [x, y, z]

// ── Construcció ──────────────────────────────────────────────────────────────
// Cada pla és una comp amb fons, trama de punts i un null "CAM" (sacsejades) del qual pengen els elements.
function shot(name, dur, bg, dots) { STEP = 'shot';
  var old = findItem(name);
  if (old) old.remove();
  var c = app.project.items.addComp(name, W, H, 1, dur, FPS);
  c.bgColor = bg || C.paper;
  c.layers.addSolid(bg || C.paper, 'Fons', W, H, 1);
  if (dots !== false) dotGrid(c);
  var cam = c.layers.addNull(dur);
  cam.name = 'CAM';
  tr(cam, 'ADBE Position').setValue([W / 2, H / 2]);
  c.cam = cam;
  return c;
}
function shapeLayer(c, name) { STEP = 'shapeLayer'; var l = c.layers.addShape(); l.name = name; tr(l, 'ADBE Position').setValue([0, 0]); return l; }
function group(l) { STEP = 'group'; return l.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group'); }
function rect(v, size, pos, round) { STEP = 'rect';
  var r = v.addProperty('ADBE Vector Shape - Rect');
  r.property('ADBE Vector Rect Size').setValue(size);
  r.property('ADBE Vector Rect Position').setValue(pos);
  if (round) try { r.property('ADBE Vector Rect Roundness').setValue(round); } catch (e) {}
  return r;
}
function ellipse(v, size, pos) { STEP = 'ellipse';
  var e = v.addProperty('ADBE Vector Shape - Ellipse');
  e.property('ADBE Vector Ellipse Size').setValue(size);
  e.property('ADBE Vector Ellipse Position').setValue(pos);
  return e;
}
function stroke(v, col, w) { STEP = 'stroke';
  var s = v.addProperty('ADBE Vector Graphic - Stroke');
  s.property('ADBE Vector Stroke Color').setValue(col);
  s.property('ADBE Vector Stroke Width').setValue(w);
  return s;
}
function fill(v, col) { STEP = 'fill'; var f = v.addProperty('ADBE Vector Graphic - Fill'); f.property('ADBE Vector Fill Color').setValue(col); return f; }

function dotGrid(c) { STEP = 'dotGrid';
  // El repetidor doble no es renderitza a EffectCraft: els punts es dibuixen un a un (18 × 32).
  var l = shapeLayer(c, 'Trama'), v = group(l);
  for (var y = 30; y < H; y += 60) for (var x = 30; x < W; x += 60) ellipse(v, [7, 7], [x, y]);
  fill(v, C.dot);
  return l;
}

// Regla: emparentar-ho tot abans d'animar. EffectCraft converteix la posició del fill amb el pare a t = 0,
// i si el pare ja té claus (escala 0, desplaçat…) el fill queda deformat o fora de lloc.
// Element = null pivot al centre (cx, cy), penjat de CAM; les capes de dins s'hi emparenten.
function el(c, name, cx, cy) { STEP = 'el';
  var n = c.layers.addNull(c.duration);
  n.name = name;
  tr(n, 'ADBE Position').setValue([cx, cy]);
  n.parent = c.cam;
  n.cx = cx; n.cy = cy;
  return n;
}
function attach(l, parent) { STEP = 'attach'; l.parent = parent; return l; }

// Caixa neobrutalista: ombra dura + farciment + vora.
function box(c, parent, cx, cy, w, h, col, opts) { STEP = 'box';
  opts = opts || {};
  var l = shapeLayer(c, opts.name || 'Caixa');
  var main = group(l);
  rect(main, [w, h], [cx, cy], opts.round || 0); stroke(main, opts.border || C.ink, opts.borderW === undefined ? BORDER : opts.borderW); fill(main, col);
  if (opts.shadow !== false) {
    var sh = group(l);
    rect(sh, [w, h], [cx + SHADOW, cy + SHADOW], opts.round || 0); fill(sh, opts.shadowCol || C.ink);
  }
  return attach(l, parent);
}
// Amplada estimada de Space Grotesk Bold (em per caràcter), amb un 6 % de marge. Serveix per ajustar
// la mida i partir línies: cap text no pot sortir de la seva caixa ni del quadre.
function cw(ch) {
  if (ch === ' ') return 0.27;
  if ("iljI.,:;'’!|·".indexOf(ch) >= 0) return 0.29;
  if ('MWmw'.indexOf(ch) >= 0) return 0.84;
  if ('frt-()'.indexOf(ch) >= 0) return 0.4;
  if ((ch >= 'A' && ch <= 'Z') || 'ÀÈÉÍÒÓÚÇ#?'.indexOf(ch) >= 0) return 0.67;
  if (ch >= '0' && ch <= '9') return 0.62;
  return 0.57;
}
function lineW(str, size) { var w = 0; for (var i = 0; i < str.length; i++) w += cw(str.charAt(i)); return w * size * 1.06; }
function textW(str, size) { STEP = 'textW'; var ls = str.split('\r'), m = 0; for (var i = 0; i < ls.length; i++) m = Math.max(m, lineW(ls[i], size)); return m; }
function fitSize(str, size, maxW) { var w = textW(str, size); return w > maxW ? size * maxW / w : size; }
// Parteix en línies que càpiguen a maxW (paraula a paraula). Torna l'array de línies.
function wrap(str, size, maxW) { STEP = 'wrap';
  var words = str.split(' '), lines = [], cur = '';
  for (var i = 0; i < words.length; i++) {
    var t = cur ? cur + ' ' + words[i] : words[i];
    if (cur && lineW(t, size) > maxW) { lines.push(cur); cur = words[i]; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
// Com el fit() del PDF real: talla amb "…" si no hi cap.
function clip(str, size, maxW) { if (lineW(str, size) <= maxW) return str; while (str.length > 1 && lineW(str + '…', size) > maxW) str = str.substr(0, str.length - 1); return str + '…'; }
function text(c, parent, str, size, col, x, y, opts) { STEP = 'text';
  opts = opts || {};
  if (opts.maxW) size = fitSize(str, size, opts.maxW);
  var l = c.layers.addText(str);
  var p = l.property('ADBE Text Properties').property('ADBE Text Document'), d = p.value;
  d.resetCharStyle();
  d.font = opts.font || FONT; d.fontSize = size; d.fillColor = col; d.applyFill = true; d.applyStroke = false;
  d.justification = opts.just || CENTER;
  if (opts.tracking) d.tracking = opts.tracking;
  if (opts.leading) try { d.leading = opts.leading; } catch (e) {}
  p.setValue(d);
  tr(l, 'ADBE Position').setValue([x, y]);
  if (parent) attach(l, parent);
  return l;
}
// Caixa amb text centrat: el bloc bàsic d'adhesius, botons i títols. Mai més ampla que maxW (per defecte, el quadre amb marge).
function label(c, name, str, size, cx, cy, col, txtCol, opts) { STEP = 'label';
  opts = opts || {};
  var g = el(c, name, cx, cy);
  var pad = opts.pad || size * 0.55, maxW = opts.maxW || W - 160;
  if (opts.w) maxW = Math.min(maxW, opts.w);
  size = fitSize(str, size, maxW - pad * 2);
  var w = opts.w || textW(str, size) + pad * 2, h = opts.h || size * 1.55;
  box(c, g, cx, cy, w, h, col, opts);
  text(c, g, str, size, txtCol || C.ink, cx, cy + size * 0.36, { font: opts.font, tracking: opts.tracking });
  if (opts.rot) tr(g, 'ADBE Rotate Z').setValue(opts.rot);
  g.w = w; g.h = h;
  return g;
}
// Subtítol de 1–3 paraules: caixa negra amb ombra groga, a baix.
function caption(c, str, t, dur) { STEP = 'caption';
  var g = label(c, 'Subtitol', str.toUpperCase(), 54, W / 2, 1650, C.ink, C.white, { shadowCol: C.yellow, border: C.ink, maxW: 960 });
  g.parent = null;   // fora de CAM: ni les sacsejades ni els zooms no el mouen
  visible(g, t, dur === undefined ? undefined : t + dur);
  pop(g, t, 100);
  return g;
}

// ── Moviment ─────────────────────────────────────────────────────────────────
// Visible només a [a, b): tall sec. Fa servir l'opacitat del null? No: els nulls no amaguen fills.
// Per això s'aplica a cada capa filla amb el mateix pare.
function visible(g, a, b) { STEP = 'visible';
  var c = g.containingComp;
  for (var i = 1; i <= c.numLayers; i++) {
    var l = c.layer(i);
    if (l.parent !== g) continue;
    var o = tr(l, 'ADBE Opacity'), times = [0, a], vals = [0, 100];
    if (b !== undefined) { times.push(b); vals.push(0); }
    if (a <= 0) { times = [0]; vals = [100]; if (b !== undefined) { times.push(b); vals.push(0); } }
    o.setValuesAtTimes(times, vals); hold(o);
  }
}
// Slam: entra gran i xoca a 100 % amb rebot.
function slam(g, t, from) { STEP = 'slam';
  var s = tr(g, 'ADBE Scale'), f = from || 300;
  s.setValuesAtTimes([t, t + 4 * F, t + 6 * F, t + 8 * F], [[f, f], [92, 92], [104, 104], [100, 100]]);
}
// Pop: neix de 0 amb un petit rebot.
function pop(g, t, to) { STEP = 'pop';
  var s = tr(g, 'ADBE Scale'), k = to || 100;
  s.setValuesAtTimes([t, t + 4 * F, t + 7 * F], [[0, 0], [k * 1.12, k * 1.12], [k, k]]);
}
// Press: el botó baixa cap a la seva ombra i torna.
function press(g, t) { STEP = 'press';
  var p = tr(g, 'ADBE Position'), v = now(p, t);
  p.setValuesAtTimes([t, t + 3 * F, t + 7 * F], [v, add(v, [SHADOW * 0.8, SHADOW * 0.8]), v]);
}
// Entra des d'un desplaçament (dx, dy) i frena.
function slideIn(g, t, dx, dy, frames) { STEP = 'slideIn';
  var p = tr(g, 'ADBE Position'), v = now(p, t), n = frames || 8;
  p.setValuesAtTimes([t, t + n * F], [add(v, [dx, dy]), v]); easeAll(p);
}
function flyOut(g, t, dx, dy, frames) { STEP = 'flyOut';
  var p = tr(g, 'ADBE Position'), v = now(p, t), n = frames || 7;
  p.setValuesAtTimes([t, t + n * F], [v, add(v, [dx, dy])]); easeAll(p);
}
function wobble(g, t, deg, times) { STEP = 'wobble';
  var r = tr(g, 'ADBE Rotate Z'), base = r.value, ts = [], vs = [];
  for (var i = 0; i <= (times || 6); i++) { ts.push(t + i * 2 * F); vs.push(base + (i === (times || 6) ? 0 : (i % 2 ? -deg : deg))); }
  r.setValuesAtTimes(ts, vs);
}
// Sacsejada de càmera (el null CAM del pla).
function shake(c, t, amp) { STEP = 'shake';
  var p = tr(c.cam, 'ADBE Position'), a = amp || 18, o = [W / 2, H / 2];
  p.setValuesAtTimes([t, t + 2 * F, t + 4 * F, t + 6 * F, t + 8 * F],
    [o, [o[0] - a, o[1] + a * 0.6], [o[0] + a * 0.8, o[1] - a * 0.5], [o[0] - a * 0.4, o[1] + a * 0.2], o]);
}
// Text que s'escriu: els fotogrames es calculen aquí i l'expressió només en tria un.
function typing(l, str, t, cps, cursor) { STEP = 'typing';
  var frames = [];
  for (var i = 0; i <= str.length; i++) frames.push(str.substr(0, i) + (cursor ? '|' : ''));
  var lit = '[' + frames.map(function (s) { return '"' + s.replace(/"/g, '\\"').replace(/\r/g, '\\r') + '"'; }).join(',') + ']';
  l.property('ADBE Text Properties').property('ADBE Text Document').expression =
    'var x = (time - ' + t.toFixed(3) + ') * ' + cps.toFixed(3) + '; x = x < 0 ? 0 : x - x % 1; x = x > ' + str.length + ' ? ' + str.length + ' : x; ' + lit + '[x]';
}
// Confeti: rectangles amb vora que cauen amb gir. Determinista (llavor).
function confetti(c, t, n, seed) { STEP = 'confetti';
  var r = rng(seed || 7), cols = [C.red, C.white, C.ink, C.yellow, C.green];
  for (var i = 0; i < n; i++) {
    var l = shapeLayer(c, 'Confeti ' + (i + 1));
    var v = group(l), w = 22 + r() * 22, h = 12 + r() * 14;
    rect(v, [w, h], [0, 0]); stroke(v, C.ink, 4); fill(v, cols[i % cols.length]);
    var x = r() * W, d = 1.2 + r() * 1.3, t0 = t + r() * 0.35;
    var p = tr(l, 'ADBE Position');
    p.setValuesAtTimes([t0, t0 + d], [[x, -60 - r() * 300], [x + (r() - 0.5) * 300, H + 80]]);
    tr(l, 'ADBE Rotate Z').setValuesAtTimes([t0, t0 + d], [r() * 180, r() * 180 + 540 * (r() > 0.5 ? 1 : -1)]);
    var o = tr(l, 'ADBE Opacity'); o.setValuesAtTimes([0, t0], [0, 100]); hold(o);
  }
}
// Space Grotesk no té ♪ ni ✓: es dibuixen com a formes.
function path(v, pts, closed) { STEP = 'path';
  var sh = new Shape(); sh.vertices = pts; sh.closed = !!closed;
  v.addProperty('ADBE Vector Shape - Group').property('ADBE Vector Shape').setValue(sh);
}
function checkMark(c, parent, cx, cy, s, col) { STEP = 'checkMark';
  var l = shapeLayer(c, 'Check'), v = group(l);
  try { path(v, [[cx - 0.5 * s, cy], [cx - 0.15 * s, cy + 0.35 * s], [cx + 0.5 * s, cy - 0.4 * s]], false); } catch (e) {}
  var st = stroke(v, col || C.ink, s * 0.2);
  try { st.property('ADBE Vector Stroke Line Cap').setValue(2); st.property('ADBE Vector Stroke Line Join').setValue(2); } catch (e) {}
  return parent ? attach(l, parent) : l;
}
function noteShape(c, parent, cx, cy, s, col) { STEP = 'noteShape';
  var l = shapeLayer(c, 'Nota'), v = group(l), k = col || C.ink;
  ellipse(v, [0.62 * s, 0.46 * s], [cx - 0.22 * s, cy + 0.32 * s]);
  rect(v, [0.13 * s, 0.9 * s], [cx + 0.03 * s, cy - 0.1 * s]);
  try { path(v, [[cx - 0.03 * s, cy - 0.55 * s], [cx + 0.4 * s, cy - 0.35 * s], [cx + 0.4 * s, cy - 0.15 * s], [cx - 0.03 * s, cy - 0.33 * s]], true); } catch (e) {}
  fill(v, k);
  return parent ? attach(l, parent) : l;
}

// QR real (QR_HOME, de qr-data.jsx) dins d'un quadrat de costat s. Els mòduls seguits d'una fila van en un sol rectangle.
function qr(c, parent, cx, cy, s) { STEP = 'qr';
  var l = shapeLayer(c, 'QR'), n = QR_HOME.length, cell = s / n;
  var v = group(l);   // els mòduls primer: el primer grup es pinta a sobre
  for (var i = 0; i < n; i++) {
    var row = QR_HOME[i], j = 0;
    while (j < n) {
      if (row.charAt(j) !== '1') { j++; continue; }
      var k = j; while (k < n && row.charAt(k) === '1') k++;
      rect(v, [(k - j) * cell + 0.6, cell + 0.6], [cx - s / 2 + (j + k) / 2 * cell, cy - s / 2 + (i + 0.5) * cell]);
      j = k;
    }
  }
  fill(v, C.ink);
  var bg = group(l); rect(bg, [s + cell * 4, s + cell * 4], [cx, cy]); fill(bg, C.white);
  return attach(l, parent);
}

// Símbol Q-nota de la marca (geometria de src/lib/brand.ts, graella 64×64), centrat a (cx, cy) amb costat s.
function symbol(c, parent, cx, cy, s, noShadow) { STEP = 'symbol';
  var k = s / 64, x0 = cx - s / 2, y0 = cy - s / 2;
  function P(pts) { var o = []; for (var i = 0; i < pts.length; i += 2) o.push([x0 + pts[i] * k, y0 + pts[i + 1] * k]); return o; }
  function oval(ex, ey) {   // corxera: el·lipse 4.9 × 3.6 girada −20°
    var o = [], a = -20 * Math.PI / 180;
    for (var i = 0; i < 20; i++) { var t = i / 20 * Math.PI * 2, px = 4.9 * Math.cos(t), py = 3.6 * Math.sin(t);
      o.push([x0 + (ex + px * Math.cos(a) - py * Math.sin(a)) * k, y0 + (ey + px * Math.sin(a) + py * Math.cos(a)) * k]); }
    return o;
  }
  var l = shapeLayer(c, 'Simbol QuinApp');
  var note = group(l);   // de dalt a baix: nota, cara, contorn, ombra
  path(note, P([21.07, 15.6, 39.67, 12.9, 39.67, 30.1, 36.47, 30.1, 36.47, 16.97, 24.28, 18.74, 24.28, 32.3, 21.07, 32.3]), true);
  fill(note, C.ink);
  var o1 = group(l); path(o1, oval(18.875, 33.6), true); fill(o1, C.ink);
  var o2 = group(l); path(o2, oval(33.375, 31.0), true); fill(o2, C.ink);
  var face = group(l); path(face, P([9.68, 7.7, 45.67, 7.7, 45.67, 44.06, 48.67, 47.05, 45.08, 50.64, 38.13, 43.7, 9.68, 43.7]), true); fill(face, C.yellow);
  var out = group(l); path(out, P([5.68, 3.7, 49.67, 3.7, 49.67, 42.4, 54.33, 47.05, 45.08, 56.3, 36.47, 47.7, 5.68, 47.7]), true); fill(out, C.ink);
  if (!noShadow) { var sh = group(l); path(sh, P([9.68, 7.7, 53.67, 7.7, 53.67, 46.4, 58.33, 51.05, 49.08, 60.3, 40.47, 51.7, 9.68, 51.7]), true); fill(sh, C.ink); }
  return parent ? attach(l, parent) : l;
}

// Text que canvia en instants donats (comptadors de la UI): ternaris, sense crides.
function steps(l, times, strs) { STEP = 'steps';
  var e = '"' + strs[strs.length - 1].replace(/"/g, '\\"') + '"';
  for (var i = times.length - 1; i >= 0; i--) e = 'time < ' + times[i].toFixed(3) + ' ? "' + strs[i].replace(/"/g, '\\"') + '" : ' + e;
  l.property('ADBE Text Properties').property('ADBE Text Document').expression = e;
}
// Mostra un grup (null) només a [a, b) movent-lo fora de quadre: amaga també els nulls fills, cosa que l'opacitat no fa.
function win(g, a, b) { STEP = 'win';
  var p = tr(g, 'ADBE Position'), v = p.value, off = add(v, [6000, 0]), ts = [], vs = [];
  if (a > 0) { ts.push(0); vs.push(off); }
  ts.push(a); vs.push(v);
  if (b !== undefined) { ts.push(b); vs.push(off); }
  if (ts.length > 1) { p.setValuesAtTimes(ts, vs); hold(p); }
}
