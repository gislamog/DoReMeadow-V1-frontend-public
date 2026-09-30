// Step, Skip, or Jump?: two notes on one staff. The first note appears, then a
// second above or below it; they pulse (and sound) in turn until the player
// says how far apart they are:
//   Step  next staff position (line -> neighbouring space, or space -> line)
//   Skip  past one position (line -> line, space -> space)
//   Jump  farther than a skip
// A round is ROUND questions. Note range and speed come from the game settings.
import { play, unlock, setSpeakOnPlay } from './audio.js?v=7';
import { getNote } from './notes.js';
import { getGameSettings, DEFAULT_GAME_SETTINGS } from './game-settings.js?v=3';
import { getBestScore, recordScore } from './progress.js?v=2';

var GAME_ID = 'step-skip-jump';
var SVG_NS = 'http://www.w3.org/2000/svg';

var W = 1000;             // viewBox width
var G = 40;               // staff line gap (viewBox units)
var HALF = G / 2;
var STAFF_LEFT = 30;
var STAFF_RIGHT = W - 30;
var STAFF_TOP = G * 2.2;  // top line; room above for the clef and high notes
var STAFF_BOTTOM = STAFF_TOP + G * 4;
var H = STAFF_BOTTOM + G * 2.4;
var NOTE_X = [440, 660];  // first note, second note
var LANE_PAD = G * 1.6;   // highlight strips reach this far past the notes

var ROUND = 10;
var POINTS = 10;
// Every delay is multiplied by this (game settings speed).
var PACE = { slow: 1.35, normal: 1, fast: 0.7 };
var PULSE_GAP_S = 0.75;   // first note pulse -> second note pulse
var CYCLE_S = 2.8;        // the pulse pair repeats this often
var CHEER_S = 1.0;        // a right answer's word floats up, then the next question
// The word for a right answer, by how many wrong tries came first.
var CHEER_WORDS = ['Perfect!', 'Great!', 'Good!'];
var KINDS = ['step', 'skip', 'jump'];
var KIND_LABEL = { step: 'Step', skip: 'Skip', jump: 'Jump' };
// The "What is a Step, Skip, or a Jump?" panel: definition + example per kind.
// Examples are treble staff positions (0 = bottom line E4), all from G (2nd line):
// G -> A, G -> B, G -> C (3rd space; above the game's note range, so by position).
var HELP = [
  { kind: 'step', text: 'Move from a line to the next space, or from a space to the next line. You can step up or down.', p: [2, 3], letters: ['G', 'A'] },
  { kind: 'skip', text: 'Move from one line to the next line, or from one space to the next space. You can skip up or down.', p: [2, 4], letters: ['G', 'B'] },
  { kind: 'jump', text: 'Move farther than a skip, up or down.', p: [2, 5], letters: ['G', 'C'] }
];
var HELP_TITLE = 'What is a Step, Skip, or a Jump?';

// After a wrong pick: a question about the choice they made (never the answer),
// worded for where the first note is. p: its staff position (even = a line).
function wrongHint(kind, p) {
  var onLine = ((p % 2) + 2) % 2 === 0;
  var ask = kind === 'step'
    ? (onLine ? 'Does the note move from a line to the space right next to it?'
              : 'Does the note move from a space to the line right next to it?')
    : kind === 'skip'
      ? (onLine ? 'Does the note move from one line to the next line?'
                : 'Does the note move from one space to the next space?')
      : 'Does the note move farther than a step or skip?';
  return 'Not quite. ' + ask;
}
var HELP_X = [185, 355];  // example notes in the mini staff (viewBox x); room for the see-through notes between
var HELP_W = 400;         // mini staff: the left end of the big staff's coordinates

function el(name, attrs) {
  var node = document.createElementNS(SVG_NS, name);
  Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
  return node;
}

// Staff position: half-steps above the bottom line. Treble bottom line is E4,
// bass bottom line is G2 (so C3 is the 2nd space).
function position(noteId) {
  var note = getNote(noteId);
  return note.clef === 'bass' ? note.stepsFromC + 3 : note.stepsFromC - 2;
}

function positionY(p) {
  return STAFF_BOTTOM - p * HALF;
}

function kindFor(distance) {
  return distance === 1 ? 'step' : distance === 2 ? 'skip' : 'jump';
}

