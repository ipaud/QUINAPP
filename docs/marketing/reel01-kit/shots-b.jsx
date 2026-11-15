// Plans 07–12 del reel 01.

// Cercle de retolador vermell que es dibuixa (trim path), tremolós com fet a mà.
function penCircle(c, parent, cx, cy, w, h, t, dur) {
  var l = shapeLayer(c, 'Retolador');
  var v = group(l), sh = new Shape(), pts = [], n = 14, r = rng(9);
  for (var i = 0; i <= n; i++) {
    var a = -Math.PI / 2 + (i / n) * Math.PI * 2.15, j = 1 + (r() - 0.5) * 0.08;
    pts.push([cx + Math.cos(a) * w / 2 * j, cy + Math.sin(a) * h / 2 * j]);
  }
  sh.vertices = pts; sh.closed = false;
  try { v.addProperty('ADBE Vector Shape - Group').property('ADBE Vector Shape').setValue(sh); } catch (e) {}
  stroke(v, C.red, 12);
  try {
    var trim = l.property('ADBE Root Vectors Group').addProperty('ADBE Vector Filter - Trim');
    trim.property('ADBE Vector Trim End').setValuesAtTimes([t, t + (dur || 0.5)], [0, 100]);
  } catch (e) { tr(l, 'ADBE Opacity').setValuesAtTimes([0, t], [0, 100]); hold(tr(l, 'ADBE Opacity')); }
  return parent ? attach(l, parent) : l;
}

// 07 · Paper: imprimir, cartons amb QR, marcar amb boli.
function shot07(d) {
  var c = shot('07_PAPER', d);
  var tag = label(c, 'COM SEMPRE', 'COM SEMPRE', 60, 760, 330, C.red, C.ink, { rot: 6 });
  pop(tag, 0.2);
  var btn = label(c, 'IMPRIMIR', 'IMPRIMIR', 66, W / 2, 520, C.yellow);
  pop(btn, 0.3); press(btn, 0.8);
  var rots = [-9, 0, 9], xs = [300, W / 2, 780], cards = [];
  for (var i = 0; i < 3; i++) {
    var g = el(c, 'Cartó ' + (i + 1), xs[i], 1020);
    box(c, g, xs[i], 1020, 330, 440, C.white);
    var songs = [['FIEBRE', 'JENIFER', 'ALEGRIA'], ['SOM RIU', "L'EMPORDÀ", 'MALAMENTE'], ['ELL I JO', 'TERESA R.', 'BOIG PER TU']][i];
    for (var s = 0; s < 3; s++) text(c, g, songs[s], 38, C.ink, xs[i], 880 + s * 62);
    qr(c, g, xs[i], 1140, 130, 20 + i);
    tr(g, 'ADBE Rotate Z').setValue(rots[i]);
    // "i a marcar amb boli": cercle vermell sobre una cançó del cartó central (abans d'animar el cartó).
    if (i === 1) penCircle(c, g, W / 2, 942, 290, 90, d - 2.2, 0.55);
    slideIn(g, 1.0 + i * 0.12, 0, 900, 8);
    cards.push(g);
  }
  // Zoom al QR del cartó central ("cadascun amb el seu QR").
  var s = tr(c.cam, 'ADBE Scale'), p = tr(c.cam, 'ADBE Position');
  s.setValuesAtTimes([2.4, 2.8, 3.8, 4.2], [[100, 100], [210, 210], [210, 210], [100, 100]]);
  p.setValuesAtTimes([2.4, 2.8, 3.8, 4.2], [[W / 2, H / 2], [W / 2, H / 2 - 380], [W / 2, H / 2 - 380], [W / 2, H / 2]]);
  easeAll(s); easeAll(p);
  caption(c, 'en paper, com sempre', 0.4, d - 2.6);
  caption(c, 'amb boli', d - 2.2);
  return c;
}

