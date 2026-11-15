// Plans 07–12 del reel 01.

// Traç de retolador vermell que es dibuixa (trim path), tremolós com fet a mà: cercle o ratlla.
function penStroke(c, parent, pts, t, dur) {
  var l = shapeLayer(c, 'Retolador'), v = group(l);
  path(v, pts, false);
  var st = stroke(v, C.red, 12);
  try { st.property('ADBE Vector Stroke Line Cap').setValue(2); } catch (e) {}
  try {
    var trim = l.property('ADBE Root Vectors Group').addProperty('ADBE Vector Filter - Trim');
    trim.property('ADBE Vector Trim End').setValuesAtTimes([t, t + (dur || 0.5)], [0, 100]);
  } catch (e) { hide(l, t); }
  return parent ? attach(l, parent) : l;
}
function penCircle(c, parent, cx, cy, w, h, t, dur) {
  var pts = [], n = 14, r = rng(9);
  for (var i = 0; i <= n; i++) {
    var a = -Math.PI / 2 + (i / n) * Math.PI * 2.15, j = 1 + (r() - 0.5) * 0.08;
    pts.push([cx + Math.cos(a) * w / 2 * j, cy + Math.sin(a) * h / 2 * j]);
  }
  return penStroke(c, parent, pts, t, dur);
}
function penLine(c, parent, x1, x2, y, t, dur) {
  var pts = [], r = rng(4);
  for (var i = 0; i <= 8; i++) pts.push([x1 + (x2 - x1) * i / 8, y + (r() - 0.5) * 14]);
  return penStroke(c, parent, pts, t, dur);
}
// Zoom de la càmera (null CAM) cap a un punt, i tornada.
function zoomTo(c, p, s, a, b, back) {
  var sc = tr(c.cam, 'ADBE Scale'), ps = tr(c.cam, 'ADBE Position'), o = [W / 2, H / 2];
  var to = [o[0] - (s / 100) * (p[0] - o[0]), o[1] - (s / 100) * (p[1] - o[1])];   // el punt p queda al centre
  sc.setValuesAtTimes([a, a + 0.4, b, b + 0.4], [[100, 100], [s, s], [s, s], [100, 100]]);
  ps.setValuesAtTimes([a, a + 0.4, b, b + 0.4], [o, to, to, o]);
  easeAll(sc); easeAll(ps);
}

// 07 · Paper: "Generar cartons" → "Descarregar PDF" → full A4 amb dos cartons. Zoom al QR i marca amb boli.
function shot07(d) {
  var c = shot('07_PAPER', d);
  var tag = label(c, 'COM SEMPRE', 'COM SEMPRE', 54, 800, 250, C.red, C.ink, { rot: 6 });
  pop(tag, 0.2);
  var gen = btn(c, 'Generar', 'Generar 20 cartons', 320, 390, C.red, 33);
  pop(gen, 0.3); press(gen, 0.7);
  var pdf = btn(c, 'PDF', 'Descarregar PDF', 795, 390, C.yellow, 33);
  pop(pdf, 1.0); press(pdf, 1.3);
  var sheet = el(c, 'Full A4', W / 2, 1020);
  box(c, sheet, W / 2, 1020, 760, 1075, C.white, { name: 'A4', borderW: 4 });
  var c1 = paperCard(c, 'Cartó 1', W / 2, 758, 700, shuffled(5), 1, 'W4JKR6AJ'); c1.parent = sheet;
  var c2 = paperCard(c, 'Cartó 2', W / 2, 1282, 700, shuffled(8), 2, 'A2RFYC47'); c2.parent = sheet;
  // "…i a marcar amb boli": cercle sobre una casella del cartó 2 (abans d'animar el full).
  var tp = d - 2.2, pc = c2.cells[6];
  penCircle(c, sheet, pc[0], pc[1], c2.cw * 1.1, c2.ch * 0.9, tp, 0.55);
  slideIn(sheet, 1.6, 0, 1300, 9);
  zoomTo(c, [c1.qr[0], c1.qr[1]], 300, 2.6, 3.8);
  caption(c, 'en paper, com sempre', 0.4, 2.2);
  caption(c, 'cada cartó, el seu QR', 2.6, tp - 2.6);
  caption(c, 'i a marcar amb boli', tp);
  return c;
}

