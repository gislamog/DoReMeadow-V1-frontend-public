// Seal Chase: fish swim in from the right along the staff. Play a note to move
// the seal to that line or space; if it's on a fish's note when the fish
// reaches it, the seal eats it. Each fish that gets past costs a heart.
import { mountPiano } from './piano.js?v=35';
import { onNote } from './input.js?v=7';
import { unlock, sayLetter, setSpeakOnPlay } from './audio.js?v=7';
import { getNote } from './notes.js';
import { getGameSettings } from './game-settings.js?v=3';
import { getBestScore, recordScore } from './progress.js?v=2';

var GAME_ID = 'seal-chase';
var SVG_NS = 'http://www.w3.org/2000/svg';

var W = 1000;             // minimum viewBox width; wider screens get a longer staff
var PHONE_W = 700;        // phones show less staff, so everything draws ~1.4x bigger
var PHONE_MAX_PX = 600;   // fields narrower than this (screen px) count as phones
var MAX_PX = 1.064;       // max screen px per viewBox unit (the old 1100px panel), so art never grows
var G = 38;               // staff line gap (viewBox units)
var HALF = G / 2;
var STAFF_LEFT = 40;
var STAFF_END_GAP = 20;   // staff stops this far short of the right edge
// Seal frames (assets/games/seal/*.png, from .spark-verify/build-seal-frames.py):
// all share one canvas with the nose at ANCHOR, so poses swap without the
// head jumping. The anchor sits on the played note at HEAD_X.
var SEAL_FRAME = { w: 307, h: 239, ax: 286, ay: 127 };
var SEAL_SCALE = (G * 5.2) / SEAL_FRAME.h;  // canvas has room for the tilted poses; the flat seal is ~half its height
var SEAL_W = SEAL_FRAME.w * SEAL_SCALE;
var SEAL_H = SEAL_FRAME.h * SEAL_SCALE;
var HEAD_X = 390;                            // keeps the tail clear of the clef
var CATCH_X = HEAD_X - 4;  // where a fish meets the seal's mouth
var SEAL_POSES = {
  swim: ['flat-mid', 'flat-back'],   // flat, paddling
  // Up/down use one drawing each: their 2 drawings sit at different angles,
  // so blending them shows a ghost head. The tilt in code supplies the motion.
  up: ['up-regular'],                // back tilted up
  down: ['down-a'],                  // nose down
  eat: ['up-happy', 'up-closed']     // mouth open, then eyes closed
};
// All frames sit preloaded in the seal group; exactly ONE is visible at a time
// (instant swaps, never two stacked or see-through). Smoothness comes from the
// continuous float/sway/tilt below, not from blending drawings.
var SWIM_FRAME_S = 0.2;      // each swim drawing's turn (paddle stroke); quick enough to read as motion
var EAT_FRAME_S = 0.32;      // happy, then eyes closed
// Continuous motion layered on top (drawn every animation frame).
var BOB_HZ = 0.9;            // gentle float up and down while swimming
var BOB_AMP = G * 0.09;
var SWAY_DEG = 2;            // slow nose sway while swimming
var TILT_PER_UNIT = 0.3;     // nose tilts toward where it's gliding...
var TILT_MAX = 9;            // ...up to this many degrees (the up/down drawings add the rest)

function sealFrameSrc(name) {
  return 'assets/games/seal/' + name + '.png?v=1';
}

// Fish frames (assets/games/fish/*.png, from .spark-verify/build-fish-frames.py):
// one canvas with the body centre at ANCHOR (that point sits on the note).
// Only the tail moves between frames: up, middle, down, middle, ...
var FISH_FRAME = { w: 248, h: 134, ax: 87.5, ay: 70.5, body: 173 };
var FISH_SCALE = (G * 1.98) / FISH_FRAME.body;  // body as long as the old drawn fish
var FISH_CYCLE = ['tail-up', 'tail-mid', 'tail-down', 'tail-mid'];
var FISH_FRAME_S = 0.09;
var MISS_PAUSE_S = 0.35;   // a missed fish hangs back this long (its startle)...
var MISS_FLEE_MUL = 2.6;   // ...then swims off this much faster
function fishFrameSrc(name) {
  return 'assets/games/fish/' + name + '.png?v=1';
}
// Warm the cache so the first tail swaps don't flicker.
['tail-up', 'tail-mid', 'tail-down'].forEach(function (name) { new Image().src = fishFrameSrc(name); });
var INTRO_TITLE = 'Seal Chase';
var INTRO_TEXT = 'Fish are swimming along the staff! Play the note each fish is on to move the seal there, and catch it before it swims past.';
var HEARTS = 3;
var POINTS = 10;