// 08 · Digital: PIN sense compte, el cartó al mòbil i el jugador el marca amb el dit.
function shot08(d) {
  var c = shot('08_DIGITAL', d);
  var tag = label(c, 'SENSE IMPRIMIR', 'SENSE IMPRIMIR', 56, W / 2, 250, C.red, C.ink, { rot: -4 });
  pop(tag, 0.15);
  var ph = phone(c, 'Mòbil', W / 2, 1000, 2.2);
  // PIN: els dígits cauen un per un.
  var pin = '489984';
  for (var i = 0; i < pin.length; i++) {
    var dg = el(c, 'PIN ' + (i + 1), W / 2 - 250 + i * 100, 640);
    dg.parent = ph;
    box(c, dg, W / 2 - 250 + i * 100, 640, 84, 110, C.white, { shadow: false, borderW: 6 });
    text(c, dg, pin.charAt(i), 76, C.ink, W / 2 - 250 + i * 100, 667);
    slideIn(dg, 0.6 + i * 0.14, 0, -500, 6);
    visible(dg, 0.6 + i * 0.14, 3.0);
  }
  var nc = label(c, 'SENSE COMPTE', 'SENSE COMPTE', 48, 760, 800, C.yellow, C.ink, { rot: 5 });
  pop(nc, 1.6); visible(nc, 1.6, 3.0);
  // Cartó 3×5 dins del mòbil.
  var T = 3.0, g = card(c, 'Cartó mòbil', W / 2, 1060, 106, 120, 3, 5, null, { size: 20 });
  g.parent = ph;
  var sona = label(c, 'SONA ARA', "SONA ARA · L'EMPORDÀ", 34, W / 2, 790, C.yellow, C.ink, { w: 560 });
  noteShape(c, sona, W / 2 - 245, 790, 40);
  visible(sona, T + 0.3); pop(sona, T + 0.3); wobble(sona, T + 0.6, 3, 10);
  // Tocs del dit: la casella es torna verda amb ✓ i un ripple groc.
  var taps = [6, 2, 12], tt = [T + 1.0, T + 1.8, T + 2.6];
  for (var k = 0; k < taps.length; k++) tapCell(c, g.cells[taps[k]], tt[k], C.green);
  var toc = label(c, 'TOC!', 'TOC!', 80, 830, 1400, C.red, C.ink, { rot: 10 });
  visible(toc, tt[0] + 0.1); pop(toc, tt[0] + 0.1);
  // "Si t'equivoques… t'has equivocat": toca una que no ha sonat.
  var tw = T + 4.0;
  tapCell(c, g.cells[9], tw, C.green);
  var ups = label(c, 'UPS', 'UPS!', 70, 280, 1420, C.yellow, C.ink, { rot: -8 });
  visible(ups, tw + 0.4); pop(ups, tw + 0.4); wobble(ups, tw + 0.7, 6, 8);
  // El cartó i el mòbil s'animen al final, quan ja hi penja tot.
  visible(g, T); pop(g, T);
  slideIn(ph, 0.1, 1100, 0, 8);
  caption(c, 'sense compte', 0.6, T - 0.6);
  caption(c, 'marca amb el dit', T + 0.9, tw - T - 0.9);
  caption(c, 'com en paper', tw + 0.4);
  return c;
}
function tapCell(c, cell, t, col) {
  var g = el(c, 'Toc ' + cell.name, cell.x, cell.y);
  g.parent = cell;
  box(c, g, cell.x, cell.y, 96, 110, col, { shadow: false, borderW: 5, name: 'Marcada' });
  checkMark(c, g, cell.x, cell.y, 54);
  visible(g, t); pop(g, t);
  var rp = shapeLayer(c, 'Ripple'); var rv = group(rp);
  ellipse(rv, [160, 160], [0, 0]); stroke(rv, C.yellow, 10);
  tr(rp, 'ADBE Position').setValue([cell.x, cell.y]);
  tr(rp, 'ADBE Scale').setValuesAtTimes([t, t + 8 * F], [[20, 20], [130, 130]]);
  tr(rp, 'ADBE Opacity').setValuesAtTimes([0, t, t + 8 * F], [0, 100, 0]);
  hold(tr(rp, 'ADBE Opacity'));
  try { tr(rp, 'ADBE Opacity').setInterpolationTypeAtKey(2, KeyframeInterpolationType.LINEAR); } catch (e) {}
}

// 09 · Clímax: LÍNIA! als dos costats, després QUINA! en vermell.
function shot09(d) {
  var c = shot('09_QUINA', d);
  var pc = paperCard(c, 'Paper', 290, 960, 1);
  penCircle(c, pc, 290, 850, 260, 70, 0.0, 0.01);
  var ph = phone(c, 'Mòbil', 790, 960, 0.9);
  var row = shapeLayer(c, 'Fila verda'); var rv = group(row);
  rect(rv, [210, 60], [790, 900]); stroke(rv, C.ink, 5); fill(rv, C.green); attach(row, ph);
  var l1 = label(c, 'LÍNIA paper', 'LÍNIA!', 70, 290, 620, C.yellow, C.ink, { rot: -6 }); pop(l1, 0.2);
  var l2 = label(c, 'LÍNIA mòbil', 'LÍNIA!', 70, 790, 620, C.yellow, C.ink, { rot: 6 }); pop(l2, 0.25);
  shake(c, 0.3, 14);
  var tq = d - 1.5;
  var red = c.layers.addSolid(C.red, 'Fons QUINA', W, H, 1);
  tr(red, 'ADBE Position').setValuesAtTimes([tq, tq + 5 * F], [[W / 2, H * 1.5], [W / 2, H / 2]]);
  var q = el(c, 'QUINA', W / 2, 900);
  text(c, q, 'QUINA!', 230, C.ink, W / 2, 980, { tracking: -20 });
  visible(q, tq + 3 * F); slam(q, tq + 3 * F, 380); shake(c, tq + 0.3, 36);
  confetti(c, tq + 0.2, 40, 21);
  return c;
}