// Every ordered pair of notes in the chosen range, sorted by answer, so each
// question can pick an answer first (all three turn up evenly) and then a pair.
function buildPairs(settings) {
  var clefs = ['treble', 'bass'].filter(function (clef) { return settings[clef].length >= 2; });
  var letters = { treble: settings.treble, bass: settings.bass };
  if (!clefs.length) {
    clefs = ['treble'];
    letters.treble = DEFAULT_GAME_SETTINGS.treble;
  }
  var pairs = { step: [], skip: [], jump: [] };
  clefs.forEach(function (clef) {
    var ids = letters[clef].map(function (l) { return clef + '_' + l.toLowerCase(); });
    ids.forEach(function (a) {
      ids.forEach(function (b) {
        if (a === b) return;
        pairs[kindFor(Math.abs(position(a) - position(b)))].push([a, b]);
      });
    });
  });
  return pairs;
}

// Button pictures (assets/games/step-skip-jump/<kind>.jpg): a hop over 2, 3 or
// 4 stones. The picture is drawn by CSS on .ssj-choice-art.
function choiceHtml(kind) {
  return '<button type="button" class="ssj-choice is-' + kind + '" data-ssj-kind="' + kind + '" disabled>' +
    '<span class="ssj-choice-art" aria-hidden="true"></span>' +
    '<span class="ssj-choice-label">' + KIND_LABEL[kind] + '</span>' +
  '</button>';
}

// Like staff.js snapTrebleClef: centre the glyph's box on the G line.
// centerY overrides that (the help panel centres it on the staff instead).
function snapTrebleClef(clef, centerY) {
  try {
    var box = clef.getBBox();
    if (!box || !box.height) return;
    var gY = typeof centerY === 'number' ? centerY : STAFF_TOP + 3 * G;
    var y = parseFloat(clef.getAttribute('y')) || 0;
    clef.setAttribute('y', (y + gY - (box.y + box.height * 0.5)).toFixed(1));
  } catch (err) {}
}

// Help panel clefs: centred top-to-bottom on the staff, so the clef sticks
// out equally above and below. getBBox gives the font's box, not the drawn
// glyph, and that gap differs per font; canvas measureText gives the glyph's
// real ink above/below the baseline in whichever font the browser picked.
var inkCtx = null;
function snapHelpClefs(root) {
  var mid = STAFF_TOP + 2 * G;
  Array.prototype.forEach.call(root.querySelectorAll('.ssj-clef-treble'), function (clef) {
    try {
      if (!inkCtx) inkCtx = document.createElement('canvas').getContext('2d');
      var size = parseFloat(clef.getAttribute('font-size'));
      inkCtx.font = size + 'px ' + getComputedStyle(clef).fontFamily;
      var m = inkCtx.measureText(clef.textContent);
      var up = m.actualBoundingBoxAscent;
      var down = m.actualBoundingBoxDescent;
      if (up > 0 && down >= 0) {
        // Ink spans baseline-up .. baseline+down; put its middle on the middle line.
        clef.setAttribute('y', (mid + (up - down) / 2).toFixed(1));
        return;
      }
    } catch (err) {}
    snapTrebleClef(clef, mid);  // no ink metrics: centre the font's box instead
  });
}

function clefSvg(clef) {
  var g = el('g', { class: 'ssj-clef' });
  if (clef === 'treble') {
    var size = Math.round(G * 5.1);
    var text = el('text', { x: STAFF_LEFT + 6, y: (STAFF_TOP + 3 * G + size * 0.35).toFixed(1), 'font-size': size, class: 'ssj-clef-treble' });
    text.textContent = '𝄞';
    g.appendChild(text);
    return g;
  }
  // Bass (F) clef in staff units, as in seal-chase.js: a curl from the F line
  // (2nd line from the top) with a dot either side of it.
  var n = function (v) { return (v * G).toFixed(1); };
  var bass = el('g', { class: 'ssj-clef-bass', transform: 'translate(' + (STAFF_LEFT + 16) + ' ' + (STAFF_TOP + G) + ')' });
  bass.appendChild(el('path', {
    d: 'M' + n(0.12) + ' ' + n(0) +
       ' C' + n(0.05) + ' ' + n(-1.05) + ' ' + n(2.0) + ' ' + n(-1.3) + ' ' + n(2.1) + ' ' + n(-0.15) +
       ' C' + n(2.2) + ' ' + n(1.1) + ' ' + n(1.1) + ' ' + n(2.2) + ' ' + n(-0.15) + ' ' + n(2.9)
  }));
  bass.appendChild(el('circle', { class: 'ssj-clef-blob', cx: n(0.34), cy: n(0.02), r: n(0.3) }));
  bass.appendChild(el('circle', { class: 'ssj-clef-blob', cx: n(2.62), cy: n(-0.48), r: n(0.16) }));
  bass.appendChild(el('circle', { class: 'ssj-clef-blob', cx: n(2.62), cy: n(0.48), r: n(0.16) }));
  g.appendChild(bass);
  return g;
}