// 08 · Digital: portada → "Entrar a una partida" amb el PIN → "Agafar un cartó" → el cartó al mòbil,
// que el jugador marca tocant. A dalt, el "Sona ara" de l'organitzador va canviant.
function shot08(d) {
  var c = shot('08_DIGITAL', d);
  var tag = label(c, 'SENSE IMPRIMIR', 'SENSE IMPRIMIR', 50, W / 2, 215, C.red, C.ink, { rot: -4 });
  pop(tag, 0.15);
  var ph = phone(c, 'Mòbil', W / 2, 975, 860, 1210);
  var sx = W / 2, sw = ph.sw - 60, top = ph.top;
  // Pantalla A: portada, "Entrar a una partida".
  var A = el(c, 'Pantalla portada', sx, 800); A.parent = ph;
  box(c, A, sx, top + 230, sw, 360, C.white, { name: 'Panell entrar' });
  text(c, A, 'ENTRAR A UNA PARTIDA', 38, C.ink, sx - sw / 2 + 30, top + 105, { just: LEFT });
  box(c, A, sx, top + 185, sw - 60, 100, C.white, { shadow: false, borderW: 6, name: 'Input PIN' });
  var pin = text(c, A, ' ', 54, C.ink, sx - sw / 2 + 60, top + 205, { just: LEFT, tracking: 200 });
  typing(pin, PIN, 0.5, 9, true);
  var jg = btn(c, 'Jugar', 'Jugar', sx, top + 315, C.red, 40, { w: sw - 60 }); jg.parent = A;
  text(c, A, 'Els jugadors no necessiten compte.', 30, C.muted, sx - sw / 2 + 30, top + 450, { just: LEFT, font: FONT_M });
  var feats = [['CANÇONS', 'Enganxa una llista o puja un CSV o Excel. Tu poses la música.'],
    ['CARTONS', 'Cartons únics en PDF per imprimir, o al mòbil dels jugadors.'],
    ['DIRECTE', 'Pantalla per projectar, cartons que marques amb el dit i validació amb QR.']];
  for (var f = 0; f < 3; f++) {
    var fy = top + 590 + f * 165;
    box(c, A, sx, fy, sw, 140, C.white, { name: 'Targeta ' + feats[f][0] });
    text(c, A, feats[f][0], 30, C.ink, sx - sw / 2 + 30, fy - 22, { just: LEFT });
    text(c, A, wrap(feats[f][1], 26, sw - 60).join('\r'), 26, C.ink, sx - sw / 2 + 30, fy + 18, { just: LEFT, font: FONT_M, leading: 31 });
  }
  press(jg, 1.9);
  // Pantalla B: "Cartó digital" → "Agafar un cartó".
  var B = el(c, 'Pantalla cartó digital', sx, 800); B.parent = ph;
  text(c, B, SESSION, 50, C.ink, sx - sw / 2, top + 90, { just: LEFT });
  text(c, B, 'PIN ' + PIN, 30, C.muted, sx - sw / 2, top + 135, { just: LEFT, font: FONT_M });
  box(c, B, sx, top + 330, sw, 300, C.white, { name: 'Panell cartó' });
  text(c, B, 'CARTÓ DIGITAL', 38, C.ink, sx - sw / 2 + 30, top + 225, { just: LEFT });
  text(c, B, 'EL TEU NOM (OPCIONAL)', 26, C.ink, sx - sw / 2 + 30, top + 270, { just: LEFT });
  box(c, B, sx, top + 325, sw - 60, 80, C.white, { shadow: false, borderW: 6, name: 'Input nom' });
  var nm = text(c, B, ' ', 38, C.ink, sx - sw / 2 + 55, top + 338, { just: LEFT, font: FONT_M });
  typing(nm, 'Laia', 2.4, 12, true);
  var ag = btn(c, 'Agafar', 'Agafar un cartó', sx, top + 425, C.red, 38, { w: sw - 60 }); ag.parent = B;
  box(c, B, sx, top + 680, sw, 250, C.white, { name: 'Panell paper' });
  text(c, B, 'TENS UN CARTÓ DE PAPER?', 38, C.ink, sx - sw / 2 + 30, top + 600, { just: LEFT });
  text(c, B, 'CODI DEL CARTÓ', 26, C.ink, sx - sw / 2 + 30, top + 645, { just: LEFT });
  box(c, B, sx - 120, top + 705, sw - 300, 80, C.white, { shadow: false, borderW: 6, name: 'Input codi' });
  var ob = btn(c, 'Obrir cartó', 'Obrir cartó', sx + sw / 2 - 135, top + 705, C.yellow, 30, { w: 210 }); ob.parent = B;
  text(c, B, "És el codi que hi ha sota el QR.", 26, C.muted, sx - sw / 2 + 30, top + 775, { just: LEFT, font: FONT_M });
  press(ag, 3.0);
  // Pantalla C: el cartó. Sona una cançó, el jugador la toca; a la quarta s'equivoca i la marca igual.
  var T = 3.4;
  var song = [[T + 0.3, 11], [T + 1.3, 6], [T + 2.2, 4], [T + 3.1, 10]];
  var taps = [[T + 0.9, 11], [T + 1.8, 6], [T + 2.7, 4], [T + 3.7, 12]];
  var marks = {}; for (var i = 0; i < taps.length; i++) marks[taps[i][1]] = taps[i][0];
  var Cc = el(c, 'Pantalla cartó', sx, 800); Cc.parent = ph;
  var dc = digitalCard(c, Cc, sx, top + 10, sw + 20, { marks: marks, sonades: [song[0][0], song[1][0], song[2][0], song[3][0]] });
  win(A, 0, 2.2); win(B, 2.2, T); win(Cc, T);
  for (var k = 0; k < taps.length; k++) { var p = dc.cells[taps[k][1]]; ripple(c, p[0], p[1], taps[k][0]); }
  // "Sona ara" (consola de l'organitzador), fora del mòbil.
  var so = el(c, 'Sona ara', W / 2 + 120, 230);
  box(c, so, W / 2 + 120, 230, 640, 150, C.yellow, { name: 'Sona ara' });
  text(c, so, 'SONA ARA', 26, C.ink, W / 2 + 120, 195);
  var st = text(c, so, ' ', 46, C.ink, W / 2 + 120, 250, { maxW: 600 });
  steps(st, [song[0][0], song[1][0], song[2][0], song[3][0]], ['—', "L'Empordà · Sopa de Cabra", 'Fiebre · Bad Gyal', 'Teresa Rampell · Manel', 'Som riu · Txarango']);
  visible(so, T); pop(so, T);
  for (var s = 1; s < song.length; s++) wobble(so, song[s][0], 2, 4);
  var toc = label(c, 'TOC!', 'TOC!', 64, 900, 1545, C.yellow, C.ink, { rot: 8 });
  pop(toc, taps[0][0] + 0.1); visible(toc, 0, taps[3][0] + 0.3);
  var ups = label(c, 'UPS', 'UPS!', 64, 900, 1545, C.red, C.ink, { rot: -8 });
  pop(ups, taps[3][0] + 0.3); wobble(ups, taps[3][0] + 0.6, 6, 8);
  slideIn(ph, 0.0, 1100, 0, 8);
  caption(c, 'entres amb un pin', 0.4, 1.4);
  caption(c, 'sense compte', 1.8, T - 1.8);
  caption(c, 'marques tu, amb el dit', T + 0.6, taps[3][0] - T - 0.3);
  caption(c, "si t'equivoques, com en paper", taps[3][0] + 0.3, d - taps[3][0] - 1.6);
  caption(c, 'tu només has de cantar', d - 1.3);
  return c;
}

