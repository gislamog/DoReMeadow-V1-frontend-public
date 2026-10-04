// Lily Hopper: a frog sits on a raft at the bottom of a pond while lily pads,
// logs and planks float down toward it, each in the column of its piano key (the piano is
// underneath). Play the next pad's note to hop onto it, as fast as you like.
// A wrong note is a leap into the water, and so is staying on a pad until it
// drifts away at the bottom: three splashes and the game is over.
import { mountPiano } from './piano.js?v=36';
import { onNote } from './input.js?v=8';
import { unlock, sayLetter, setSpeakOnPlay } from './audio.js?v=10';
import { getNote } from './notes.js';
import { getGameSettings } from './game-settings.js?v=4';
import { recordScore, getBestScore } from './progress.js?v=2';

var GAME_ID = 'lily-hopper';
var ART = 'assets/games/lily-hopper/';
var HEARTS = 3;

var POINTS = 10;          // a hop
var STREAK_MAX = 10;      // +1 per hop in a row without a splash, up to this
var GOLDEN_BONUS = 50;    // landing on a golden lily pad

// How fast the pads float down, in rows per second, by the speed setting.
// It picks up a little with every hop, up to FLOW_MAX times as fast.
var FLOW = { slow: 0.3, normal: 0.42, fast: 0.58 };
var FLOW_GROWTH = 0.015;
var FLOW_MAX = 1.8;
var ROW = 2;              // rows apart, in pad sizes (a turned log is 1.7 long)
var START_CALM_S = 2;     // the pond holds still this long at the start...
var CALM_S = 1.1;         // ...and after the frog climbs back on
var JUMP_S = 0.3;
var SINK_S = 0.9;

// Frog frames (frog-1..5.png, 192 x 320): sitting, crouched, then stretched
// further and further out. The body's middle while sitting is the anchor.
var FROG_FRAMES = 5;
var FROG_ASPECT = 320 / 192;
var FROG_AY = 0.56;

function div(className) {
  var node = document.createElement('div');
  node.className = className;
  return node;
}

function heartSvg(full) {
  return '<svg class="game-heart' + (full ? '' : ' is-lost') + '" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">' +
    '<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.7 4.5c2.1 0 3.6 1.1 4.3 2.4.7-1.3 2.2-2.4 4.3-2.4 3.8 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>';
}

// --- Things floating down the pond for the frog to land on ---
// art: <id>.png (400 px wide). w: length of the art in pad sizes (a pad size
// is a little under one key wide). ar: height / width of the art. turned:
// floats lengthwise down the pond, so it's only as wide as its art is tall
// and never reaches over the next key. weight: how often it turns up. The
// golden lily pad is rare, glitters and is worth a bonus.
var FLOATERS = [
  { id: 'lily', w: 1, ar: 221 / 400, weight: 52 },
  { id: 'curled', w: 1, ar: 227 / 400, weight: 12 },
  { id: 'log', w: 1.7, ar: 150 / 400, weight: 12, turned: true },
  { id: 'raft', w: 1.5, ar: 155 / 400, weight: 10, turned: true },
  { id: 'plank', w: 1.7, ar: 130 / 400, weight: 10, turned: true },
  { id: 'golden', w: 1, ar: 230 / 400, weight: 3 }
];
var START_FLOATER = FLOATERS[3];   // the frog starts on the raft
function rollFloater() {
  var total = FLOATERS.reduce(function (s, f) { return s + f.weight; }, 0);
  var r = Math.random() * total;
  for (var i = 0; i < FLOATERS.length; i += 1) {
    r -= FLOATERS[i].weight;
    if (r <= 0) return FLOATERS[i];
  }
  return FLOATERS[0];
}