// Fish speed (viewBox units / s) and time between fish (s).
var SPEED = { slow: 110, normal: 160, fast: 230 };
var INTERVAL = { slow: 3.2, normal: 2.4, fast: 1.8 };

function el(name, attrs) {
  var node = document.createElementNS(SVG_NS, name);
  Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
  return node;
}

// Staff geometry for the clefs in play. Treble: E4 on the bottom line.
// Bass: G2 on the bottom line (so C3 is the 2nd space).
function buildLayout(hasTreble, hasBass) {
  var staves = {};
  var top = hasTreble ? 60 : 80;
  if (hasTreble) {
    staves.treble = top;
    top += G * 4 + 108;
  }
  if (hasBass) staves.bass = top;
  var lastBottom = (hasBass ? staves.bass : staves.treble) + G * 4;
  return {
    staves: staves,
    height: lastBottom + (hasBass ? 60 : 70),
    y: function (noteId) {
      var note = getNote(noteId);
      if (!note || staves[note.clef] === undefined) return null;
      var bottom = staves[note.clef] + G * 4;
      var steps = note.clef === 'bass' ? note.stepsFromC + 3 : note.stepsFromC - 2;
      return bottom - steps * HALF;
    },
    // Even steps from the bottom line are lines; odd steps are spaces.
    isLine: function (noteId) {
      var note = getNote(noteId);
      if (!note) return false;
      var steps = note.clef === 'bass' ? note.stepsFromC + 3 : note.stepsFromC - 2;
      return steps % 2 === 0;
    },
    // Short line through notes below the treble staff (middle C).
    needsLedger: function (noteId) {
      var note = getNote(noteId);
      return !!note && note.clef === 'treble' && note.stepsFromC === 0;
    }
  };
}

// Like staff.js snapTrebleClef: centre the glyph's box on the G line, since
// the font's own baseline puts the curl in a different place per font.
function snapTrebleClef(g, layout) {
  var clef = g.querySelector('.seal-clef');
  if (!clef || layout.staves.treble === undefined) return;
  try {
    var box = clef.getBBox();
    if (!box || !box.height) return;
    var gY = layout.staves.treble + 3 * G;
    var y = parseFloat(clef.getAttribute('y')) || 0;
    clef.setAttribute('y', (y + gY - (box.y + box.height * 0.5)).toFixed(1));
  } catch (err) {}
}

function staffSvg(layout, width) {
  var g = el('g', { class: 'seal-staff' });
  Object.keys(layout.staves).forEach(function (clef) {
    var top = layout.staves[clef];
    for (var i = 0; i < 5; i += 1) {
      var y = top + i * G;
      g.appendChild(el('line', { x1: STAFF_LEFT, y1: y, x2: width - STAFF_END_GAP, y2: y, class: 'seal-staff-line' }));
    }
    if (clef === 'treble') {
      // Same glyph and placement rule as staff.js (curl around the G line).
      var size = Math.round(G * 5.1);
      var text = el('text', { x: STAFF_LEFT + 4, y: (top + 3 * G + size * 0.35).toFixed(1), 'font-size': size, class: 'seal-clef' });
      text.textContent = '𝄞';
      g.appendChild(text);
    } else {
      // Bass (F) clef drawn in staff units: a curl starting on the F line
      // (2nd line from the top) and two dots either side of that line.
      var n = function (v) { return (v * G).toFixed(1); };
      var clef = el('g', { class: 'seal-clef-bass', transform: 'translate(' + (STAFF_LEFT + 14) + ' ' + (top + G) + ')' });
      clef.appendChild(el('path', {
        d: 'M' + n(0.12) + ' ' + n(0) +
           ' C' + n(0.05) + ' ' + n(-1.05) + ' ' + n(2.0) + ' ' + n(-1.3) + ' ' + n(2.1) + ' ' + n(-0.15) +
           ' C' + n(2.2) + ' ' + n(1.1) + ' ' + n(1.1) + ' ' + n(2.2) + ' ' + n(-0.15) + ' ' + n(2.9)
      }));
      clef.appendChild(el('circle', { class: 'seal-clef-blob', cx: n(0.34), cy: n(0.02), r: n(0.3) }));
      clef.appendChild(el('circle', { class: 'seal-clef-blob', cx: n(2.62), cy: n(-0.48), r: n(0.16) }));
      clef.appendChild(el('circle', { class: 'seal-clef-blob', cx: n(2.62), cy: n(0.48), r: n(0.16) }));
      g.appendChild(clef);
    }
  });
  return g;
}