// 10 · Validar: "EL LLEST?", escaneig del QR i ✓ VÀLID.
function shot10(d) {
  var c = shot('10_VALIDAR', d);
  var tag = label(c, 'EL LLEST', 'EL LLEST?', 70, 760, 380, C.red, C.ink, { rot: 8 });
  pop(tag, 0.3); wobble(tag, 0.6, 5, 6);
  var g = el(c, 'QR gran', W / 2, 920);
  box(c, g, W / 2, 920, 620, 620, C.white);
  qr(c, g, W / 2, 920, 480, 42);
  pop(g, 0.1);
  var scan = shapeLayer(c, 'Escaneig'); var sv = group(scan);
  rect(sv, [600, 10], [W / 2, 0]); fill(sv, C.red);
  var tS = 1.0, tE = d - 2.0;
  tr(scan, 'ADBE Position').setValuesAtTimes([tS, (tS + tE) / 2, tE], [[0, 640], [0, 1200], [0, 640]]);
  tr(scan, 'ADBE Opacity').setValuesAtTimes([0, tS, tE], [0, 100, 0]); hold(tr(scan, 'ADBE Opacity'));
  var ok = label(c, 'VÀLID', 'VÀLID', 96, W / 2, 1360, C.green, C.ink, { w: 560 });
  checkMark(c, ok, W / 2 - 190, 1350, 80);
  visible(ok, tE); slam(ok, tE, 220); shake(c, tE + 0.25, 16);
  caption(c, 'escaneges el qr', tS, tE - tS);
  caption(c, 'a l\'instant', tE);
  return c;
}

// 11 · On sigui: quatre adhesius que s'amunteguen i surten volant.
function shot11(d) {
  var c = shot('11_ON', d);
  var words = ['DINAR DE NADAL', 'CASAL', 'FEINA', 'BAR'], cols = [C.yellow, C.red, C.white, C.green];
  var rots = [-7, 5, -3, 9], ys = [640, 820, 1000, 1180], tags = [];
  for (var i = 0; i < 4; i++) {
    var t = 0.2 + i * 0.6, g = label(c, words[i], words[i], 74, W / 2 + (i % 2 ? 60 : -60), ys[i], cols[i], C.ink, { rot: rots[i] });
    slideIn(g, t, 0, -1300, 7); shake(c, t + 7 * F, 10);
    tags.push(g);
  }
  var tOut = d - 1.4;
  for (var k = 0; k < 4; k++) flyOut(tags[k], tOut + k * 2 * F, (k % 2 ? 1 : -1) * 1300, -400, 8);
  var on = label(c, 'ON VULGUIS', 'ON VULGUIS', 104, W / 2, 900, C.yellow);
  visible(on, tOut + 0.25); slam(on, tOut + 0.25, 260); shake(c, tOut + 0.5, 22);
  return c;
}

// 12 · CTA: la URL s'escriu, el botó de la web fa press, logo i lema.
function shot12(d) {
  var c = shot('12_CTA', d);
  var nav = el(c, 'Navegador', W / 2, 560);
  box(c, nav, W / 2, 560, 900, 150, C.white, { round: 20 });
  var url = text(c, nav, ' ', 60, C.ink, W / 2 - 380, 582, { just: LEFT, font: FONT_M });
  typing(url, 'quinapp.ipaud.dev', 0.4, 16, true);
  slideIn(nav, 0.0, 0, -600, 7);
  var btn = label(c, 'ORGANITZA', 'ORGANITZA UNA PARTIDA', 56, W / 2, 820, C.red);
  pop(btn, 1.7); press(btn, 2.2);
  var logo = el(c, 'Logo final', W / 2, 1120);
  text(c, logo, 'QUINAPP', 180, C.ink, W / 2, 1180, { tracking: -20 });
  slam(logo, 2.7, 220); shake(c, 2.95, 18);
  var motto = label(c, 'Lema', 'JUGA · CANTA · VALIDA', 50, W / 2, 1330, C.yellow);
  pop(motto, 3.1);
  confetti(c, 3.0, 30, 33);
  caption(c, 'que soni la quina!', 3.0);
  return c;
}