// 09 · Clímax: el cartó de paper fa línia amb retolador, al mòbil "Cantar línia" → "Línia vàlida!". Després QUINA!
function shot09(d) {
  var c = shot('09_QUINA', d);
  var pc = paperCard(c, 'Paper', W / 2, 560, 900, CARD21, 21, 'C2H7XTLD');
  var row = pc.cells[5], x1 = pc.cells[5][0] - pc.cw / 2 + 10, x2 = pc.cells[9][0] + pc.cw / 2 - 10;
  penLine(c, pc, x1, x2, row[1], 0.2, 0.45);
  var l1 = label(c, 'LÍNIA paper', 'LÍNIA!', 70, 860, 300, C.yellow, C.ink, { rot: 8 }); pop(l1, 0.6);
  slideIn(pc, 0.0, -1200, 0, 7);
  var bt = el(c, 'Botó línia', W / 2, 1090);
  box(c, bt, W / 2, 1090, 620, 120, C.yellow, { name: 'Cantar línia' });
  text(c, bt, 'CANTAR LÍNIA', 52, C.ink, W / 2, 1110);
  slideIn(bt, 0.5, 1200, 0, 7); press(bt, 1.0);
  var toast = el(c, 'Línia vàlida', W / 2, 1300);
  box(c, toast, W / 2, 1300, 900, 130, C.yellow, { name: 'Avís' });
  text(c, toast, "Línia vàlida! Ensenya-ho a l'organitzador.", 40, C.ink, W / 2, 1314, { font: FONT_M, maxW: 840 });
  pop(toast, 1.2); shake(c, 1.25, 12);
  caption(c, 'línia!', 0.3);
  var tq = d - 1.5;
  var red = shapeLayer(c, 'Fons QUINA'), rv = group(red); rect(rv, [W, H], [W / 2, H / 2]); fill(rv, C.red);
  tr(red, 'ADBE Position').setValuesAtTimes([tq, tq + 5 * F], [[0, H], [0, 0]]); easeAll(tr(red, 'ADBE Position'));
  var q = el(c, 'QUINA', W / 2, 900);
  text(c, q, 'QUINA!', 230, C.ink, W / 2, 980, { tracking: -20, maxW: 920 });
  visible(q, tq + 3 * F); slam(q, tq + 3 * F, 150); shake(c, tq + 0.3, 30);
  confetti(c, tq + 0.2, 40, 21);
  return c;
}