// --- Sounds, made on the fly at the piano volume ---
var fxCtx = null;
function fxVolume() {
  try {
    var value = localStorage.getItem('piano-pogo-volume-piano');
    var volume = Number(value);
    return value !== null && isFinite(volume) ? Math.max(0, Math.min(100, volume)) / 100 : 0.75;
  } catch (err) { return 0.75; }
}
function withAudio(draw) {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!fxCtx) fxCtx = new AC();
  if (fxCtx.state !== 'running') fxCtx.resume();
  var vol = fxVolume();
  if (vol > 0) draw(fxCtx, fxCtx.currentTime + 0.005, vol);
}
function sweep(ac, at, from, to, dur, type, level) {
  var osc = ac.createOscillator();
  var gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + dur * 0.8);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}
// Hop: a springy rising "boing".
function playHop() {
  withAudio(function (ac, now, vol) {
    sweep(ac, now, 260, 720, 0.16, 'sine', 0.2 * vol);
    sweep(ac, now + 0.02, 520, 1440, 0.12, 'triangle', 0.05 * vol);
  });
}
// Landing on a pad: a soft wet "plip".
function playLand() {
  withAudio(function (ac, now, vol) {
    sweep(ac, now, 900, 420, 0.08, 'sine', 0.12 * vol);
  });
}
// Golden lily pad: a rising sparkle.
function playGolden() {
  withAudio(function (ac, now, vol) {
    [1047, 1319, 1568, 2093, 2637].forEach(function (f, i) {
      sweep(ac, now + i * 0.06, f, f, 0.45, 'triangle', 0.12 * vol);
    });
  });
}
// Splash: a burst of watery noise, then a few bubbles rising.
function playSplash() {
  withAudio(function (ac, now, vol) {
    var length = Math.floor(ac.sampleRate * 0.5);
    var buffer = ac.createBuffer(1, length, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.09));
    var noise = ac.createBufferSource();
    noise.buffer = buffer;
    var filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.35);
    var gain = ac.createGain();
    gain.gain.value = 0.55 * vol;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start(now);
    [0.18, 0.3, 0.45].forEach(function (t, n) {
      sweep(ac, now + t, 380 + n * 140, 900 + n * 200, 0.07, 'sine', 0.08 * vol);
    });
  });
}

var INTRO_TITLE = 'Lily Hopper';
var INTRO_TEXT = 'Lily pads are floating down the pond! Play the note of the next pad to hop onto it, as fast as you like. A wrong note, or waiting until your pad drifts away, and the frog falls in. Three splashes and the game is over!';