// Ledger lines for a note below or above the staff (e.g. middle C).
function addLedgers(g, p) {
  for (var lp = -2; lp >= p; lp -= 2) g.appendChild(el('line', { class: 'ssj-ledger', x1: -G * 1.1, x2: G * 1.1, y1: (p - lp) * HALF, y2: (p - lp) * HALF }));
  for (var hp = 10; hp <= p; hp += 2) g.appendChild(el('line', { class: 'ssj-ledger', x1: -G * 1.1, x2: G * 1.1, y1: (p - hp) * HALF, y2: (p - hp) * HALF }));
}

// A see-through note head at staff position p: shows a position in between.
function ghostSvg(p, x) {
  var g = el('g', { class: 'ssj-ghost', transform: 'translate(' + x.toFixed(1) + ' ' + positionY(p) + ')' });
  addLedgers(g, p);
  g.appendChild(el('ellipse', { class: 'ssj-ghost-head', rx: G * 0.62, ry: G * 0.45, transform: 'rotate(-20)' }));
  return g;
}

// A note at staff position p (optionally with its letter on the head).
function noteAtSvg(p, x, letter) {
  var g = el('g', { class: 'ssj-note', transform: 'translate(' + x + ' ' + positionY(p) + ')' });
  g.appendChild(el('circle', { class: 'ssj-halo', r: G * 1.35 }));
  g.appendChild(el('circle', { class: 'ssj-halo-ring', r: G * 0.95 }));
  addLedgers(g, p);
  var head = el('g', { class: 'ssj-head' });
  head.appendChild(el('ellipse', { class: 'ssj-head-fill', rx: G * 0.66, ry: G * 0.48, transform: 'rotate(-20)' }));
  if (letter) {
    var label = el('text', { class: 'ssj-letter', 'text-anchor': 'middle', 'dominant-baseline': 'central', y: 1 });
    label.textContent = letter;
    head.appendChild(label);
  }
  g.appendChild(head);
  return g;
}

function noteSvg(noteId, x, showLetter) {
  var g = noteAtSvg(position(noteId), x, showLetter ? getNote(noteId).letter : null);
  g.setAttribute('data-note', noteId);
  return g;
}

// A small treble staff with two notes and a dashed hop from the first to the
// second: it rises over the gap and lands on top of the second note, with the
// arrowhead pointing down and to the right (south-east).
function helpStaffSvg(p) {
  var y1 = positionY(p[0]);
  var y2 = positionY(p[1]);
  var peakY = Math.min(y1, y2) - G * 2.1;
  // The same box for all three examples, so the staffs line up: room above
  // for the arc and the clef's top, and below for the clef's tail.
  var top = STAFF_TOP - G * 1.4;
  var bottom = STAFF_BOTTOM + G * 1.3;
  var svg = el('svg', { class: 'ssj-help-staff', viewBox: '0 ' + top.toFixed(1) + ' ' + HELP_W + ' ' + (bottom - top).toFixed(1), 'aria-hidden': 'true' });
  for (var i = 0; i < 5; i += 1) {
    var y = STAFF_TOP + i * G;
    svg.appendChild(el('line', { class: 'ssj-line', x1: STAFF_LEFT, x2: HELP_W - 10, y1: y, y2: y }));
  }
  svg.appendChild(clefSvg('treble'));

  // Arc: starts just above the first head, lands at the upper-left of the second.
  var sx = HELP_X[0] + G * 0.15;
  var sy = y1 - G * 0.75;
  var tip = { x: HELP_X[1] - G * 0.45, y: y2 - G * 0.62 };
  var c1 = { x: sx + G * 0.2, y: peakY };
  var c2 = { x: tip.x - G * 0.7, y: peakY };
  // Arrowhead along the arc's final direction (from c2 to the tip: down-right).
  var dx = tip.x - c2.x;
  var dy = tip.y - c2.y;
  var len = Math.sqrt(dx * dx + dy * dy);
  var ux = dx / len;
  var uy = dy / len;
  var headL = G * 0.62;
  var headW = G * 0.56;
  var baseX = tip.x - ux * headL;
  var baseY = tip.y - uy * headL;
  var f = function (v) { return v.toFixed(1); };
  svg.appendChild(el('path', {
    class: 'ssj-help-arrow',
    // Stop the dashes inside the arrowhead so they don't poke past it.
    d: 'M' + f(sx) + ' ' + f(sy) + ' C' + f(c1.x) + ' ' + f(c1.y) + ' ' + f(c2.x) + ' ' + f(c2.y) + ' ' +
      f(baseX + ux * headL * 0.3) + ' ' + f(baseY + uy * headL * 0.3)
  }));
  svg.appendChild(el('path', {
    class: 'ssj-help-arrowhead',
    d: 'M' + f(tip.x) + ' ' + f(tip.y) +
      ' L' + f(baseX - uy * headW / 2) + ' ' + f(baseY + ux * headW / 2) +
      ' L' + f(baseX + uy * headW / 2) + ' ' + f(baseY - ux * headW / 2) + ' Z'
  }));
  // See-through notes on the positions in between, as after a wrong answer
  // (none for a Step: nothing sits between).
  var steps = Math.abs(p[1] - p[0]);
  var dir = p[1] > p[0] ? 1 : -1;
  for (var k = 1; k < steps; k += 1) {
    svg.appendChild(ghostSvg(p[0] + dir * k, HELP_X[0] + (HELP_X[1] - HELP_X[0]) * k / steps));
  }
  p.forEach(function (pos, n) { svg.appendChild(noteAtSvg(pos, HELP_X[n], null)); });
  return svg;
}

