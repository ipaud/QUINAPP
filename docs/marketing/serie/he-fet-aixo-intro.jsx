/*
 * HE FET AIXÒ! · intro de la serie, estilo terminal (el elegido). 2,8 s, 1080×1920. Réplica del animatic
 * serie/intro-animatic.html?style=terminal. Crea la comp "INTRO_HE_FET_AIXO" en EffectCraft.
 *
 * Cambia solo estos tres valores para cada episodio:
 */
var PROJECTE = 'quinapp';   // en minúsculas, como una tarea
var EPISODI = '01';
var ACCENT = '#ffe234';     // color del proyecto (QuinApp amarillo; Contrasta #d7ff64)

(function () {
  var W = 1080, H = 1920, DUR = 2.8, F = 1 / 30;
  function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
  var INK = hex('#111111'), PAPER = hex('#f5f5f2'), ACC = hex(ACCENT);
  var BLACK = 'Inter-ExtraBold', MONO = 'IBMPlexMono-SemiBold';
  var LEFT = ParagraphJustification.LEFT_JUSTIFY;

  function findItem(name) {
    for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name === name) return app.project.item(i);
    return null;
  }
  function tr(l, p) { return l.property('ADBE Transform Group').property(p); }
  // Rebote al final (como cubic-bezier(.2,1.6,.4,1) del animatic).
  function easeOut(p, influence) {
    var inE = new KeyframeEase(0, influence || 70), outE = new KeyframeEase(0, 30);
    for (var k = 1; k <= p.numKeys; k++) {
      var n = p.value instanceof Array ? p.value.length : 1, a = [], b = [];
      for (var d = 0; d < n; d++) { a.push(inE); b.push(outE); }
      try { p.setTemporalEaseAtKey(k, a, b); } catch (e) {}
    }
  }
  function keys(l, prop, times, values) { var p = tr(l, prop); p.setValuesAtTimes(times, values); easeOut(p); return p; }
  function text(comp, str, font, size, color, pos, tracking) {
    var l = comp.layers.addText(str);
    var p = l.property('ADBE Text Properties').property('ADBE Text Document'), d = p.value;
    d.resetCharStyle();
    d.font = font; d.fontSize = size; d.fillColor = color; d.applyFill = true; d.applyStroke = false;
    d.justification = LEFT;
    if (tracking) d.tracking = tracking;
    p.setValue(d);
    tr(l, 'ADBE Position').setValue(pos);
    return l;
  }
  function shapeLayer(comp, name, pos) {
    var l = comp.layers.addShape();
    l.name = name;
    tr(l, 'ADBE Position').setValue(pos);
    return [l, l.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group').property('ADBE Vectors Group')];
  }
  function stroke(v, color, w) {
    var s = v.addProperty('ADBE Vector Graphic - Stroke');
    s.property('ADBE Vector Stroke Color').setValue(color);
    s.property('ADBE Vector Stroke Width').setValue(w);
    return s;
  }
  function fill(v, color) { v.addProperty('ADBE Vector Graphic - Fill').property('ADBE Vector Fill Color').setValue(color); }

  app.beginUndoGroup('Intro He fet això');
  var old = findItem('INTRO_HE_FET_AIXO');
  if (old) old.remove();
  var c = app.project.items.addComp('INTRO_HE_FET_AIXO', W, H, 1, DUR, 30);
  c.bgColor = INK;
  var bg = c.layers.addSolid(INK, 'Fons', W, H, 1);

  // Todo cuelga de un nulo para la sacudida.
  var rig = c.layers.addNull(DUR);
  rig.name = 'Sacsejada';
  tr(rig, 'ADBE Position').setValue([W / 2, H / 2]);
  function hang(l) { l.parent = rig; return l; }

  // --- Línea de tarea: [ ] quinapp + cursor (0,05 s), se va a 1,75 s.
  var TX = 86, TY = 590;
  var box = shapeLayer(c, 'Casella', [TX + 28, TY - 22]);
  var r = box[1].addProperty('ADBE Vector Shape - Rect');
  r.property('ADBE Vector Rect Size').setValue([56, 56]);
  r.property('ADBE Vector Rect Roundness').setValue(8);
  stroke(box[1], PAPER, 8);
  var name = text(c, PROJECTE, MONO, 70, PAPER, [TX + 86, TY]);
  var cursor = shapeLayer(c, 'Cursor', [TX + 98 + PROJECTE.length * 42, TY - 24]);
  var cr = cursor[1].addProperty('ADBE Vector Shape - Rect');
  cr.property('ADBE Vector Rect Size').setValue([34, 64]);
  fill(cursor[1], PAPER);
  tr(cursor[0], 'ADBE Opacity').expression = 'time < 0.5 ? (Math.floor(time * 4) % 2 ? 0 : 100) : 0';
  // Check que se dibuja (0,55 s) y tachado (0,78 s), en color de acento.
  var check = shapeLayer(c, 'Check', [TX + 28, TY - 22]);
  var sh = new Shape(); sh.vertices = [[-24, 2], [-6, 20], [28, -18]]; sh.closed = false;
  check[1].addProperty('ADBE Vector Shape - Group').property('ADBE Vector Shape').setValue(sh);
  stroke(check[1], ACC, 12);
  check[1].addProperty('ADBE Vector Filter - Trim').property('ADBE Vector Trim End').setValuesAtTimes([0.55, 0.55 + 7 * F], [0, 100]);
  var sw = PROJECTE.length * 42 + 16;
  var strike = shapeLayer(c, 'Tatxat', [TX + 78, TY - 24]);
  var sr = strike[1].addProperty('ADBE Vector Shape - Rect');
  sr.property('ADBE Vector Rect Size').setValue([sw, 10]);
  sr.property('ADBE Vector Rect Position').setValue([sw / 2, 0]);
  fill(strike[1], ACC);
  tr(strike[0], 'ADBE Scale').setValuesAtTimes([0.78, 0.78 + 6 * F], [[0, 100, 100], [100, 100, 100]]);
  var task = [box[0], name, cursor[0], check[0], strike[0]];
  for (var i = 0; i < task.length; i++) {
    hang(task[i]);
    var op = tr(task[i], 'ADBE Opacity');
    if (task[i] === cursor[0]) continue;
    op.setValuesAtTimes([0.05, 0.05 + 5 * F, 1.75, 1.75 + 6 * F], [0, 100, 100, 0]);
  }

  // --- HE FET (0,95 s) y AIXÒ! (1,15 s): slam desde grande con rebote.
  var he = hang(text(c, 'HE FET', BLACK, 270, PAPER, [64, 1010]));
  keys(he, 'ADBE Scale', [0.95, 0.95 + 5 * F, 0.95 + 8 * F], [[240, 240, 100], [94, 94, 100], [100, 100, 100]]);
  tr(he, 'ADBE Opacity').setValuesAtTimes([0.95, 0.95 + 3 * F], [0, 100]);
  var aixo = hang(text(c, 'AIXÒ!', BLACK, 330, ACC, [54, 1330]));
  tr(aixo, 'ADBE Rotate Z').setValue(-4);
  keys(aixo, 'ADBE Scale', [1.15, 1.15 + 5 * F, 1.15 + 9 * F], [[300, 300, 100], [93, 93, 100], [100, 100, 100]]);
  tr(aixo, 'ADBE Opacity').setValuesAtTimes([1.15, 1.15 + 3 * F], [0, 100]);
  // Sacudida al caer AIXÒ!.
  tr(rig, 'ADBE Position').setValuesAtTimes([1.2, 1.2 + 2 * F, 1.2 + 4 * F, 1.2 + 6 * F, 1.2 + 8 * F],
    [[W / 2, H / 2], [W / 2 - 18, H / 2 + 14], [W / 2 + 16, H / 2 - 11], [W / 2 - 8, H / 2 + 6], [W / 2, H / 2]]);

  // --- Etiqueta del episodio (1,5 s).
  var label = 'EP. ' + EPISODI + ' · ' + PROJECTE.toUpperCase();
  var tagW = label.length * 32 + 70;  // Plex Mono 42 px + tracking 120 ≈ 32 px por carácter
  var tagBox = hang(shapeLayer(c, 'Etiqueta', [76 + tagW / 2, 1520])[0]);
  var tv = tagBox.property('ADBE Root Vectors Group').property(1).property('ADBE Vectors Group');
  tv.addProperty('ADBE Vector Shape - Rect').property('ADBE Vector Rect Size').setValue([tagW, 78]);
  fill(tv, PAPER);
  var tag = hang(text(c, label, MONO, 42, INK, [106, 1535], 120));
  var tagBase = tr(tagBox, 'ADBE Position').value, tagTxt = tr(tag, 'ADBE Position').value;
  keys(tagBox, 'ADBE Position', [1.5, 1.5 + 8 * F], [[tagBase[0] - 80, tagBase[1]], tagBase]);
  keys(tag, 'ADBE Position', [1.5, 1.5 + 8 * F], [[tagTxt[0] - 80, tagTxt[1]], tagTxt]);
  tr(tagBox, 'ADBE Opacity').setValuesAtTimes([1.5, 1.5 + 4 * F], [0, 100]);
  tr(tag, 'ADBE Opacity').setValuesAtTimes([1.5, 1.5 + 4 * F], [0, 100]);

  // --- Firma ipaud.dev, pequeña abajo en gris (aparece a 0,2 s y se queda).
  var sig = c.layers.addText('ipaud.dev');
  var sp = sig.property('ADBE Text Properties').property('ADBE Text Document'), sd = sp.value;
  sd.resetCharStyle();
  sd.font = MONO; sd.fontSize = 36; sd.fillColor = PAPER; sd.applyFill = true; sd.applyStroke = false;
  sd.justification = ParagraphJustification.CENTER_JUSTIFY; sd.tracking = 80;
  sp.setValue(sd);
  tr(sig, 'ADBE Position').setValue([W / 2, 1850]);
  tr(sig, 'ADBE Opacity').setValuesAtTimes([0.2, 0.2 + 9 * F], [0, 55]);

  // --- Cortinilla del color de acento (2,35 s) que da paso al episodio.
  var wipe = c.layers.addSolid(ACC, 'Cortineta', W, H, 1);
  tr(wipe, 'ADBE Position').setValuesAtTimes([2.35, 2.35 + 10 * F], [[W / 2, H * 1.5 + 20], [W / 2, H / 2]]);
  easeOut(tr(wipe, 'ADBE Position'), 85);

  bg.moveToEnd();
  c.openInViewer();
  app.endUndoGroup();
  return 'Intro creada: ' + label;
})();
