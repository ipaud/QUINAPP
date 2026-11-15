// Plans 01–06 del reel 01 (vegeu reel-01-storyboard.html). Temps en segons dins de cada pla.

// 01 · Ganxo: "Ha arribat per fi el que tothom demanava!"
function shot01(d) {
  var c = shot('01_GANXO', d, C.yellow, false);
  var logo = el(c, 'QUINAPP', W / 2, 860);
  text(c, logo, 'QUINAPP', 210, C.ink, W / 2, 935, { tracking: -20 });
  slam(logo, 0.15, 320); shake(c, 0.42, 26);
  var nou = label(c, 'NOU!', 'NOU!', 90, 790, 600, C.red, C.ink, { rot: 12 });
  pop(nou, 0.6); wobble(nou, 0.85, 8, 8);
  confetti(c, 0.35, 34, 11);
  caption(c, 'per fi!', 0.9);
  return c;
}

// 02 · Gir: "…Bé, en realitat no ho demanava ningú. Però mira, aquí la teniu."
function shot02(d) {
  var c = shot('02_NINGU', d);
  var q = label(c, 'QUI HO DEMANAVA', 'QUI HO DEMANAVA?', 64, W / 2, 560, C.white);
  pop(q, 0.2);
  var n = el(c, 'Comptador', W / 2, 900);
  var num = text(c, n, '1.000.000', 190, C.ink, W / 2, 970, { tracking: -30 });
  // De 1.000.000 a 0 frenant: valors precalculats, un per fotograma.
  var vals = [], steps = 26;
  for (var i = 0; i <= steps; i++) {
    var k = 1 - Math.pow(i / steps, 0.35), v = Math.round(1000000 * k);
    vals.push(String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  }
  vals[steps] = '0';
  var lit = '[' + vals.map(function (s) { return '"' + s + '"'; }).join(',') + ']';
  num.property('ADBE Text Properties').property('ADBE Text Document').expression =
    'var x = (time - 0.6) * 30; x = x < 0 ? 0 : x - x % 1; x = x > ' + steps + ' ? ' + steps + ' : x; ' + lit + '[x]';
  var p = label(c, 'PERSONES', 'PERSONES', 60, W / 2, 1140, C.yellow);
  pop(p, 0.5);
  shake(c, 0.6 + steps * F, 10);
  caption(c, 'no ho demanava ningú', 1.0);
  press(q, d - 1.2);
  return c;
}

// 03 · Marca: "QuinApp: la quina musical."
function shot03(d) {
  var c = shot('03_MARCA', d);
  var sym = el(c, 'Simbol', W / 2, 700);
  box(c, sym, W / 2, 700, 300, 260, C.yellow, { name: 'Bafarada' });
  var tail = shapeLayer(c, 'Cua');
  try {
    var v = group(tail), sh = new Shape();
    sh.vertices = [[W / 2 - 60, 826], [W / 2 + 10, 826], [W / 2 - 70, 900]];
    sh.closed = true;
    v.addProperty('ADBE Vector Shape - Group').property('ADBE Vector Shape').setValue(sh);
    stroke(v, C.ink, BORDER); fill(v, C.yellow);
  } catch (e) {}
  attach(tail, sym);
  var note = noteShape(c, sym, W / 2, 690, 170);
  slideIn(sym, 0.1, 0, -900, 9); slam(sym, 0.1, 100);
  var s = tr(sym, 'ADBE Scale');
  s.setValuesAtTimes([0.4, 0.45, 0.55, 0.62], [[100, 100], [112, 88], [94, 106], [100, 100]]);
  var nt = tr(note, 'ADBE Position'), nv = nt.value;   // posició relativa al pare
  nt.setValuesAtTimes([0.7, 0.8, 0.9], [nv, [nv[0], nv[1] - 40], nv]);
  var tag = label(c, 'QUINA MUSICAL', 'QUINA MUSICAL', 54, W / 2, 1010, C.red, C.ink, { rot: -3 });
  pop(tag, 0.75);
  var wm = el(c, 'Wordmark', W / 2, 1200);
  text(c, wm, 'QUINAPP', 170, C.ink, W / 2, 1260, { tracking: -20 });
  slam(wm, 0.95, 180);
  caption(c, 'la quina musical', 1.1);
  return c;
}

// 04 · La idea: un cartó de números que es torna de cançons, casella a casella.
var SONGS_CARD = ['LAST CHRISTMAS', 'TERESA RAMPELL', 'JENIFER', 'FIEBRE', 'ALEGRIA', 'SOM RIU', 'MALAMENTE',
  "L'EMPORDÀ", 'ELL I JO', 'LLENÇA\'T', 'CAMINEM LLUNY', 'BOIG PER TU', 'LA GENT QUE ESTIMO', 'CLUB DE FANS', 'ROCKIN\''];
function card(c, name, cx, cy, cw, ch, rows, cols, contents, opts) {
  opts = opts || {};
  var g = el(c, name, cx, cy), cells = [];
  box(c, g, cx, cy, cols * cw + 40, rows * ch + 40, opts.bg || C.white, { name: 'Cartó' });
  for (var r = 0; r < rows; r++) for (var k = 0; k < cols; k++) {
    var x = cx - (cols * cw) / 2 + (k + 0.5) * cw, y = cy - (rows * ch) / 2 + (r + 0.5) * ch;
    var cell = el(c, name + ' casella ' + (r * cols + k + 1), x, y);
    cell.parent = g;
    box(c, cell, x, y, cw - 10, ch - 10, opts.cell || C.white, { shadow: false, borderW: 5, name: 'Casella' });
    if (contents) text(c, cell, contents[r * cols + k], opts.size || 40, C.ink, x, y + (opts.size || 40) * 0.35, { leading: (opts.size || 40) * 1.05 });
    cells.push(cell); cell.r = r; cell.k = k; cell.x = x; cell.y = y;
  }
  g.cells = cells;
  return g;
}
function shot04(d) {
  var c = shot('04_IDEA', d);
  var nums = [7, 23, 41, 58, 66, 12, 30, 36, 64, 71, 3, 29, 47, 52, 75], NUMS = [];
  for (var i = 0; i < 15; i++) NUMS.push(String(nums[i]));
  var tit = label(c, 'CANÇONS', 'CANÇONS', 64, W / 2, 470, C.yellow, C.ink, { w: 420 });
  noteShape(c, tit, W / 2 - 160, 470, 60);
  var g = card(c, 'Cartó números', W / 2, 900, 196, 196, 3, 5, NUMS, { size: 84 });
  // Flip en Y (escala X 100→0) de cada casella i, a sota, la casella de cançó que s'obre (0→100). Cascada diagonal.
  var T = 1.6;
  for (var j = 0; j < g.cells.length; j++) {
    var cl = g.cells[j], t = T + (cl.r + cl.k) * 2 * F;
    tr(cl, 'ADBE Scale').setValuesAtTimes([t, t + 3 * F], [[100, 100], [0, 100]]);
    var sg = el(c, 'Cançó ' + (j + 1), cl.x, cl.y);
    sg.parent = g;
    box(c, sg, cl.x, cl.y, 186, 186, C.green, { shadow: false, borderW: 5, name: 'Casella cançó' });
    text(c, sg, SONGS_CARD[j].replace(' ', '\r'), 33, C.ink, cl.x, cl.y - 4, { leading: 36 });
    tr(sg, 'ADBE Scale').setValuesAtTimes([0, t + 3 * F, t + 6 * F], [[0, 100], [0, 100], [100, 100]]);
  }
  slam(g, 0.1, 150);   // després d'emparentar-hi les caselles de cançó
  pop(tit, T + 0.3);
  caption(c, 'en lloc de números, cançons', T + 0.2);
  return c;
}

// 05 · La música: Spotify, escriure-les, CSV/Excel.
function shot05(d) {
  var c = shot('05_MUSICA', d);
  var y0 = 560, gap = 300, w = 760, h = 200;
  var sp = el(c, 'Spotify', W / 2, y0);
  box(c, sp, W / 2, y0, w, h, C.white);
  var dot = shapeLayer(c, 'Punt verd'); var dv = group(dot); ellipse(dv, [70, 70], [W / 2 - 250, y0]); stroke(dv, C.ink, 6); fill(dv, C.green); attach(dot, sp);
  text(c, sp, 'SPOTIFY', 80, C.ink, W / 2 + 40, y0 + 28);
  slideIn(sp, 0.3, -1100, 0, 8);
  var wr = el(c, 'Escriu-les', W / 2, y0 + gap);
  box(c, wr, W / 2, y0 + gap, w, h, C.white);
  text(c, wr, 'ESCRIU-LES', 70, C.ink, W / 2, y0 + gap - 10);
  var ty = text(c, wr, ' ', 40, C.muted, W / 2, y0 + gap + 60, { font: FONT_M });
  typing(ty, 'Manel - Teresa Rampell', 2.3, 18, true);
  slideIn(wr, 2.0, 1100, 0, 8);
  var cs = el(c, 'CSV', W / 2, y0 + 2 * gap);
  box(c, cs, W / 2, y0 + 2 * gap, w, h, C.white);
  text(c, cs, 'CSV · EXCEL', 70, C.ink, W / 2 + 90, y0 + 2 * gap + 25);
  var gl = shapeLayer(c, 'Full de càlcul'); var gv = group(gl);
  for (var r = 0; r < 3; r++) for (var k = 0; k < 3; k++) rect(gv, [46, 34], [W / 2 - 290 + k * 50, y0 + 2 * gap - 40 + r * 40]);
  stroke(gv, C.ink, 4); fill(gv, C.green); attach(gl, cs);
  slideIn(cs, 3.8, -1100, 0, 8);
  var tE = d - 1.6;
  wobble(cs, tE, 4, 8);
  var seen = label(c, "T'HEM VIST", "T'HEM VIST", 66, 780, y0 + 2 * gap - 150, C.red, C.ink, { rot: -10 });
  pop(seen, tE + 0.25); shake(c, tE + 0.3, 12);
  caption(c, 'la música que vulguis', 0.5, tE - 0.5);
  caption(c, 'que ets de fer excels', tE);
  return c;
}

// 06 · El gir: "tu tries com jugar". Paper a l'esquerra, mòbil a la dreta, una O gegant.
function paperCard(c, name, cx, cy, s) {
  var g = el(c, name, cx, cy);
  box(c, g, cx, cy, 300 * s, 380 * s, C.white, { name: 'Cartó paper' });
  for (var i = 0; i < 3; i++) {
    var ln = shapeLayer(c, 'Línia'); var lv = group(ln);
    rect(lv, [200 * s, 18 * s], [cx, cy - 110 * s + i * 60 * s]); fill(lv, C.dot); attach(ln, g);
  }
  qr(c, g, cx, cy + 100 * s, 120 * s, 5);
  return g;
}
function phone(c, name, cx, cy, s) {
  var g = el(c, name, cx, cy);
  box(c, g, cx, cy, 300 * s, 540 * s, C.yellow, { name: 'Mòbil', round: 46 * s });
  var sc = shapeLayer(c, 'Pantalla'); var sv = group(sc);
  rect(sv, [250 * s, 440 * s], [cx, cy + 10 * s], 18 * s); stroke(sv, C.ink, 6); fill(sv, C.white); attach(sc, g);
  return g;
}
function shot06(d) {
  var c = shot('06_TRIES', d);
  var q = label(c, 'COM VOLS JUGAR', 'COM VOLS JUGAR?', 66, W / 2, 420, C.yellow);
  pop(q, 0.1);
  var pc = paperCard(c, 'PAPER', 290, 960, 1);
  var ph = phone(c, 'MÒBIL', 790, 960, 0.9);
  slideIn(pc, 0.3, -800, 0, 6); slideIn(ph, 0.3, 800, 0, 6); shake(c, 0.5, 16);
  var l1 = label(c, 'PAPER etiqueta', 'PAPER', 56, 290, 1250, C.white); pop(l1, 0.55);
  var l2 = label(c, 'MÒBIL etiqueta', 'MÒBIL', 56, 790, 1250, C.yellow); pop(l2, 0.6);
  var o = el(c, 'O', W / 2, 960);
  text(c, o, 'O', 260, C.red, W / 2, 1050);
  slam(o, 0.9, 400); shake(c, 1.15, 28);
  caption(c, 'tu tries com jugar', 0.8);
  return c;
}