function helpHtml() {
  return '<div class="ssj-help-backdrop" data-ssj-help-close></div>' +
    '<div class="ssj-help-card" role="dialog" aria-modal="true" aria-labelledby="ssj-help-title">' +
      '<button type="button" class="ssj-help-close" data-ssj-help-close aria-label="Close">' +
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>' +
      '</button>' +
      '<h2 id="ssj-help-title">' + HELP_TITLE + '</h2>' +
      '<div class="ssj-help-panels">' +
        HELP.map(function (h) {
          return '<section class="ssj-help-panel is-' + h.kind + '">' +
            '<h3>' + KIND_LABEL[h.kind] + '</h3>' +
            '<p>' + h.text + '</p>' +
            '<span class="ssj-help-chip">' + h.letters[0] + ' &rarr; ' + h.letters[1] + '</span>' +
            '<div class="ssj-help-staff-host" data-ssj-help-staff="' + h.kind + '"></div>' +
          '</section>';
        }).join('') +
      '</div>' +
      '<button type="button" class="game-overlay-primary ssj-help-ok" data-ssj-help-close>Got it!</button>' +
    '</div>';
}

function replayClass(node, className) {
  node.classList.remove(className);
  void node.getBoundingClientRect();
  node.classList.add(className);
}

// opts.skipIntro: skip the opening help and start the first question (game.js sets it once seen).
export function startStepSkipJump(stage, opts) {
  var settings = getGameSettings();
  var pace = PACE[settings.speed] || PACE.normal;
  var pairs = buildPairs(settings);
  var kinds = KINDS.filter(function (k) { return pairs[k].length; });

  var field = stage.querySelector('[data-game-field]');
  var pianoHost = stage.querySelector('[data-game-piano]');
  var heartsEl = stage.querySelector('[data-game-hearts]');
  var scoreEl = stage.querySelector('[data-game-score]');
  var overlay = stage.querySelector('[data-game-overlay]');
  var overlayArt = stage.querySelector('[data-game-overlay-art]');
  var overlayTitle = stage.querySelector('[data-game-overlay-title]');
  var overlayText = stage.querySelector('[data-game-overlay-text]');
  var overlayGo = stage.querySelector('[data-game-overlay-go]');
  var overlayGoLabel = stage.querySelector('[data-game-overlay-go-label]') || overlayGo;

  // --- HUD: no hearts here; show the question count and best score instead ---
  heartsEl.hidden = true;
  var scorePill = scoreEl.closest('.game-score');
  var countPill = document.createElement('span');
  countPill.className = 'game-score ssj-count';
  countPill.innerHTML = 'Question <strong>1</strong>';
  var bestPill = document.createElement('span');
  bestPill.className = 'game-score ssj-best';
  bestPill.innerHTML = 'Best <strong>0</strong>';
  scorePill.parentNode.insertBefore(countPill, scorePill);
  scorePill.parentNode.appendChild(bestPill);
  var countEl = countPill.querySelector('strong');
  var bestEl = bestPill.querySelector('strong');

  // --- Scene: a card with the staff, a message line and the three answers ---
  if (pianoHost) pianoHost.innerHTML = '';
  field.innerHTML =
    '<div class="ssj-card">' +
      '<div class="ssj-staff"></div>' +
      '<p class="ssj-message" aria-live="polite"></p>' +
      '<div class="ssj-choices" role="group" aria-label="How far apart are the notes?">' +
        KINDS.map(choiceHtml).join('') +
      '</div>' +
    '</div>' +
    // A soft "Perfect!" / "Great!" / "Good!" that floats up the middle of the screen after a right answer.
    '<div class="ssj-cheer" role="status" hidden></div>';
  var staffHost = field.querySelector('.ssj-staff');
  var messageEl = field.querySelector('.ssj-message');
  var cheerEl = field.querySelector('.ssj-cheer');
  var choiceEls = {};
  Array.prototype.forEach.call(field.querySelectorAll('[data-ssj-kind]'), function (btn) {
    choiceEls[btn.getAttribute('data-ssj-kind')] = btn;
  });

  var svg = el('svg', { class: 'ssj-svg', viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': 'Staff with two notes' });
  var lanes = el('g', { class: 'ssj-lanes' });
  svg.appendChild(lanes);
  var lines = el('g', { class: 'ssj-lines' });
  for (var i = 0; i < 5; i += 1) {
    var ly = STAFF_TOP + i * G;
    lines.appendChild(el('line', { class: 'ssj-line', x1: STAFF_LEFT, x2: STAFF_RIGHT, y1: ly, y2: ly }));
  }
  svg.appendChild(lines);
  var clefHolder = el('g');
  svg.appendChild(clefHolder);
  // See-through notes on the positions between the two notes (after a wrong answer).
  var ghostLayer = el('g', { class: 'ssj-ghosts' });
  svg.appendChild(ghostLayer);
  var notesLayer = el('g', { class: 'ssj-notes' });
  svg.appendChild(notesLayer);
  var fxLayer = el('g', { class: 'ssj-fx' });
  svg.appendChild(fxLayer);
  staffHost.appendChild(svg);

  var shownClef = null;
  function setClef(clef) {
    if (clef === shownClef) return;
    shownClef = clef;
    clefHolder.innerHTML = '';
    var g = clefSvg(clef);
    clefHolder.appendChild(g);
    var treble = g.querySelector('.ssj-clef-treble');
    if (treble) snapTrebleClef(treble);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      var treble = clefHolder.querySelector('.ssj-clef-treble');
      if (treble) snapTrebleClef(treble);
      if (!help.hidden) snapHelpClefs(help);
    }).catch(function () {});
  }

  if (overlayArt) {
    overlayArt.src = 'assets/games/step-skip-jump.png';
    overlayArt.classList.add('is-wide');
  }

  // --- Help: a "?" button and the "What is a Step, Skip, or a Jump?" panel ---
  var helpBtn = document.createElement('button');
  helpBtn.type = 'button';
  helpBtn.className = 'ssj-help-btn';
  helpBtn.setAttribute('aria-label', HELP_TITLE);
  helpBtn.title = HELP_TITLE;
  helpBtn.innerHTML = '<span aria-hidden="true">?</span>';
  stage.appendChild(helpBtn);
  var help = document.createElement('div');
  help.className = 'ssj-help game-modal';  // .game-modal.is-open blocks game.js "press any key"
  help.hidden = true;
  help.innerHTML = helpHtml();
  stage.appendChild(help);
  var helpCard = help.querySelector('.ssj-help-card');
  var helpOk = help.querySelector('.ssj-help-ok');
  HELP.forEach(function (h) {
    help.querySelector('[data-ssj-help-staff="' + h.kind + '"]').appendChild(helpStaffSvg(h.p));
  });
  var helpAfterClose = null;
  var helpPaused = false;   // the help panel paused the round (resume on close)
  var helpAnim = null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Transform that shrinks the card onto the "?" button.
  function towardButton() {
    var card = helpCard.getBoundingClientRect();
    var btn = helpBtn.getBoundingClientRect();
    var dx = (btn.left + btn.width / 2) - (card.left + card.width / 2);
    var dy = (btn.top + btn.height / 2) - (card.top + card.height / 2);
    var s = Math.max(0.04, btn.width / card.width);
    return 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
  }

  function openHelp(fromButton, then) {
    if (!help.hidden) return;
    // The "?" button is this game's pause: freeze the round (no Paused popup)
    // and carry on when the help closes.
    helpPaused = phase === 'playing';
    if (helpPaused) phase = 'paused';
    helpAfterClose = then || null;
    help.hidden = false;
    help.classList.add('is-open');
    // Snap the clefs now that they're laid out (getBBox needs them visible).
    snapHelpClefs(help);
    if (helpAnim) helpAnim.cancel();
    if (!reduceMotion && helpCard.animate) {
      helpAnim = helpCard.animate(
        fromButton
          ? [{ transform: towardButton(), opacity: 0.4 }, { transform: 'none', opacity: 1 }]
          : [{ transform: 'scale(0.9)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: fromButton ? 380 : 260, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
    }
    helpOk.focus();
  }

  // Shrink into the "?" button, then hide; the button gives a little bounce.
  function closeHelp() {
    if (help.hidden || !help.classList.contains('is-open')) return;
    help.classList.remove('is-open');
    function done() {
      helpAnim = null;
      help.hidden = true;
      replayClass(helpBtn, 'is-landed');
      if (helpPaused && phase === 'paused' && overlay.hidden) resume();
      helpPaused = false;
      var then = helpAfterClose;
      helpAfterClose = null;
      if (then) then();
      else if (overlay.hidden) helpBtn.focus();
      else overlayGo.focus();
    }
    if (reduceMotion || !helpCard.animate) {
      done();
      return;
    }
    if (helpAnim) helpAnim.cancel();
    helpAnim = helpCard.animate(
      [{ transform: 'none', opacity: 1 }, { transform: towardButton(), opacity: 0.35 }],
      { duration: 480, easing: 'cubic-bezier(0.55, 0, 0.75, 0.2)' });
    helpAnim.onfinish = done;
  }

  function onHelpClick(event) {
    if (event.target.closest('[data-ssj-help-close]')) closeHelp();
  }
  function onHelpBtn() {
    openHelp(true);
  }
  help.addEventListener('click', onHelpClick);
  helpBtn.addEventListener('click', onHelpBtn);

  // --- State ---
  var phase = 'ready';      // ready | playing | paused | over
  var score = 0;
  var right = 0;
  var asked = 0;
  var q = null;             // current question
  var lastPair = '';
  var clock = 0;            // seconds; only runs while playing, so pausing freezes every timer
  var timers = [];
  var raf = 0;
  var lastTime = 0;

  function after(seconds, fn) {
    timers.push({ at: clock + seconds * pace, fn: fn });
  }

  function renderStats() {
    scoreEl.textContent = String(score);
    countEl.textContent = Math.min(asked, ROUND) + ' / ' + ROUND;
    bestEl.textContent = String(Math.max(getBestScore(GAME_ID), score));
  }

  function setChoicesEnabled(on) {
    KINDS.forEach(function (k) { choiceEls[k].disabled = !on || !pairs[k]; });
  }

  function clearChoiceMarks() {
    KINDS.forEach(function (k) { choiceEls[k].classList.remove('is-right', 'is-wrong'); });
  }

  function pickPair() {
    var pair = null;
    for (var tries = 0; tries < 6; tries += 1) {
      var kind = kinds[Math.floor(Math.random() * kinds.length)];
      var list = pairs[kind];
      pair = list[Math.floor(Math.random() * list.length)];
      if (pair.join() !== lastPair) break;
    }
    lastPair = pair.join();
    return pair;
  }

  // --- A question ---
  function nextQuestion() {
    if (asked >= ROUND) {
      roundOver();
      return;
    }
    asked += 1;
    renderStats();
    var pair = pickPair();
    var p1 = position(pair[0]);
    var p2 = position(pair[1]);
    q = {
      ids: pair,
      p: [p1, p2],
      kind: kindFor(Math.abs(p1 - p2)),
      token: {},            // timers from an old question check this and stop
      nodes: [],
      heard: [false, false], // each note sounds on its first pulse only
      revealed: false,
      misses: 0,            // wrong tries: no points after one, but they can try again
      pathShown: false,
      answered: false
    };
    lanes.innerHTML = '';
    ghostLayer.innerHTML = '';
    notesLayer.innerHTML = '';
    fxLayer.innerHTML = '';
    messageEl.textContent = '';
    messageEl.className = 'ssj-message';
    cheerEl.hidden = true;
    clearChoiceMarks();
    setChoicesEnabled(false);
    setClef(getNote(pair[0]).clef);
    q.nodes = pair.map(function (id, n) {
      var node = noteSvg(id, NOTE_X[n], settings.showLetters);
      if (n === 1) node.classList.add('is-hidden');
      notesLayer.appendChild(node);
      return node;
    });
    replayClass(q.nodes[0], 'is-entering');
    var token = q.token;
    after(0.45, function () { pulseLoop(token); });
  }

  function pulse(n) {
    var node = q.nodes[n];
    if (n === 1 && !q.revealed) {
      q.revealed = true;
      node.classList.remove('is-hidden');
      replayClass(node, 'is-entering');
      setChoicesEnabled(true);
    }
    replayClass(node, 'is-pulse');
    // Sound on the first pulse only; after that the pulse is visual.
    if (!q.heard[n]) {
      q.heard[n] = true;
      play(q.ids[n]);
    }
  }

  // First note, then second note; repeats until answered.
  function pulseLoop(token) {
    if (!q || q.token !== token || q.answered) return;
    pulse(0);
    after(PULSE_GAP_S, function () {
      if (q && q.token === token && !q.answered) pulse(1);
    });
    after(CYCLE_S, function () { pulseLoop(token); });
  }

  function popText(x, y, text, extraClass) {
    var t = el('text', { class: 'ssj-pop' + (extraClass ? ' ' + extraClass : ''), x: x, y: y, 'text-anchor': 'middle' });
    t.textContent = text;
    fxLayer.appendChild(t);
    window.setTimeout(function () { t.remove(); }, 900);
  }

  // One strip per staff position from the first note to the second, lit one
  // at a time, with a numbered see-through note on each position in between
  // (stepping from the first note toward the second), so the notes in
  // between can be counted.
  function showPath() {
    var from = q.p[0];
    var dir = q.p[1] > from ? 1 : -1;
    var steps = Math.abs(q.p[1] - from);
    var x1 = NOTE_X[0] - LANE_PAD;
    var x2 = NOTE_X[1] + LANE_PAD;
    var token = q.token;
    for (var k = 0; k <= steps; k += 1) {
      (function (k) {
        after(0.2 + k * 0.32, function () {
          if (!q || q.token !== token) return;
          var p = from + dir * k;
          var isLine = ((p % 2) + 2) % 2 === 0;
          var h = isLine ? HALF * 0.9 : G - 4;
          var cls = 'ssj-lane' + (k === 0 || k === steps ? ' is-end' : ' is-between');
          lanes.appendChild(el('rect', { class: cls, x: x1, width: x2 - x1, y: (positionY(p) - h / 2).toFixed(1), height: h.toFixed(1), rx: (h / 2).toFixed(1) }));
          // Only the missing notes in between get a see-through note and a
          // number (1, 2, ...), so a Step shows none.
          if (k > 0 && k < steps) {
            ghostLayer.appendChild(ghostSvg(p, NOTE_X[0] + (NOTE_X[1] - NOTE_X[0]) * k / steps));
            var num = el('text', { class: 'ssj-lane-num', x: x2 + G * 0.9, y: positionY(p), 'text-anchor': 'middle', 'dominant-baseline': 'central' });
            num.textContent = String(k);
            lanes.appendChild(num);
          }
        });
      })(k);
    }
    return 0.2 + steps * 0.32;
  }

  function answer(kind) {
    if (phase !== 'playing' || !q || !q.revealed || q.answered) return;
    if (choiceEls[kind].classList.contains('is-wrong')) return;  // already ruled out
    if (kind === q.kind) {
      q.answered = true;
      setChoicesEnabled(false);
      // Points only for getting it on the first try.
      if (!q.misses) {
        score += POINTS;
        right += 1;
        renderStats();
        popText((NOTE_X[0] + NOTE_X[1]) / 2, positionY(Math.max(q.p[0], q.p[1])) - G * 1.6, '+' + POINTS);
      }
      choiceEls[kind].classList.add('is-right');
      q.nodes.forEach(function (node) { node.classList.add('is-correct'); });
      messageEl.textContent = '';
      messageEl.className = 'ssj-message';
      cheerEl.textContent = CHEER_WORDS[Math.min(q.misses, CHEER_WORDS.length - 1)];
      cheerEl.hidden = false;
      replayClass(cheerEl, 'is-showing');
      after(CHEER_S, nextQuestion);
    } else {
      // No answer given away: rule this choice out, show the positions in
      // between, and let them try again. The message stays until they do.
      q.misses += 1;
      choiceEls[kind].classList.add('is-wrong');
      choiceEls[kind].disabled = true;
      q.nodes.forEach(function (node) { node.classList.add('is-shown'); });
      messageEl.textContent = wrongHint(kind, q.p[0]);
      messageEl.className = 'ssj-message is-wrong';
      if (!q.pathShown) {
        q.pathShown = true;
        showPath();
      }
    }
  }

  // --- Loop: runs the timers; frozen while paused or between rounds ---
  function tick(time) {
    raf = window.requestAnimationFrame(tick);
    var dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0;
    lastTime = time;
    if (phase !== 'playing') return;
    clock += dt;
    var due = timers.filter(function (t) { return t.at <= clock; });
    if (!due.length) return;
    timers = timers.filter(function (t) { return t.at > clock; });
    due.sort(function (a, b) { return a.at - b.at; }).forEach(function (t) { t.fn(); });
  }

  // This game has no popup (the shared .game-overlay stays hidden): it starts
  // when the opening help closes, pauses silently, and shows the round's result
  // with a Play Again button in the card's message line.
  function begin() {
    unlock();
    timers = [];
    clock = 0;
    score = 0;
    right = 0;
    asked = 0;
    q = null;
    renderStats();
    phase = 'playing';
    nextQuestion();
  }

  // Settings open / tab hidden: freeze the round; resume() carries on.
  function pause() {
    if (phase !== 'playing') return;
    phase = 'paused';
  }

  function resume() {
    if (phase !== 'paused' || !help.hidden) return;
    lastTime = 0;
    phase = 'playing';
  }

  function roundOver() {
    phase = 'over';
    q = null;
    setChoicesEnabled(false);
    var best = getBestScore(GAME_ID);
    var isBest = recordScore(GAME_ID, score) && score > 0;
    renderStats();
    messageEl.className = 'ssj-message is-done';
    messageEl.innerHTML = '';
    var result = document.createElement('span');
    result.className = 'ssj-result';
    result.textContent = (isBest ? 'New best! ' : 'Round complete! ') +
      'You got ' + right + ' of ' + ROUND + ' right' + (isBest ? '.' : ' (best: ' + Math.max(best, score) + ').');
    var again = document.createElement('button');
    again.type = 'button';
    again.className = 'game-overlay-primary ssj-again';
    again.setAttribute('data-ssj-again', '');
    again.textContent = 'Play Again';
    messageEl.appendChild(result);
    messageEl.appendChild(again);
    again.focus();
  }

  // One listener on the whole stage: answer buttons, and Play Again.
  function onChoice(event) {
    if (event.target.closest('[data-ssj-again]')) {
      begin();
      return;
    }
    var btn = event.target.closest('[data-ssj-kind]');
    if (btn) answer(btn.getAttribute('data-ssj-kind'));
  }

  function onSettings(event) {
    if (event.detail && !event.detail.open) resume();
  }

  function onKey(event) {
    if (!help.hidden) {
      if (event.key === 'Escape') closeHelp();
      return;
    }
    if (event.key === 'Escape' && phase === 'playing') {
      openHelp(true);
      return;
    }
    if (phase !== 'playing' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    var n = ['1', '2', '3'].indexOf(event.key);
    if (n !== -1) answer(KINDS[n]);
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') pause();
    else resume();
  }

  overlay.hidden = true;
  stage.addEventListener('click', onChoice);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('pogo:settings', onSettings);

  // The notes' own sound is the cue; no spoken letters.
  setSpeakOnPlay(false);
  setClef(kinds.length ? pairs[kinds[0]][0][0].split('_')[0] : 'treble');
  renderStats();
  countEl.textContent = '0 / ' + ROUND;
  // Opening the game shows the help first; it shrinks into the "?" button,
  // then the first question starts.
  if (opts && opts.skipIntro) begin();
  else openHelp(false, begin);
  raf = window.requestAnimationFrame(tick);

  return {
    pause: pause,
    stop: function () {
      setSpeakOnPlay(true);
      window.cancelAnimationFrame(raf);
      stage.removeEventListener('click', onChoice);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pogo:settings', onSettings);
      heartsEl.hidden = false;
      countPill.remove();
      bestPill.remove();
      if (helpAnim) helpAnim.cancel();
      help.removeEventListener('click', onHelpClick);
      helpBtn.removeEventListener('click', onHelpBtn);
      help.remove();
      helpBtn.remove();
      if (overlayArt) overlayArt.classList.remove('is-wide');
    }
  };
}