// opts.skipIntro: jump straight into play (game.js sets it once the intro has been seen).
export function startLilyHopper(stage, opts) {
  var settings = getGameSettings();
  var pool = settings.treble.map(function (l) { return 'treble_' + l.toLowerCase(); })
    .concat(settings.bass.map(function (l) { return 'bass_' + l.toLowerCase(); }));
  var hasTreble = settings.treble.length > 0;
  var hasBass = settings.bass.length > 0;
  var baseFlow = FLOW[settings.speed] || FLOW.normal;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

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

  // --- Scene, back to front: pads, the frog's shadow, the frog, effects ---
  field.innerHTML = '';
  var pond = div('lh-pond');
  var padLayer = div('lh-pads');
  var shadow = div('lh-frog-shadow');
  var frogEl = div('lh-frog');
  var fxLayer = div('lh-fx');
  // A soft glowing strip from the next floater straight down to its key.
  var lane = div('lh-lane');
  var frames = [];
  for (var n = 1; n <= FROG_FRAMES; n += 1) {
    var img = document.createElement('img');
    img.src = ART + 'frog-' + n + '.png?v=1';
    img.alt = '';
    img.draggable = false;
    img.hidden = n !== 1;
    frogEl.appendChild(img);
    frames.push(img);
  }
  [lane, padLayer, shadow, frogEl, fxLayer].forEach(function (node) { pond.appendChild(node); });
  pond.setAttribute('aria-hidden', 'true');
  field.appendChild(pond);
  if (overlayArt) {
    overlayArt.src = 'assets/games/lily-hopper.png';
    overlayArt.classList.add('is-wide');
  }

  var piano = mountPiano(pianoHost, { range: hasTreble && hasBass ? 'both' : hasBass ? 'bass' : 'treble' });
  piano.setKeyLetters(settings.showKeyLetters);
  heartsEl.hidden = false;

  // Phones: show only the keys chosen in Game Settings, so each one is big
  // enough to tap (as in Balloon Pop). Black keys stay only between two
  // neighbouring chosen keys, re-spaced to match.
  var BLACK_AFTER = ['C', 'D', 'F', 'G', 'A'];   // piano.js draws blacks in this order
  var WHITE_ORDER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var phoneQuery = window.matchMedia ? window.matchMedia('(max-width: 700px)') : null;
  function trimPiano() {
    var trim = !!(phoneQuery && phoneQuery.matches);
    pianoHost.querySelectorAll('.piano-board').forEach(function (board) {
      var clef = board.getAttribute('data-clef');
      var kept = WHITE_ORDER.filter(function (l) {
        return !trim || pool.indexOf(clef + '_' + l.toLowerCase()) !== -1;
      });
      board.querySelectorAll('.piano-key').forEach(function (key) {
        key.hidden = kept.indexOf(key.getAttribute('aria-label')) === -1;
      });
      board.querySelectorAll('.piano-black').forEach(function (black, i) {
        var a = WHITE_ORDER.indexOf(BLACK_AFTER[i]);
        var ka = kept.indexOf(WHITE_ORDER[a]);
        var kb = kept.indexOf(WHITE_ORDER[a + 1]);
        black.hidden = ka === -1 || kb === -1;
        if (!black.hidden) black.style.left = (kb / kept.length * 100).toFixed(2) + '%';
      });
      board.style.flex = trim ? kept.length + ' 1 0' : '';
      board.style.width = trim ? 'auto' : '';
      board.style.setProperty('--black-w', trim ? (63 / kept.length).toFixed(2) + '%' : '');
    });
  }
  trimPiano();
  if (phoneQuery) {
    if (phoneQuery.addEventListener) phoneQuery.addEventListener('change', trimPiano);
    else if (phoneQuery.addListener) phoneQuery.addListener(trimPiano);
  }

  // --- Layout (px in the pond), set by measure() ---
  var columns = {};         // noteId -> middle of its key, across the pond
  var pondW = 0;
  var pondH = 0;
  var padD = 80;            // a lily pad across
  var rowH = padD * ROW;

  function measure() {
    var box = pond.getBoundingClientRect();
    if (!box.width || !box.height) return;
    var oldH = pondH;
    pondW = box.width;
    pondH = box.height;
    // A column is as wide as the narrowest key, or the closest two keys' middles.
    var colW = Infinity;
    var xs = [];
    columns = {};
    pool.forEach(function (noteId) {
      var key = pianoHost.querySelector('.piano-key[data-note="' + noteId + '"]');
      if (!key || key.hidden) return;
      var r = key.getBoundingClientRect();
      if (!r.width) return;
      columns[noteId] = r.left + r.width / 2 - box.left;
      xs.push(columns[noteId]);
      colW = Math.min(colW, r.width);
    });
    xs.sort(function (a, b) { return a - b; });
    for (var i = 1; i < xs.length; i += 1) colW = Math.min(colW, xs[i] - xs[i - 1]);
    if (!isFinite(colW)) colW = 60;
    // Nothing is wider than 90% of its column, so it's plainly over one key.
    padD = Math.max(30, Math.min(colW * 0.9, pondH * 0.13, 130));
    rowH = padD * ROW;
    pond.style.setProperty('--lh-pad', padD.toFixed(1) + 'px');
    pond.style.setProperty('--lh-col', (colW * 0.9).toFixed(1) + 'px');
    // Keep everything where it was, as a share of the height.
    if (oldH && oldH !== pondH) {
      var k = pondH / oldH;
      pads.forEach(function (p) { p.y *= k; });
      frog.y *= k;
      if (frog.jump) {
        frog.jump.fromY *= k;
        if (frog.jump.point) frog.jump.point.y *= k;
      }
    }
  }

  var observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;

  // --- State ---
  var phase = 'ready';      // ready | playing | paused | over
  var clock = 0;
  var frameAt = 0;
  var raf = 0;
  var hearts = HEARTS;
  var score = 0;
  var hops = 0;
  var streak = 0;
  var flowMul = 1;
  var calmUntil = 0;
  var pads = [];            // bottom to top: {note, kind, y, node}
  var home = null;          // the pad the frog is on (or hopping to)
  var hintNote = null;
  var lastNote = '';
  var frog = { x: 0, y: 0, rot: 0, state: 'sit', jump: null, sinkAt: 0, blinkUntil: 0, frame: 1 };
  var nextAt = 0;           // clock time to respawn the frog, or end the game
  var ending = false;

  function renderStats() {
    var html = '';
    for (var i = 0; i < HEARTS; i += 1) html += heartSvg(i < hearts);
    heartsEl.innerHTML = html;
    heartsEl.setAttribute('aria-label', hearts + ' of ' + HEARTS + ' hearts');
    scoreEl.textContent = score.toLocaleString();
  }

  function setHint(noteId) {
    var next = settings.showKeys ? noteId : null;
    if (next === hintNote) return;
    hintNote = next;
    piano.setHint(next);
  }

  function padX(p) {
    var x = p.note ? columns[p.note] : undefined;
    return x === undefined ? pondW / 2 : x;
  }

  // The next pad up from the frog's, once it has floated far enough into view.
  function nextPad() {
    var p = pads[pads.indexOf(home) + 1];
    return p && p.y > padD * 0.35 ? p : null;
  }

  // --- Pads ---
  // A floater at height y; start: the frog's raft (no note).
  function addPad(y, start) {
    var noteId = null;
    if (!start) {
      // Any note but the one just before, when there's a choice.
      for (var tries = 0; tries < 8; tries += 1) {
        noteId = pool[Math.floor(Math.random() * pool.length)];
        if (noteId !== lastNote || pool.length === 1) break;
      }
      lastNote = noteId;
    }
    var kind = start ? START_FLOATER : rollFloater();
    var node = div('lh-pad is-' + kind.id + (kind.turned ? ' is-turned' : ''));
    node.style.setProperty('--w', String(kind.w));
    node.style.setProperty('--ar', kind.ar.toFixed(3));
    node.style.setProperty('--bob', (Math.random() * 2).toFixed(2) + 's');
    node.innerHTML = '<img class="lh-pad-art" src="' + ART + kind.id + '.png?v=1" alt="" draggable="false">' +
      (kind.id === 'golden' ? '<i class="lh-glint"></i><i class="lh-glint"></i><i class="lh-glint"></i>' : '') +
      (noteId && settings.showLetters ? '<span class="lh-pad-letter">' + getNote(noteId).letter + '</span>' : '');
    // A little off straight, either way (they're drawn in perspective, so not
    // much). Logs and planks point down the pond, either end first.
    var tilt = Math.random() * (kind.turned ? 8 : 12) - (kind.turned ? 4 : 6);
    if (kind.turned) tilt += Math.random() < 0.5 ? 90 : -90;
    node.firstChild.style.rotate = tilt.toFixed(1) + 'deg';
    padLayer.appendChild(node);
    var p = { note: noteId, kind: kind.id, y: y, node: node };
    pads.push(p);
    return p;
  }

  // Pads keep coming in at the top, a row apart.
  function fillPads() {
    while (pads[pads.length - 1].y > -padD) addPad(pads[pads.length - 1].y - rowH);
  }

  function placePad(p) {
    p.node.style.transform = 'translate(' + padX(p).toFixed(1) + 'px, ' + p.y.toFixed(1) + 'px)';
  }

  // --- The frog ---
  function showFrame(n) {
    if (n === frog.frame) return;
    frames[frog.frame - 1].hidden = true;
    frames[n - 1].hidden = false;
    frog.frame = n;
  }

  // Through a hop: crouch, stretch out, then tuck back in to land.
  function jumpFrame(p) {
    if (p < 0.1 || p >= 0.92) return 2;
    if (p < 0.25 || p >= 0.8) return 3;
    if (p < 0.4 || p >= 0.65) return 4;
    return 5;
  }

  function placeFrog() {
    var w = padD * 0.8;
    var lift = 0;
    var x = frog.x;
    var y = frog.y;
    if (frog.state === 'jump') {
      var j = frog.jump;
      var p = Math.min(1, (clock - j.at) / j.dur);
      var to = j.pad ? { x: padX(j.pad), y: j.pad.y } : j.point;
      var e = p * p * (3 - 2 * p);
      x = j.fromX + (to.x - j.fromX) * e;
      y = j.fromY + (to.y - j.fromY) * e;
      lift = reduceMotion ? 0 : Math.sin(Math.PI * p);
      frog.x = x;
      frog.y = y;
      showFrame(jumpFrame(p));
    } else if (frog.state === 'sit' && home) {
      x = frog.x = padX(home);
      y = frog.y = home.y;
      showFrame(1);
      // Settles back to facing up the pond.
      frog.rot *= 0.85;
    }
    var scale = 1 + lift * 0.3;
    frogEl.style.width = w.toFixed(1) + 'px';
    frogEl.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) translate(-50%, -' + (FROG_AY * 100) + '%)' +
      ' rotate(' + frog.rot.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
    frogEl.classList.toggle('is-blinking', clock < frog.blinkUntil);
    // The shadow stays on the water, further off and fainter the higher it hops.
    var off = lift * padD * 0.28;
    shadow.style.width = (w * (0.62 - lift * 0.18)).toFixed(1) + 'px';
    shadow.style.height = (w * FROG_ASPECT * 0.3 * (1 - lift * 0.25)).toFixed(1) + 'px';
    shadow.style.opacity = frog.state === 'jump' ? (0.32 - lift * 0.12).toFixed(2) : '0';
    shadow.style.transform = 'translate(' + (x + off).toFixed(1) + 'px, ' + (y + off).toFixed(1) + 'px) translate(-50%, -50%)';
  }

  function startJump(target) {
    var to = target.pad ? { x: padX(target.pad), y: target.pad.y } : target.point;
    frog.state = 'jump';
    frog.jump = {
      at: clock, dur: reduceMotion ? 0.12 : JUMP_S, fromX: frog.x, fromY: frog.y,
      pad: target.pad || null, point: target.point || null, wrong: !!target.wrong
    };
    // Faces the way it's hopping (0 = up the pond).
    frog.rot = Math.atan2(to.x - frog.x, frog.y - to.y) * 180 / Math.PI;
    frogEl.classList.remove('is-sinking');
    playHop();
  }

  function land() {
    var j = frog.jump;
    frog.jump = null;
    if (j.wrong) {
      splash('Splash!');
      return;
    }
    frog.state = 'sit';
    playLand();
    replayClass(j.pad.node, 'is-landed');
    ripple(padX(j.pad), j.pad.y, 1);
  }

  // Into the water: a big splash, it sinks, and a heart goes.
  function splash(text) {
    frog.state = 'sink';
    frog.sinkAt = clock;
    streak = 0;
    showFrame(5);
    frogEl.classList.add('is-sinking');
    playSplash();
    ripple(frog.x, frog.y, 2.2);
    drops(frog.x, frog.y);
    popText(frog.x, frog.y - padD * 0.7, text, 'miss');
    hearts -= 1;
    stage.classList.remove('is-hurt');
    void stage.offsetWidth;
    stage.classList.add('is-hurt');
    renderStats();
    setHint(null);
    if (hearts <= 0) ending = true;
    nextAt = clock + SINK_S;
  }

  // Back up out of the water, onto its pad if that's still well clear of the
  // bottom, or else the first one that is. The pond holds still for a moment.
  function respawn() {
    var safe = pondH - padD * 1.1;
    var i = Math.max(0, pads.indexOf(home));
    while (i < pads.length - 1 && pads[i].y > safe) i += 1;
    home = pads[i];
    frog.state = 'sit';
    frog.rot = 0;
    frog.blinkUntil = clock + 1.2;
    frogEl.classList.remove('is-sinking');
    calmUntil = clock + CALM_S;
    playLand();
  }

  // --- Effects ---
  function replayClass(node, className) {
    node.classList.remove(className);
    void node.offsetWidth;
    node.classList.add(className);
  }

  function popText(x, y, text, kind) {
    var tag = div('lh-pop' + (kind ? ' is-' + kind : ''));
    tag.textContent = text;
    tag.style.left = x.toFixed(1) + 'px';
    tag.style.top = Math.max(18, y).toFixed(1) + 'px';
    fxLayer.appendChild(tag);
    window.setTimeout(function () { tag.remove(); }, 1000);
  }

  function ripple(x, y, size) {
    if (reduceMotion) return;
    var ring = div('lh-ripple');
    ring.style.left = x.toFixed(1) + 'px';
    ring.style.top = y.toFixed(1) + 'px';
    ring.style.setProperty('--s', (padD * size).toFixed(1) + 'px');
    fxLayer.appendChild(ring);
    window.setTimeout(function () { ring.remove(); }, 900);
  }

  function drops(x, y) {
    if (reduceMotion) return;
    var group = div('lh-drops');
    group.style.left = x.toFixed(1) + 'px';
    group.style.top = y.toFixed(1) + 'px';
    for (var i = 0; i < 10; i += 1) {
      var bit = document.createElement('span');
      var a = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
      var d = padD * (0.45 + Math.random() * 0.4);
      bit.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      bit.style.setProperty('--dy', (Math.sin(a) * d).toFixed(1) + 'px');
      group.appendChild(bit);
    }
    fxLayer.appendChild(group);
    window.setTimeout(function () { group.remove(); }, 700);
  }

  // --- Notes ---
  function hop(target) {
    hops += 1;
    streak += 1;
    var points = POINTS + Math.min(STREAK_MAX, streak - 1);
    var x = padX(target);
    if (target.kind === 'golden') {
      points += GOLDEN_BONUS;
      playGolden();
      popText(x, target.y - padD * 1.05, 'Golden pad! +' + GOLDEN_BONUS, 'bonus');
    }
    score += points;
    popText(x, target.y - padD * 0.65, '+' + points);
    flowMul = Math.min(FLOW_MAX, 1 + hops * FLOW_GROWTH);
    home = target;
    sayLetter(getNote(target.note).letter);
    startJump({ pad: target });
    renderStats();
  }

  // A wrong note: the frog leaps for that key's spot in the next row, which is water.
  function leapWrong(noteId) {
    var target = nextPad();
    var x = columns[noteId];
    var y = target ? target.y : frog.y - rowH;
    if (x === undefined) x = Math.max(padD / 2, Math.min(pondW - padD / 2, frog.x + (Math.random() < 0.5 ? -1 : 1) * padD));
    piano.flashWrong(noteId);
    if (target) sayLetter(getNote(target.note).letter);   // which note it was
    startJump({ point: { x: x, y: y }, wrong: true });
  }

  var offNote = onNote(function (noteId) {
    if (phase !== 'playing') return;
    // Mid-hop is fine (the frog takes off again from wherever it is), but not
    // on the way into the water or while climbing back out.
    if (frog.state === 'sink' || (frog.jump && frog.jump.wrong)) return;
    var target = nextPad();
    if (!target) return;
    if (noteId === target.note) hop(target);
    else leapWrong(noteId);
  });

  // --- Loop ---
  function tick(time) {
    raf = window.requestAnimationFrame(tick);
    var dt = frameAt ? Math.min(0.05, (time - frameAt) / 1000) : 0;
    frameAt = time;
    if (phase !== 'playing' || !pondH) return;
    clock += dt;

    var flow = clock < calmUntil ? 0 : baseFlow * flowMul * rowH;
    var drift = flow * dt;
    pads.forEach(function (p) { p.y += drift; });
    if (frog.jump) {
      frog.jump.fromY += drift;
      if (frog.jump.point) frog.jump.point.y += drift;
    }
    if (frog.state === 'sink') frog.y += drift;
    fillPads();

    if (frog.state === 'jump' && clock - frog.jump.at >= frog.jump.dur) {
      placeFrog();
      land();
    }
    // Still sitting as the pad drifts out at the bottom: in it goes.
    if (frog.state === 'sit' && home.y > pondH - padD * 0.15) splash('Too slow!');
    if (frog.state === 'sink' && clock >= nextAt) {
      if (ending) {
        gameOver();
        return;
      }
      respawn();
    }

    var target = frog.state === 'sink' ? null : nextPad();
    pads = pads.filter(function (p) {
      if (p !== home && p.y > pondH + padD && pads.indexOf(p) < pads.indexOf(home)) {
        p.node.remove();
        return false;
      }
      return true;
    });
    pads.forEach(function (p) {
      placePad(p);
      p.node.classList.toggle('is-next', p === target);
      p.node.classList.toggle('is-sinking', p === home && frog.state === 'sit' && p.y > pondH - padD * 0.85);
    });
    placeFrog();
    placeLane(target);
    setHint(target ? target.note : null);
  }

  // The lane runs from the middle of the next floater down to the bottom of
  // the pond, right over its key.
  function placeLane(target) {
    lane.classList.toggle('is-on', !!target);
    if (!target) return;
    var top = Math.max(0, target.y);
    lane.style.height = Math.max(0, pondH - top).toFixed(1) + 'px';
    lane.style.transform = 'translate(' + padX(target).toFixed(1) + 'px, ' + top.toFixed(1) + 'px)';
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
    withAudio(function () {});   // wake the effects context on the Start press
    measure();
    padLayer.innerHTML = '';
    fxLayer.innerHTML = '';
    pads = [];
    clock = 0;
    hearts = HEARTS;
    score = 0;
    hops = 0;
    streak = 0;
    flowMul = 1;
    ending = false;
    lastNote = '';
    calmUntil = START_CALM_S;
    // The frog starts on a log near the bottom, pads above it.
    home = addPad(pondH - padD * 1.6, true);
    fillPads();
    frog.state = 'sit';
    frog.jump = null;
    frog.rot = 0;
    frog.blinkUntil = 0;
    frogEl.classList.remove('is-sinking');
    stage.classList.remove('is-hurt');
    renderStats();
    overlay.hidden = true;
    frameAt = 0;
    phase = 'playing';
    pads.forEach(placePad);
    placeFrog();
    placeLane(nextPad());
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
    frameAt = 0;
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
    var text = 'The frog made ' + hops + ' hop' + (hops === 1 ? '' : 's') + ' for ' + score.toLocaleString() + ' points. ';
    text += isBest ? 'That is a new best score!' : 'Best: ' + Math.max(best, score).toLocaleString() + '.';
    showOverlay(isBest && score > 0 ? 'New Best!' : 'Game Over', text, 'Play Again', true);
  }

  function onGo() {
    if (phase === 'paused') resume();
    else begin();
  }

  function onKey(event) {
    if (event.key === 'Escape') pause();
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') pause();
  }

  overlayGo.addEventListener('click', onGo);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  if (observer) {
    observer.observe(pond);
    observer.observe(pianoHost);
  } else {
    window.addEventListener('resize', measure);
  }

  // Key presses only play the note; the letter is said on a hop.
  setSpeakOnPlay(false);
  renderStats();
  measure();
  if (opts && opts.skipIntro) begin();
  else showOverlay(INTRO_TITLE, INTRO_TEXT, 'Start', true);
  raf = window.requestAnimationFrame(tick);

  return {
    pause: pause,
    hold: hold,
    release: release,
    isPlaying: function () { return phase === 'playing'; },
    stop: function () {
      setSpeakOnPlay(true);
      window.cancelAnimationFrame(raf);
      offNote();
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', measure);
      if (phoneQuery) {
        if (phoneQuery.removeEventListener) phoneQuery.removeEventListener('change', trimPiano);
        else if (phoneQuery.removeListener) phoneQuery.removeListener(trimPiano);
      }
      overlayGo.removeEventListener('click', onGo);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      setHint(null);
      stage.classList.remove('is-hurt');
      field.innerHTML = '';
      if (overlayArt) overlayArt.classList.remove('is-wide');
    }
  };
}
