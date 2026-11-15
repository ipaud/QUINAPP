/*
 * HE FET AIXÒ! · intro de la serie, versión CLI (la elegida) en verde fósforo.
 * 3,0 s, 1080×1920. Réplica de serie/intro-cli.html.
 * Crea la comp "INTRO_HE_FET_AIXO" en el proyecto abierto de EffectCraft.
 *
 * Una sesión de terminal: se escribe `he-fet-aixo --projecte <p> --ep <n>`,
 * spinner, "✔ fet.", banner ASCII "HE FET / AIXÒ!" (rectángulos vectoriales),
 * metadatos (episodi, projecte, autor ipaud.dev), `quinapp@ipaud ~ % ready`, pausa y cortinilla verde.
 *
 * Para cada episodio cambia solo estas dos líneas (el verde es fijo de la serie):
 */
var PROJECTE = 'quinapp';
var EPISODI = '01';

(function () {
  var W = 1080, H = 1920, DUR = 3.9, F = 1 / 30;
  function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
  var BG = hex('#0c0c0c'), BAR = hex('#141414'), FG = hex('#e8e8e3'), DIM = hex('#7d7d78'), GREEN = hex('#33ff66');
  var MONO = 'IBMPlexMono-SemiBold', MONO_B = 'IBMPlexMono-SemiBold'   // ponytail: no hi ha Plex Bold instal·lada;
  var LEFT = ParagraphJustification.LEFT_JUSTIFY, CENTER = ParagraphJustification.CENTER_JUSTIFY;
  // Rejilla del terminal (medidas del animatic ×2,667): Plex Mono 46 px, celda 27,6 px, interlineado 67 px.
  var X0 = 54, Y0 = 257, CW = 27.6, LH = 67, COLS = 35, SIZE = 46;

  function findItem(name) {
    for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name === name) return app.project.item(i);
    return null;
  }
  function tr(l, p) { return l.property('ADBE Transform Group').property(p); }
  function ease(p) {
    var inE = new KeyframeEase(0, 75), outE = new KeyframeEase(0, 30);
    for (var k = 1; k <= p.numKeys; k++) {
      var n = p.value instanceof Array ? p.value.length : 1, a = [], b = [];
      for (var d = 0; d < n; d++) { a.push(inE); b.push(outE); }
      try { p.setTemporalEaseAtKey(k, a, b); } catch (e) {}
    }
  }
  function text(comp, str, font, size, color, pos, just, tracking) {
    var l = comp.layers.addText(str);
    var p = l.property('ADBE Text Properties').property('ADBE Text Document'), d = p.value;
    d.resetCharStyle();
    d.font = font; d.fontSize = size; d.fillColor = color; d.applyFill = true; d.applyStroke = false;
    d.justification = just || LEFT;
    if (tracking) d.tracking = tracking;
    p.setValue(d);
    tr(l, 'ADBE Position').setValue(pos);
    return l;
  }
  function srcExpr(l, expr) { l.property('ADBE Text Properties').property('ADBE Text Document').expression = expr; }
  // El motor de expresiones de EffectCraft no admite llamadas (Math.*, substr…): solo aritmética, ternarios y arrays.
  // Índice entero n = clamp(floor((time - t0) * rate), 0, max) sin funciones.
  function idx(t0, rate, max) {
    return 'var x = (time - ' + t0.toFixed(3) + ') * ' + rate.toFixed(3) + '; x = x < 0 ? 0 : x - x % 1; var n = x > ' + max + ' ? ' + max + ' : x;';
  }
  function lit(arr) { return '[' + arr.map(function (t) { return '"' + t.replace(/\r/g, '\\r') + '"'; }).join(',') + ']'; }
  // Las capas de forma nacen en el centro de la comp: se llevan a [0,0] para que el contenido use coordenadas de comp.
  function shape(comp, name) { var l = comp.layers.addShape(); l.name = name; tr(l, 'ADBE Position').setValue([0, 0]); return l; }
  function vgroup(l) { return l.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group'); }
  function rect(v, size, pos) {
    var r = v.addProperty('ADBE Vector Shape - Rect');
    r.property('ADBE Vector Rect Size').setValue(size);
    r.property('ADBE Vector Rect Position').setValue(pos);
  }
  function fill(v, c) { v.addProperty('ADBE Vector Graphic - Fill').property('ADBE Vector Fill Color').setValue(c); }
  // Visible solo en [a, b) (corte seco, como un terminal).
  function window_(l, a, b) {
    var o = tr(l, 'ADBE Opacity');
    var times = [0, a], vals = [0, 100];
    if (b !== undefined) { times.push(b); vals.push(0); }
    o.setValuesAtTimes(times, vals);
    for (var k = 1; k <= o.numKeys; k++) try { o.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD); } catch (e) {}
  }
  function lineY(n) { return Y0 + n * LH; }
  function col(n) { return X0 + n * CW; }

  app.beginUndoGroup('Intro He fet això (CLI)');
  var old = findItem('INTRO_HE_FET_AIXO');
  if (old) old.remove();
  var c = app.project.items.addComp('INTRO_HE_FET_AIXO', W, H, 1, DUR, 30);
  c.bgColor = BG;
  c.layers.addSolid(BG, 'Fons', W, H, 1);
  var rig = c.layers.addNull(DUR);
  rig.name = 'Sacsejada';
  tr(rig, 'ADBE Position').setValue([W / 2, H / 2]);
  function hang(l) { l.parent = rig; return l; }

  // --- Barra de ventana: tres botones y "zsh — ipaud.dev".
  var bar = shape(c, 'Barra');
  var bv = vgroup(bar); rect(bv, [W, 144], [W / 2, 72]); fill(bv, BAR);
  var dots = [hex('#ff5f57'), hex('#febc2e'), hex('#28c840')];
  for (var d = 0; d < 3; d++) {
    var dl = shape(c, 'Boto ' + (d + 1));
    var dv = vgroup(dl);
    dv.addProperty('ADBE Vector Shape - Ellipse').property('ADBE Vector Ellipse Size').setValue([28, 28]);
    fill(dv, dots[d]);
    tr(dl, 'ADBE Position').setValue([54 + d * 44, 72]);
  }
  text(c, 'zsh — ipaud.dev', MONO, 31, DIM, [W / 2 - 40, 83], CENTER);

  // --- Línea 0-1: prompt + comando escrito a mano (0,20 s → 0,85 s), con salto de línea real.
  var CMD = 'he-fet-aixo --projecte ' + PROJECTE + ' --ep ' + EPISODI;
  var T_TYPE = 0.2, CPS = 1 / 0.018, FIRST = CMD.indexOf(' ', CMD.indexOf('--projecte')) + 1;   // salta de línea entre palabras, tras "--projecte "
  var T_ENTER = T_TYPE + CMD.length / CPS + 0.1;
  function prompt(n, from) {
    hang(text(c, 'pau@ipaud', MONO, SIZE, GREEN, [col(0), lineY(n)]));
    hang(text(c, '~ %', MONO, SIZE, DIM, [col(10), lineY(n)]));
    if (from) { window_(c.layer(1), from); window_(c.layer(2), from); }
  }
  prompt(0);
  var typed = hang(text(c, ' ', MONO, SIZE, FG, [col(14), lineY(0)]));
  var frames = [];
  for (var fi = 0; fi <= CMD.length; fi++) {
    var tt = CMD.substr(0, fi);
    frames.push(tt.length > FIRST ? tt.substr(0, FIRST) + '\r' + tt.substr(FIRST) : (tt || ' '));
  }
  srcExpr(typed, idx(T_TYPE, CPS, CMD.length) + ' ' + lit(frames) + '[n]');
  // Interlineado del salto: el texto de AE baja una línea con su propio leading; se fija al de la rejilla.
  var td = typed.property('ADBE Text Properties').property('ADBE Text Document'), tdv = td.value;
  try { tdv.leading = LH; td.setValue(tdv); } catch (e) {}
  // Cursor que sigue a lo que se escribe; desaparece al pulsar Enter.
  var cur = shape(c, 'Cursor');   // sin padre: su expresión da coordenadas de comp
  var cv = vgroup(cur); rect(cv, [27, 50], [0, -16]); fill(cv, FG);
  tr(cur, 'ADBE Position').expression = idx(T_TYPE, CPS, CMD.length) +
    ' n < ' + FIRST + ' ? [' + col(14) + ' + n * ' + CW + ' + 13, ' + lineY(0) + '] : [' + col(14) + ' + (n - ' + FIRST + ') * ' + CW + ' + 13, ' + lineY(1) + ']';
  tr(cur, 'ADBE Opacity').expression = 'time < ' + T_ENTER.toFixed(3) + ' ? (time < ' + T_TYPE + ' && time * 6 % 2 >= 1 ? 0 : 100) : 0';

  // --- Línea 2: spinner (0,95 → 1,25 s) y "✔ fet." en verde.
  var T_OK = T_ENTER + 0.3;
  var spin = hang(text(c, '⠋ compilant ' + PROJECTE + '…', MONO, SIZE, DIM, [col(0), lineY(2)]));
  var spins = [];
  for (var si = 0; si < 8; si++) spins.push('⠋⠙⠹⠸⠼⠴⠦⠧'.charAt(si) + ' compilant ' + PROJECTE + '…');
  srcExpr(spin, 'var x = time * 16; x = x - x % 1; ' + lit(spins) + '[x % 8]');
  window_(spin, T_ENTER, T_OK);
  var ok = hang(text(c, '✔ fet.', MONO_B, SIZE, GREEN, [col(0), lineY(2)]));
  window_(ok, T_OK);

  // --- Banner ASCII de bloques: fuente de 5×5, un rectángulo por píxel, fila a fila (28 ms).
  var FONT = {
    H: ['#...#', '#...#', '#####', '#...#', '#...#'], E: ['#####', '#....', '####.', '#....', '#####'],
    F: ['#####', '#....', '####.', '#....', '#....'], T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    A: ['.###.', '#...#', '#####', '#...#', '#...#'], I: ['#####', '..#..', '..#..', '..#..', '#####'],
    X: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
    '!': ['..#..', '..#..', '..#..', '.....', '..#..'], ' ': ['...', '...', '...', '...', '...']
  };
  function bannerRows(word, accent) {
    var rows = [[], [], [], [], []], top = [], x = 0;
    for (var i = 0; i < word.length; i++) {
      var ch = word.charAt(i), g = FONT[ch === 'Ò' ? 'O' : ch];
      for (var r = 0; r < 5; r++) for (var k = 0; k < g[r].length; k++) if (g[r].charAt(k) === '#') rows[r].push(x + k);
      if (ch === 'Ò') top.push(x + 2);   // accent greu: mig píxel a dalt (com ▀), separat de la O
      x += g[0].length + 1;
    }
    return accent ? [top].concat(rows) : rows;
  }
  var BY = lineY(3) + 128 - SIZE;   // dalt del banner: després de "✔ fet." i 12vw d'aire
  var PIX = [CW, SIZE];
  var rows = bannerRows('HE FET', false).concat([[]]).concat(bannerRows('AIXÒ!', true));
  var colors = [];
  for (var r0 = 0; r0 < rows.length; r0++) colors.push(r0 < 6 ? FG : GREEN);
  var T_BAN = T_OK + 0.08;
  for (var rr = 0; rr < rows.length; rr++) {
    if (!rows[rr].length) continue;
    var rl = hang(shape(c, 'Banner fila ' + (rr + 1)));
    var rv = vgroup(rl);
    var half = rr === 6;   // fila de l'accent de la Ò: mig bloc superior
    for (var p = 0; p < rows[rr].length; p++) rect(rv, half ? [CW, SIZE / 2] : PIX, [X0 + rows[rr][p] * CW + CW / 2, BY + rr * SIZE + (half ? SIZE / 4 : SIZE / 2)]);
    fill(rv, colors[rr]);
    window_(rl, T_BAN + rr * 0.028);
  }
  var T_SHAKE = T_BAN + rows.length * 0.028;
  tr(rig, 'ADBE Position').setValuesAtTimes([T_SHAKE, T_SHAKE + 2 * F, T_SHAKE + 4 * F, T_SHAKE + 6 * F, T_SHAKE + 8 * F],
    [[W / 2, H / 2], [W / 2 - 16, H / 2 + 10], [W / 2 + 14, H / 2 - 8], [W / 2 - 7, H / 2 + 4], [W / 2, H / 2]]);

  // --- Metadatos tipo config (80 ms entre líneas).
  var MY = BY + rows.length * SIZE + 128 + SIZE;
  var META = [['episodi:', EPISODI], ['projecte:', PROJECTE], ['autor:', 'ipaud.dev']];
  var T_META = T_SHAKE + 0.08;
  for (var m = 0; m < META.length; m++) {
    var k1 = hang(text(c, META[m][0], MONO, SIZE, DIM, [col(0), MY + m * LH]));
    var v1 = hang(text(c, META[m][1], MONO, SIZE, FG, [col(10), MY + m * LH]));
    window_(k1, T_META + m * 0.08); window_(v1, T_META + m * 0.08);
  }

  // --- Prompt final del projecte + `ready` (escrit) + pausa per llegir + cortineta verda.
  var PY = MY + 4 * LH;
  var HOST = PROJECTE + '@ipaud', TC = HOST.length + 1, CC = HOST.length + 5;   // columnes de "~ %" i de l'ordre
  var WORD = 'ready', WCPS = 1 / 0.04, HOLD = 0.9;   // HOLD: temps de lectura abans de la cortineta
  var T_PROMPT = T_META + 0.32, T_CLEAR = T_PROMPT + 0.28, T_TYPED = T_CLEAR + WORD.length / WCPS;
  var T_WIPE = T_TYPED + HOLD;
  var p1 = hang(text(c, HOST, MONO, SIZE, GREEN, [col(0), PY])); window_(p1, T_PROMPT);
  var p2 = hang(text(c, '~ %', MONO, SIZE, DIM, [col(TC), PY])); window_(p2, T_PROMPT);
  var clr = hang(text(c, ' ', MONO, SIZE, FG, [col(CC), PY]));
  var wf = [' '];
  for (var wi = 1; wi <= WORD.length; wi++) wf.push(WORD.substr(0, wi));
  srcExpr(clr, idx(T_CLEAR, WCPS, WORD.length) + ' ' + lit(wf) + '[n]');
  window_(clr, T_PROMPT);
  var cur2 = shape(c, 'Cursor final');
  var c2v = vgroup(cur2); rect(c2v, [27, 50], [0, -16]); fill(c2v, FG);
  tr(cur2, 'ADBE Position').expression = idx(T_CLEAR, WCPS, WORD.length) + ' [' + col(CC) + ' + n * ' + CW + ' + 13, ' + PY + ']';
  // Cursor parpellejant durant la pausa de lectura.
  tr(cur2, 'ADBE Opacity').expression = 'time < ' + T_PROMPT.toFixed(3) + ' ? 0 : (time > ' + T_TYPED.toFixed(3) + ' && time * 4 % 2 >= 1 ? 0 : 100)';

  // --- Líneas de escaneo (repetidor) sobre todo el terminal.
  var scan = shape(c, 'Linies escaneig');
  try {
    var sv = vgroup(scan); rect(sv, [W, 2], [W / 2, 0]); fill(sv, [1, 1, 1]);
    var rep = scan.property('ADBE Root Vectors Group').addProperty('ADBE Vector Filter - Repeater');
    rep.property('ADBE Vector Repeater Copies').setValue(640);
    rep.property('ADBE Vector Repeater Transform').property('ADBE Vector Repeater Position').setValue([0, 3]);
    tr(scan, 'ADBE Opacity').setValue(4);
  } catch (e) { scan.name = 'Linies escaneig (sense repetidor)'; }

  var wipe = c.layers.addSolid(GREEN, 'Cortineta', W, H, 1);
  var wp = tr(wipe, 'ADBE Position');
  wp.setValuesAtTimes([T_WIPE, T_WIPE + 9 * F], [[W / 2, H * 1.5 + 20], [W / 2, H / 2]]);
  ease(wp);
  c.duration = Math.max(DUR, T_WIPE + 9 * F + 0.1);

  c.openInViewer();
  app.endUndoGroup();
  return 'Intro CLI creada: ' + CMD + ' (' + c.duration.toFixed(2) + ' s)';
})();