function fishSvg(letter, showLetter, ledger) {
  var g = el('g', { class: 'seal-fish' });
  var body = el('g', { class: 'seal-fish-body' });
  if (ledger) body.appendChild(el('line', { class: 'seal-ledger', x1: -G * 1.35, y1: 0, x2: G * 1.35, y2: 0 }));
  body.appendChild(el('image', {
    class: 'seal-fish-img',
    href: fishFrameSrc(FISH_CYCLE[0]),
    width: (FISH_FRAME.w * FISH_SCALE).toFixed(1),
    height: (FISH_FRAME.h * FISH_SCALE).toFixed(1),
    x: (-FISH_FRAME.ax * FISH_SCALE).toFixed(1),
    y: (-FISH_FRAME.ay * FISH_SCALE).toFixed(1)
  }));
  if (showLetter) {
    var label = el('text', { class: 'seal-fish-letter', x: G * 0.3, y: G * 0.04, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    label.textContent = letter;
    body.appendChild(label);
  }
  g.appendChild(body);
  return g;
}

// Sound effects, made on the fly in their own context at the piano volume.
var sfxCtx = null;
function sfxVolume() {
  try {
    var value = localStorage.getItem('piano-pogo-volume-piano');
    var volume = Number(value);
    return value !== null && isFinite(volume) ? Math.max(0, Math.min(100, volume)) / 100 : 0.75;
  } catch (err) { return 0.75; }
}
// Created/resumed on the Start click so the first catch isn't silent.
function sfxContext() {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!sfxCtx) sfxCtx = new AC();
  if (sfxCtx.state !== 'running') sfxCtx.resume();
  return sfxCtx;
}

// Seal catches a fish: a soft "chomp", a rising "gulp", then a small happy chime.
function playGulp() {
  var ac = sfxContext();
  var vol = sfxVolume();
  if (!ac || vol <= 0) return;
  var now = ac.currentTime + 0.005;
  var out = ac.createGain();
  out.gain.value = vol;
  out.connect(ac.destination);

  // Chomp: a very short burst of muffled noise.
  var length = Math.floor(ac.sampleRate * 0.05);
  var buffer = ac.createBuffer(1, length, ac.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.008));
  var chomp = ac.createBufferSource();
  chomp.buffer = buffer;
  var muffle = ac.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 1800;
  var chompGain = ac.createGain();
  chompGain.gain.value = 0.5;
  chomp.connect(muffle);
  muffle.connect(chompGain);
  chompGain.connect(out);
  chomp.start(now);

  // Gulp: a round tone that slides up.
  var gulp = ac.createOscillator();
  var gulpGain = ac.createGain();
  gulp.type = 'sine';
  gulp.frequency.setValueAtTime(210, now + 0.02);
  gulp.frequency.exponentialRampToValueAtTime(620, now + 0.11);
  gulpGain.gain.setValueAtTime(0.0001, now + 0.02);
  gulpGain.gain.exponentialRampToValueAtTime(0.34, now + 0.04);
  gulpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  gulp.connect(gulpGain);
  gulpGain.connect(out);
  gulp.start(now + 0.02);
  gulp.stop(now + 0.15);

  // Chime: two quick bright notes, kept soft so the spoken letter stays clear.
  [[1175, 0.12], [1568, 0.19]].forEach(function (n) {
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = n[0];
    gain.gain.setValueAtTime(0.0001, now + n[1]);
    gain.gain.exponentialRampToValueAtTime(0.12, now + n[1] + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n[1] + 0.28);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + n[1]);
    osc.stop(now + n[1] + 0.3);
  });
}

