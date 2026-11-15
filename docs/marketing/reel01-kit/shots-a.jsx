// Plans 01–06 del reel 01 (vegeu reel-01-storyboard.html). Temps en segons dins de cada pla.
// Regla de composició: res fora de x 60–1020, contingut entre y 200 i 1580, subtítol a y 1650.

// 01 · Ganxo: "Ha arribat per fi el que tothom demanava!"
function shot01(d) {
  var c = shot('01_GANXO', d, C.yellow, false);
  var logo = el(c, 'Logo', W / 2, 860);
  symbol(c, logo, W / 2, 700, 300);
  text(c, logo, 'QUINAPP', 200, C.ink, W / 2, 1010, { tracking: -20, maxW: 900 });
  slam(logo, 0.15, 135); shake(c, 0.3, 24);
  var nou = label(c, 'NOU!', 'NOU!', 84, 830, 470, C.red, C.ink, { rot: 12 });
  pop(nou, 0.6); wobble(nou, 0.85, 8, 8);
  confetti(c, 0.3, 34, 11);
  caption(c, 'per fi!', 0.9);
  return c;
}

// 02 · Gir: "…Bé, en realitat no ho demanava ningú. Però mira, aquí la teniu."
function shot02(d) {
  var c = shot('02_NINGU', d);
  var q = label(c, 'QUI HO DEMANAVA', 'QUI HO DEMANAVA?', 64, W / 2, 560, C.white);
  pop(q, 0.2);
  var n = el(c, 'Comptador', W / 2, 900);
  var num = text(c, n, '1.000.000', 190, C.ink, W / 2, 970, { tracking: -30, maxW: 900 });
  // De 1.000.000 a 0 frenant: valors precalculats, un per fotograma.
  var vals = [], st = 26;
  for (var i = 0; i <= st; i++) {
    var k = 1 - Math.pow(i / st, 0.35), v = Math.round(1000000 * k);
    vals.push(String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  }
  vals[st] = '0';
  var lit = '[' + vals.map(function (s) { return '"' + s + '"'; }).join(',') + ']';
  num.property('ADBE Text Properties').property('ADBE Text Document').expression =
    'var x = (time - 0.6) * 30; x = x < 0 ? 0 : x - x % 1; x = x > ' + st + ' ? ' + st + ' : x; ' + lit + '[x]';
  var p = label(c, 'PERSONES', 'PERSONES', 60, W / 2, 1140, C.yellow);
  pop(p, 0.5);
  shake(c, 0.6 + st * F, 10);
  caption(c, 'no ho demanava ningú', 1.0);
  press(q, d - 1.2);
  return c;
}

// 03 · Marca: el lockup de la portada (símbol + adhesiu "QUINA MUSICAL" blanc sobre vermell + QUINAPP) i el lema.
function lockup(c, name, cy, k) {
  var sym = 180 * k, wm = 120 * k, wmW = textW('QUINAPP', wm), gap = 36 * k, x0 = W / 2 - (sym + gap + wmW) / 2;
  var g = el(c, name, W / 2, cy);
  symbol(c, g, x0 + sym / 2, cy, sym);
  var tx = x0 + sym + gap;
  // L'amplada es calcula abans: un null emparentat ja no es pot recol·locar en coordenades de comp.
  var ts = 34 * k, tw = textW('QUINA MUSICAL', ts) + 13 * 0.08 * ts + ts * 1.1;
  var tg = label(c, name + ' adhesiu', 'QUINA MUSICAL', ts, tx + tw / 2, cy - 62 * k, C.red, C.white, { tracking: 80, w: tw });
  tg.parent = g;
  text(c, g, 'QUINAPP', wm, C.ink, tx, cy + 78 * k, { just: LEFT, tracking: -10 });
  g.tag = tg;
  return g;
}
function shot03(d) {
  var c = shot('03_MARCA', d);
  var lk = lockup(c, 'Lockup', 860, 1.15);
  slideIn(lk, 0.1, 0, -1300, 9);
  var s = tr(lk, 'ADBE Scale');
  s.setValuesAtTimes([0.4, 0.45, 0.55, 0.62], [[100, 100], [108, 92], [96, 104], [100, 100]]);
  pop(lk.tag, 0.75); wobble(lk.tag, 0.9, 4, 6);
  var sub = el(c, 'Lema', W / 2, 1120);
  text(c, sub, 'Munta una quina musical en minuts.', 46, C.muted, W / 2, 1130, { font: FONT_M, maxW: 900 });
  slideIn(sub, 1.2, 0, 60, 8); visible(sub, 1.2);
  caption(c, 'la quina musical', 1.0);
  return c;
}

// 04 · La idea: un cartó de números de tota la vida es gira, casella a casella, i surt el cartó real de cançons.
function shot04(d) {
  var c = shot('04_IDEA', d);
  var nums = [7, 23, 41, 58, 66, 12, 30, 36, 64, 71, 3, 29, 47, 52, 75];
  var gw = 960, gh = 750, cx = W / 2, cy = 960, gap = 10, cwd = (gw - 4 * gap) / 5, chh = (gh - 2 * gap) / 3;
  var g = el(c, 'Cartó', cx, cy);
  box(c, g, cx, cy, gw + 40, gh + 40, C.white, { name: 'Marc' });
  var T = 1.4;
  for (var r = 0; r < 3; r++) for (var k = 0; k < 5; k++) {
    var i = r * 5 + k, x = cx - gw / 2 + k * (cwd + gap) + cwd / 2, y = cy - gh / 2 + r * (chh + gap) + chh / 2, t = T + (r + k) * 2 * F;
    var nc = el(c, 'Número ' + (i + 1), x, y); nc.parent = g;
    box(c, nc, x, y, cwd, chh, C.white, { shadow: false, borderW: 6, name: 'Casella número' });
    text(c, nc, String(nums[i]), 96, C.ink, x, y + 34);
    var sc = el(c, 'Cançó ' + (i + 1), x, y); sc.parent = g;
    cell(c, sc, CARD21[i], x, y, cwd, chh, 28);
    // Flip en Y: el número s'aplana (100→0) i la cançó s'obre (0→100). Cascada en diagonal.
    tr(nc, 'ADBE Scale').setValuesAtTimes([t, t + 3 * F], [[100, 100], [0, 100]]);
    tr(sc, 'ADBE Scale').setValuesAtTimes([0, t + 3 * F, t + 6 * F], [[0, 100], [0, 100], [100, 100]]);
  }
  slam(g, 0.1, 120);   // després d'emparentar-hi totes les caselles
  var tit = label(c, 'CANÇONS', 'CANÇONS', 64, W / 2 + 40, 470, C.yellow, C.ink);
  noteShape(c, tit, W / 2 + 40 - tit.w / 2 - 60, 470, 80);
  pop(tit, T + 0.3);
  caption(c, 'en lloc de números, cançons', T + 0.2);
  return c;
}

// 05 · La música: la pantalla "Cançons" de la consola. Connectar Spotify, enganxar-les a mà o pujar un CSV/Excel.
function shot05(d) {
  var c = shot('05_MUSICA', d);
  var P = el(c, 'Panell Cançons', W / 2, 760);
  box(c, P, W / 2, 760, 960, 800, C.white, { name: 'Panell' });
  var L = W / 2 - 450;
  var tA = 3.4, tB = 4.6;   // AFEGIR CANÇONS, PUJAR CSV
  var ttl = text(c, P, ' ', 40, C.ink, L, 425, { just: LEFT });
  steps(ttl, [tA + 0.2, tB + 0.3], ['CANÇONS DE LA PARTIDA (0)', 'CANÇONS DE LA PARTIDA (1)', 'CANÇONS DE LA PARTIDA (16)']);
  var sp = btn(c, 'Spotify', 'Connectar Spotify', W / 2 - 450 + 230, 525, C.spotify, 36, { w: 460 });
  sp.parent = P;
  text(c, P, 'ENGANXA CANÇONS (UNA PER LÍNIA)', 28, C.ink, L, 640, { just: LEFT });
  box(c, P, W / 2, 755, 900, 170, C.white, { shadow: false, borderW: 6, name: 'Textarea' });
  var hint = text(c, P, 'Artista - Títol', 36, C.muted, L + 24, 715, { just: LEFT, font: FONT_M });
  hide(hint, 0, 1.8);
  var ty = text(c, P, ' ', 40, C.ink, L + 24, 718, { just: LEFT, font: FONT_M });
  typing(ty, 'Manel - Teresa Rampell', 1.8, 16, true);
  var af = btn(c, 'Afegir', 'Afegir cançons', W / 2 - 230, 900, C.red, 34, { w: 420 }); af.parent = P;
  var csv = btn(c, 'CSV', 'Pujar CSV o Excel', W / 2 + 230, 900, C.white, 34, { w: 420 }); csv.parent = P;
  var ok = text(c, P, ' ', 34, C.ink, L, 1010, { just: LEFT, font: FONT_M });
  steps(ok, [tB + 0.3], [' ', "S'han afegit 16 cançons."]);
  text(c, P, 'Format: Artista - Títol (també serveix «;» o un tabulador).', 26, C.muted, L, 1080, { just: LEFT, font: FONT_M, maxW: 900 });
  press(sp, 0.9); press(af, tA); press(csv, tB);
  slideIn(P, 0.0, 0, 1400, 9);
  var seen = label(c, "T'HEM VIST", "T'HEM VIST", 60, 800, 1260, C.red, C.ink, { rot: -8 });
  pop(seen, tB + 0.5); wobble(seen, tB + 0.8, 4, 6); shake(c, tB + 0.55, 12);
  caption(c, 'la música que vulguis', 0.5, tB - 0.1);
  caption(c, 'que ets de fer excels', tB);
  return c;
}

// 06 · El gir: "tu tries com jugar". Cartó de paper (PDF) a l'esquerra, mòbil a la dreta.
function miniPhone(c, name, cx, cy) {
  var ph = phone(c, name, cx, cy, 300, 560);
  grid(c, ph, CARD21, cx, ph.top + 210, 236, 300, 3, 5, 10, null);
  return ph;
}
function shot06(d) {
  var c = shot('06_TRIES', d);
  var q = label(c, 'COM VOLS JUGAR', 'COM VOLS JUGAR?', 66, W / 2, 470, C.yellow);
  pop(q, 0.1);
  var pc = paperCard(c, 'PAPER', 290, 980, 440, shuffled(5), 1, 'W4JKR6AJ');
  tr(pc, 'ADBE Rotate Z').setValue(-4);
  var ph = miniPhone(c, 'MÒBIL', 820, 980);
  tr(ph, 'ADBE Rotate Z').setValue(4);
  slideIn(pc, 0.3, -900, 0, 7); slideIn(ph, 0.3, 900, 0, 7); shake(c, 0.55, 14);
  var l1 = label(c, 'PAPER etiqueta', 'PAPER', 56, 290, 1340, C.white); pop(l1, 0.6);
  var l2 = label(c, 'MÒBIL etiqueta', 'MÒBIL', 56, 820, 1340, C.yellow); pop(l2, 0.65);
  var o = label(c, 'O', 'O', 70, 590, 980, C.red, C.ink, { w: 120, h: 120, round: 60 });
  pop(o, 0.95); wobble(o, 1.1, 10, 6);
  caption(c, 'tu tries com jugar', 0.8);
  return c;
}
