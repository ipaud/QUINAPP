// Muntatge: crea els 12 plans i la comp REEL01_QUINAPP (intro de la sèrie + plans en ordre).
// Durades provisionals (s); quan arribi la veu en off s'ajusten aquí a cada frase.
var SHOTS = [
  [shot01, 2.5], [shot02, 4.0], [shot03, 2.5], [shot04, 4.0], [shot05, 7.0], [shot06, 3.0],
  [shot07, 7.0], [shot08, 10.0], [shot09, 3.0], [shot10, 5.0], [shot11, 4.5], [shot12, 5.0]
];

(function () {
  app.beginUndoGroup('Reel 01 QuinApp');
  var built = [], total = 0, errors = [];
  for (var i = 0; i < SHOTS.length; i++) {
    try { built.push(SHOTS[i][0](SHOTS[i][1])); } catch (e) { errors.push('pla ' + (i + 1) + ' [' + STEP + ']: ' + e); built.push(null); }
    total += SHOTS[i][1];
  }
  var intro = findItem('INTRO_HE_FET_AIXO');
  var start = intro ? intro.duration : 0;
  var old = findItem('REEL01_QUINAPP');
  if (old) old.remove();
  var m = app.project.items.addComp('REEL01_QUINAPP', W, H, 1, start + total, FPS);
  var t = start;
  for (var k = 0; k < built.length; k++) {
    if (built[k]) { var l = m.layers.add(built[k]); l.startTime = t; }
    t += SHOTS[k][1];
  }
  if (intro) { var il = m.layers.add(intro); il.startTime = 0; il.moveToEnd(); il.moveToBeginning(); }
  // Errors visibles a la comp (no hi ha consola): una capa de text vermella.
  if (errors.length) { var el_ = m.layers.addText(errors.join('\r')); var dd = el_.property('ADBE Text Properties').property('ADBE Text Document'), dv = dd.value; dv.fontSize = 24; dv.justification = CENTER; dv.fillColor = [1, 0.2, 0.2]; dd.setValue(dv); tr(el_, 'ADBE Position').setValue([540, 300]); el_.name = 'ERRORS'; }
  m.openInViewer();
  app.endUndoGroup();
  return 'Reel: ' + m.duration.toFixed(1) + ' s' + (errors.length ? ' · ERRORS: ' + errors.join(' | ') : '');
})();