function heartSvg(full) {
  return '<svg class="game-heart' + (full ? '' : ' is-lost') + '" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">' +
    '<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.7 4.5c2.1 0 3.6 1.1 4.3 2.4.7-1.3 2.2-2.4 4.3-2.4 3.8 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>';
}

// opts.skipIntro: jump straight into play (game.js sets it once the intro has been seen).
export function startSealChase(stage, opts) {
  var settings = getGameSettings();
  var pool = settings.treble.map(function (l) { return 'treble_' + l.toLowerCase(); })
    .concat(settings.bass.map(function (l) { return 'bass_' + l.toLowerCase(); }));
  var hasTreble = settings.treble.length > 0;
  var hasBass = settings.bass.length > 0;
  var layout = buildLayout(hasTreble, hasBass);
  var baseSpeed = SPEED[settings.speed] || SPEED.normal;
  var spacing = baseSpeed * (INTERVAL[settings.speed] || INTERVAL.normal);

  var field = stage.querySelector('[data-game-field]');
  var pianoHost = stage.querySelector('[data-game-piano]');
  var heartsEl = stage.querySelector('[data-game-hearts]');
  var scoreEl = stage.querySelector('[data-game-score]');
  var overlay = stage.querySelector('[data-game-overlay]');
  var overlayTitle = stage.querySelector('[data-game-overlay-title]');
  var overlayText = stage.querySelector('[data-game-overlay-text]');
  var overlayGo = stage.querySelector('[data-game-overlay-go]');
  var overlayGoLabel = stage.querySelector('[data-game-overlay-go-label]') || overlayGo;

  // --- Scene ---
  var viewW = W;
  var svg = el('svg', { class: 'seal-field', viewBox: '0 0 ' + W + ' ' + layout.height, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': 'Staff with swimming fish' });
  // Red glow for a fish that got away (used by .seal-fish.is-missed).
  var defs = el('defs');
  var missGlow = el('filter', { id: 'seal-miss-glow', x: '-30%', y: '-40%', width: '160%', height: '180%' });
  missGlow.appendChild(el('feDropShadow', { dx: 0, dy: 0, stdDeviation: 5, 'flood-color': '#f0405a', 'flood-opacity': 0.95 }));
  defs.appendChild(missGlow);
  svg.appendChild(defs);
  // Blue strip on the line or space the seal is on (behind the staff).
  var laneMark = el('rect', { class: 'seal-lane', x: STAFF_LEFT, y: 0, width: viewW - STAFF_END_GAP - STAFF_LEFT, height: 0 });
  var laneNote = null;
  svg.appendChild(laneMark);
  var staff = staffSvg(layout, viewW);
  svg.appendChild(staff);
  // Middle C's short line, mostly under the seal's head with a little showing past the nose.
  var sealLedger = el('line', { class: 'seal-ledger', x1: HEAD_X - G * 2.2, x2: HEAD_X + G * 0.55, y1: 0, y2: 0, visibility: 'hidden' });
  svg.appendChild(sealLedger);
  var fishLayer = el('g', { class: 'seal-fish-layer' });
  svg.appendChild(fishLayer);
  // The seal: a group whose origin is the nose (moved/rotated/scaled each
  // frame), holding all 8 frames stacked; only the current ones are visible.
  var seal = el('g', { class: 'seal-player' });
  var sealFrames = {};
  Object.keys(SEAL_POSES).forEach(function (pose) {
    SEAL_POSES[pose].forEach(function (name) {
      var img = el('image', {
        href: sealFrameSrc(name),
        width: SEAL_W.toFixed(1),
        height: SEAL_H.toFixed(1),
        x: (-SEAL_FRAME.ax * SEAL_SCALE).toFixed(1),
        y: (-SEAL_FRAME.ay * SEAL_SCALE).toFixed(1),
        opacity: 0
      });
      sealFrames[name] = img;
      seal.appendChild(img);
    });
  });
  svg.appendChild(seal);
  var overlayArt = stage.querySelector('[data-game-overlay-art]');
  if (overlayArt) overlayArt.src = sealFrameSrc('up-happy');
  var fxLayer = el('g', { class: 'seal-fx' });
  svg.appendChild(fxLayer);
  field.innerHTML = '';
  field.appendChild(svg);

  // Keep the drawing at a fixed scale and stretch the staff to fill the
  // field's width, instead of scaling everything up on big screens.
  function fitField() {
    var box = field.getBoundingClientRect();
    if (!box.width || !box.height) return;
    var minW = box.width < PHONE_MAX_PX ? PHONE_W : W;
    var scale = Math.min(MAX_PX, box.width / minW, box.height / layout.height);
    var nextW = Math.max(minW, Math.round(box.width / scale));
    if (nextW === viewW) return;
    viewW = nextW;
    svg.setAttribute('viewBox', '0 0 ' + viewW + ' ' + layout.height);
    laneMark.setAttribute('width', viewW - STAFF_END_GAP - STAFF_LEFT);
    var nextStaff = staffSvg(layout, viewW);
    svg.replaceChild(nextStaff, staff);
    staff = nextStaff;
    snapTrebleClef(staff, layout);
  }
  snapTrebleClef(staff, layout);
  fitField();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { snapTrebleClef(staff, layout); }).catch(function () {});
  }
  var resizeObs = typeof ResizeObserver === 'function' ? new ResizeObserver(fitField) : null;
  if (resizeObs) resizeObs.observe(field);

  var piano = mountPiano(pianoHost, { range: hasTreble && hasBass ? 'both' : hasBass ? 'bass' : 'treble' });

  // --- State ---
  var phase = 'ready';      // ready | playing | paused | over
  var hearts = HEARTS;
  var score = 0;
  var caught = 0;
  var speedMul = 1;  var fish = [];
  var sealNote = pool[0];
  var sealY = layout.y(sealNote);
  var hintNote = null;
  var raf = 0;
  var lastTime = 0;
  var clock = 0;            // seconds, drives the pose animation
  var eatAt = -Infinity;    // clock time of the last catch
  var moveDir = null;       // 'up' | 'down' while gliding (held briefly after)
  var moveUntil = 0;
  var tilt = 0;             // degrees, eased toward the glide direction
  var shownFrame = null;    // the one visible drawing
  var poseStart = 0;        // clock time the current pose began (restarts its cycle)
  var currentPose = 'swim';
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function renderStats() {
    var html = '';
    for (var i = 0; i < HEARTS; i += 1) html += heartSvg(i < hearts);
    heartsEl.innerHTML = html;
    heartsEl.setAttribute('aria-label', hearts + ' of ' + HEARTS + ' hearts');
    scoreEl.textContent = String(score);
  }

  // Eating beats moving beats swimming.
  function choosePose(targetY) {
    if (clock - eatAt < EAT_FRAME_S * 2) return 'eat';
    var dy = targetY - sealY;
    if (Math.abs(dy) > 1.5) {
      moveDir = dy < 0 ? 'up' : 'down';
      moveUntil = clock + 0.3;   // hold the pose briefly after arriving
    }
    return clock < moveUntil && moveDir ? moveDir : 'swim';
  }

  // Exactly one drawing is visible; swaps are instant.
  function renderFrames(pose) {
    var frames = SEAL_POSES[pose];
    if (pose !== currentPose) {
      currentPose = pose;
      poseStart = clock;
    }
    var name;
    if (pose === 'eat') name = frames[clock - eatAt < EAT_FRAME_S ? 0 : 1];
    else name = frames[Math.floor((clock - poseStart) / SWIM_FRAME_S) % frames.length];
    if (name === shownFrame) return;
    if (shownFrame) sealFrames[shownFrame].setAttribute('opacity', '0');
    sealFrames[name].setAttribute('opacity', '1');
    shownFrame = name;
  }

  function placeSeal(dt) {
    var target = layout.y(sealNote);
    var pose = choosePose(target);
    renderFrames(pose);

    // Smooth motion on top of the frames (none with "reduce motion" on).
    var swimming = pose === 'swim' && !reduceMotion;
    var bob = reduceMotion ? 0 : Math.sin(clock * Math.PI * 2 * BOB_HZ) * BOB_AMP * (swimming ? 1 : 0.35);
    var sway = Math.sin(clock * Math.PI * 2 * BOB_HZ * 0.5) * SWAY_DEG * (swimming ? 1 : 0);
    var glideTilt = Math.max(-TILT_MAX, Math.min(TILT_MAX, (target - sealY) * TILT_PER_UNIT));
    tilt += (glideTilt - tilt) * Math.min(1, (dt || 0) * 10);
    seal.setAttribute('transform',
      'translate(' + HEAD_X + ' ' + (sealY + bob).toFixed(2) + ') rotate(' + (tilt + sway).toFixed(2) + ')');
    placeLane(target);
    var ledger = layout.needsLedger(sealNote);
    sealLedger.setAttribute('visibility', ledger ? 'visible' : 'hidden');
    sealLedger.setAttribute('y1', target.toFixed(1));
    sealLedger.setAttribute('y2', target.toFixed(1));
  }

  // A space fills the gap between its two lines; a line gets a thinner strip on it.
  function placeLane(targetY) {
    if (sealNote === laneNote) return;
    laneNote = sealNote;
    var h = layout.isLine(sealNote) ? HALF * 0.9 : G - 4;
    laneMark.setAttribute('height', h.toFixed(1));
    laneMark.setAttribute('rx', (h / 2).toFixed(1));
    laneMark.setAttribute('y', (targetY - h / 2).toFixed(1));
  }

  function setHint(noteId) {
    var next = settings.showKeys ? noteId : null;
    if (next === hintNote) return;
    hintNote = next;
    piano.setHint(next);
  }

  function spawn() {
    var noteId = pool[Math.floor(Math.random() * pool.length)];
    var note = getNote(noteId);
    var node = fishSvg(note.letter, settings.showLetters, layout.needsLedger(noteId));
    node.setAttribute('data-note', noteId);
    fishLayer.appendChild(node);
    fish.push({
      note: noteId, x: viewW + G * 1.6, y: layout.y(noteId), node: node, done: false,
      img: node.querySelector('.seal-fish-img'), frame: 0,
      phase: Math.floor(Math.random() * FISH_CYCLE.length)  // so fish don't swim in lockstep
    });
  }

  function popText(x, y, text, extraClass) {
    var t = el('text', { class: 'seal-pop' + (extraClass ? ' ' + extraClass : ''), x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle' });
    t.textContent = text;
    fxLayer.appendChild(t);
    window.setTimeout(function () { t.remove(); }, 800);
  }

  function eat(f) {
    f.done = true;
    playGulp();
    sayLetter(getNote(f.note).letter);
    f.node.classList.add('is-eaten');
    window.setTimeout(function () { f.node.remove(); }, 380);
    score += POINTS;
    caught += 1;
    if (caught % 5 === 0) speedMul = Math.min(1.5, speedMul * 1.06);
    eatAt = clock;
    popText(CATCH_X, f.y - G * 0.9, '+' + POINTS);
    renderStats();
  }

  function miss(f) {
    f.done = true;
    sayLetter(getNote(f.note).letter);  // tells the player which note it was
    f.node.classList.add('is-missed');  // startled wiggle + red glow (game.css)
    f.fleeAt = clock;
    popText(f.x, f.y - G * 0.9, 'Missed!', 'is-miss');
    hearts -= 1;
    stage.classList.remove('is-hurt');
    void stage.offsetWidth;
    stage.classList.add('is-hurt');
    renderStats();
    if (hearts <= 0) gameOver();
  }

  function tick(time) {
    raf = window.requestAnimationFrame(tick);
    var dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0;
    lastTime = time;

    clock += dt;
    // The seal glides to the note you played.
    var targetY = layout.y(sealNote);
    sealY += (targetY - sealY) * Math.min(1, dt * 12);
    placeSeal(dt);

    if (phase !== 'playing') return;

    // A shorter (zoomed-in phone) staff slows the fish and packs them closer, so
    // they still take the same time to reach the seal and arrive just as often.
    var pace = Math.min(1, (viewW - CATCH_X) / (W - CATCH_X));
    var last = fish[fish.length - 1];
    if (!last || last.x < viewW + G * 1.6 - spacing * speedMul * pace) spawn();

    var speed = baseSpeed * speedMul * pace;
    var next = null;
    fish.forEach(function (f) {
      // A missed fish pauses for its startle, then darts off.
      var fleeing = f.fleeAt !== undefined;
      var fleeT = fleeing ? clock - f.fleeAt : 0;
      var mul = !fleeing ? 1 : fleeT < MISS_PAUSE_S ? 0.25 : MISS_FLEE_MUL;
      f.x -= speed * mul * dt;
      if (!f.done) {
        var inReach = f.x <= CATCH_X + G * 0.4 && f.x >= CATCH_X - G * 1.4;
        if (inReach && sealNote === f.note && Math.abs(sealY - f.y) < HALF) eat(f);
        else if (f.x < CATCH_X - G * 1.4) miss(f);
        else if (!next || f.x < next.x) next = f;
      }
      f.node.setAttribute('transform', 'translate(' + f.x.toFixed(1) + ' ' + f.y.toFixed(1) + ')');
      if (!reduceMotion && f.img) {
        var frameS = fleeing ? FISH_FRAME_S / 2 : FISH_FRAME_S;  // tail beats faster while fleeing
        var frame = (Math.floor(clock / frameS) + f.phase) % FISH_CYCLE.length;
        if (frame !== f.frame) {
          f.frame = frame;
          f.img.setAttribute('href', fishFrameSrc(FISH_CYCLE[frame]));
        }
      }
    });
    fish = fish.filter(function (f) {
      if (f.x > -G * 3) return true;
      f.node.remove();
      return false;
    });
    if (phase === 'playing') setHint(next ? next.note : null);
  }

  // anyKey: any key or piano note also presses the button (game.js handles it).
  function showOverlay(title, text, button, anyKey) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayGoLabel.textContent = button;
    overlay.toggleAttribute('data-any-key', !!anyKey);
    overlay.hidden = false;
    overlayGo.focus();
  }

  function begin() {
    unlock();
    sfxContext();
    fish.forEach(function (f) { f.node.remove(); });
    fish = [];
    hearts = HEARTS;
    score = 0;
    caught = 0;
    speedMul = 1;    stage.classList.remove('is-hurt');
    renderStats();
    overlay.hidden = true;
    phase = 'playing';
  }

  function pause() {
    if (phase !== 'playing') return;
    phase = 'paused';
    setHint(null);
    // Pause brings back the opening panel (how to play), with Resume.
    showOverlay(INTRO_TITLE, INTRO_TEXT, 'Resume', true);
  }

  function resume() {
    overlay.hidden = true;
    lastTime = 0;
    phase = 'playing';
  }

  // Settings open: freeze without the Paused popup; release() carries on.
  var held = false;
  function hold() {
    if (phase !== 'playing') return;
    held = true;
    phase = 'paused';
    setHint(null);
  }
  function release() {
    if (!held) return;
    held = false;
    if (phase === 'paused' && overlay.hidden) resume();
  }

  function gameOver() {
    phase = 'over';
    setHint(null);
    var best = getBestScore(GAME_ID);
    var isBest = recordScore(GAME_ID, score);
    var text = 'The seal ate ' + caught + ' fish for ' + score + ' points. ';
    text += isBest ? 'That is a new best score!' : 'Best: ' + Math.max(best, score) + '.';
    showOverlay(isBest && score > 0 ? 'New Best!' : 'Game Over', text, 'Play Again', true);
  }

  function onGo() {
    if (phase === 'paused') resume();
    else begin();
  }

  var offNote = onNote(function (noteId) {
    if (layout.y(noteId) === null) return;  // a note on a staff that isn't in play
    sealNote = noteId;
  });

  function onKey(event) {
    if (event.key === 'Escape' && phase === 'playing') pause();
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') pause();
  }

  overlayGo.addEventListener('click', onGo);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);

  // Key presses just play the note here; the letter is said on eat/miss.
  setSpeakOnPlay(false);
  renderStats();
  placeSeal();
  if (opts && opts.skipIntro) begin();
  else showOverlay(INTRO_TITLE, INTRO_TEXT, 'Start', true);
  raf = window.requestAnimationFrame(tick);

  return {
    pause: pause,
    hold: hold,
    release: release,
    stop: function () {
      setSpeakOnPlay(true);
      window.cancelAnimationFrame(raf);
      if (resizeObs) resizeObs.disconnect();
      offNote();
      overlayGo.removeEventListener('click', onGo);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      setHint(null);
    }
  };
}