// 10 · Validar: /validate/$pin. "Obrir càmera", el visor sobre el QR del cartó de paper i el resultat al moment.
function shot10(d) {
  var c = shot('10_VALIDAR', d);
  text(c, el(c, 'Títol', W / 2, 300), 'VALIDAR CARTÓ · PIN ' + PIN, 56, C.ink, 60, 320, { just: LEFT, maxW: 960 });
  var sc = el(c, 'Escaneja', W / 2, 470);
  box(c, sc, W / 2, 470, 960, 200, C.white, { name: 'Panell QR' });
  text(c, sc, 'ESCANEJA EL QR', 38, C.ink, 90, 425, { just: LEFT });
  var cam = btn(c, 'Obrir càmera', 'Obrir càmera', 250, 510, C.red, 36); cam.parent = sc;
  press(cam, 0.6);
  var tag = label(c, 'EL LLEST', 'EL LLEST?', 64, 820, 640, C.red, C.ink, { rot: 8 });
  pop(tag, 0.3); wobble(tag, 0.6, 5, 6); visible(tag, 0, d - 2.0);
  var pc = paperCard(c, 'Cartó', W / 2, 1060, 940, CARD21, 21, 'C2H7XTLD');
  slideIn(pc, 0.8, 0, 1200, 8);
  // Visor: quatre cantonades al voltant del QR i la línia d'escaneig.
  var qx = pc.qr[0], qy = pc.qr[1], qs = pc.qr[2] * 1.5, tS = 1.3, tE = d - 2.0;
  var vf = shapeLayer(c, 'Visor'), vv = group(vf), e = qs / 2, a = qs * 0.25;
  var corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (var i = 0; i < 4; i++) { var sx = corners[i][0], sy = corners[i][1];
    path(vv, [[qx + sx * e, qy + sy * (e - a)], [qx + sx * e, qy + sy * e], [qx + sx * (e - a), qy + sy * e]], false); }
  stroke(vv, C.red, 12);
  vf.parent = c.cam; hide(vf, tS, tE);
  var ln = shapeLayer(c, 'Escaneig'), lv = group(ln); rect(lv, [qs * 0.9, 8], [qx, 0]); fill(lv, C.red);
  ln.parent = c.cam;
  tr(ln, 'ADBE Position').setValuesAtTimes([tS, (tS + tE) / 2, tE], [[0, qy - e * 0.9], [0, qy + e * 0.9], [0, qy - e * 0.9]]);
  hide(ln, tS, tE);
  zoomTo(c, [qx, qy], 190, tS - 0.2, tE - 0.3);
  // Resultat (com a la web): cartó #21, insígnia QUINA, 15/15 i la graella tota verda.
  var R = el(c, 'Resultat', W / 2, 1060);
  box(c, R, W / 2, 1060, 960, 820, C.white, { name: 'Panell resultat' });
  text(c, R, 'CARTÓ #21 · C2H7XTLD', 40, C.ink, 90, 715, { just: LEFT });
  var qb = label(c, 'Insígnia QUINA', 'QUINA', 34, 920, 702, C.green, C.ink, { shadow: false, borderW: 5 }); qb.parent = R;
  text(c, R, 'Quina · Laia · 15/15 caselles · 15 cançons sonades', 30, C.ink, 90, 770, { just: LEFT, font: FONT_M, maxW: 900 });
  var all = {}; for (var m = 0; m < 15; m++) all[m] = 0;
  grid(c, R, CARD21, W / 2, 1100, 900, 580, 3, 5, 25, all);
  slideIn(R, tE, 0, 2200, 7);
  var ok = label(c, 'VÀLID', 'VÀLID', 70, 790, 1480, C.green, C.ink, { rot: -6 });
  checkMark(c, ok, 790 - ok.w / 2 - 50, 1480, 70);
  pop(ok, tE + 0.35); shake(c, tE + 0.4, 14);
  caption(c, 'escaneges el qr', tS, tE - tS);
  caption(c, "i ho saps a l'instant", tE);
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
  for (var k = 0; k < 4; k++) flyOut(tags[k], tOut + k * 2 * F, (k % 2 ? 1 : -1) * 1400, -500, 8);
  var on = label(c, 'ON VULGUIS', 'ON VULGUIS', 104, W / 2, 900, C.yellow);
  visible(on, tOut + 0.25); slam(on, tOut + 0.25, 150); shake(c, tOut + 0.5, 22);
  caption(c, 'on vulguis', tOut + 0.25);
  return c;
}

// 12 · CTA: la URL s'escriu, apareix la portada (capçal i "Organitza una partida") i el peu negre amb el lema.
function shot12(d) {
  var c = shot('12_CTA', d);
  var nav = el(c, 'Navegador', W / 2, 330);
  box(c, nav, W / 2, 330, 940, 130, C.white, { round: 24 });
  var url = text(c, nav, ' ', 58, C.ink, W / 2 - 420, 350, { just: LEFT, font: FONT_M });
  typing(url, 'quinapp.ipaud.dev', 0.3, 16, true);
  slideIn(nav, 0.0, 0, -600, 7);
  var hero = el(c, 'Portada', W / 2, 820);
  var lk = lockup(c, 'Lockup final', 760, 1.0); lk.parent = hero;
  text(c, hero, wrap("Munta una quina musical en minuts: importa cançons, genera cartons amb QR, canta les cançons en directe i valida les línies a l'instant.", 34, 900).join('\r'), 34, C.muted, 90, 940, { just: LEFT, font: FONT_M, leading: 44 });
  var org = btn(c, 'Organitza', 'Organitza una partida', W / 2, 1180, C.red, 48); org.parent = hero;
  press(org, 2.6);
  win(hero, 1.5); slam(hero, 1.5, 125); shake(c, 1.75, 16);
  var ft = el(c, 'Peu', W / 2, 1400);
  box(c, ft, W / 2, 1400, W + 40, 130, C.ink, { shadow: false, borderW: 0, name: 'Peu negre' });
  symbol(c, ft, 110, 1400, 80, true);
  text(c, ft, 'QUINAPP', 44, C.white, 170, 1416, { just: LEFT });
  text(c, ft, 'JUGA · CANTA · VALIDA', 36, C.yellow, 1020 - lineW('JUGA · CANTA · VALIDA', 36), 1413, { just: LEFT });
  slideIn(ft, 2.0, 0, 800, 8);
  confetti(c, 3.0, 30, 33);
  caption(c, 'que soni la quina!', 3.0);
  return c;
}
