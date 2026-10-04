// Balloon Pop: balloons rise from the bottom, each under its piano key (the
// piano sits at the top). Play the key as the balloon reaches the target ring
// to pop it. The closer to the ideal moment, the more points. Balloons that
// get past just float away; a round is a fixed number of balloons.
import { mountPiano } from './piano.js?v=36';
import { onNote } from './input.js?v=8';
import { unlock, sayLetter, setSpeakOnPlay } from './audio.js?v=10';
import { getNote } from './notes.js';
import { getGameSettings } from './game-settings.js?v=4';
import { recordScore } from './progress.js?v=2';

var GAME_ID = 'balloon-pop';
var ROUND = 20;           // balloons per round

// Seconds from a balloon appearing to reaching the target, and between balloons.
var RISE_S = { slow: 4.4, normal: 3.4, fast: 2.6 };
var INTERVAL_S = { slow: 2.2, normal: 1.6, fast: 1.2 };

// Timing grades: how far (s) from the ideal moment the key was played.
// Best first; anything later than the last one is a miss.
var GRADES = [
  { id: 'amazing', label: 'Amazing!', window: 0.05, points: 120 },
  { id: 'perfect', label: 'Perfect!', window: 0.10, points: 100 },
  { id: 'great', label: 'Great Job!', window: 0.18, points: 70 },
  { id: 'good', label: 'Good!', window: 0.28, points: 40 },
  { id: 'almost', label: 'Almost!', window: 0.38, points: 15 }
];
var HIT_WINDOW = GRADES[GRADES.length - 1].window;
var EARLY_WINDOW = 1.1;   // right key this early says "Too early" (balloon stays)
var AWAY_S = 1.2;         // a missed balloon's float-away

// Special items, rolled per balloon in place of a plain one. At most one is
// up at a time, and never among the first couple of balloons. They're played
// on their key with the same timing grades, plus a reward.
var SPECIALS = [
  { id: 'star', chance: 0.04, name: 'golden star' },   // rarest: double points + bonus
  { id: 'coin', chance: 0.08, name: 'coin bubble' },   // coins
  { id: 'note', chance: 0.08, name: 'note bubble' }    // bonus points
];
var STAR_BONUS = 250;
var NOTE_BONUS = 150;
var COIN_REWARD = 5;
var ROUND_BANNER_MS = 2800; // end-of-round message; the next round starts just after
var GOLD = ['#ffd23f', '#d99a00'];

// One color per letter, so each key's balloons always match.
var COLORS = {
  C: ['#ff5a5f', '#c9373c'],
  D: ['#ff9f43', '#cf7420'],
  E: ['#ffc93c', '#c99512'],
  F: ['#3ccf7a', '#1f9a52'],
  G: ['#4aa3ff', '#2472c8'],
  A: ['#9b5cf6', '#6f36c7'],
  B: ['#ff7ab6', '#cc4d88']
};

// Balloon drawing (viewBox 0 0 100 170); the body's center is at BODY_Y.
var VIEW_H = 170;
var BODY_Y = 60;
var BODY_R = 56;          // half the body height
function balloonHtml(letter, showLetter) {
  return '<svg viewBox="0 0 100 ' + VIEW_H + '" aria-hidden="true">' +
    '<path class="balloon-string" d="M50 126 C43 138 57 147 50 158 C46 164 52 168 50 170"/>' +
    '<path class="balloon-knot" d="M45 114 L55 114 L61 126 Q50 129 39 126 Z"/>' +
    '<path class="balloon-body" d="M50 4 C79 4 97 27 97 56 C97 88 73 111 55 116 L45 116 C27 111 3 88 3 56 C3 27 21 4 50 4 Z"/>' +
    '<path class="balloon-shade" d="M14 70 C18 96 38 111 50 114 C34 104 22 88 20 62 Z"/>' +
    '<ellipse class="balloon-shine" cx="70" cy="30" rx="9" ry="15" transform="rotate(-28 70 30)"/>' +
    (showLetter ? '<text class="balloon-letter" x="50" y="' + (BODY_Y + 2) + '" text-anchor="middle" dominant-baseline="central">' + letter + '</text>' : '') +
  '</svg>';
}

// Five-point star around the body center, drawn with a fat round stroke so the
// points come out soft, like a foil balloon.
var STAR_PATH = (function () {
  var pts = [];
  for (var i = 0; i < 10; i += 1) {
    var r = i % 2 ? 21 : 46;
    var a = -Math.PI / 2 + i * Math.PI / 5;
    pts.push((50 + r * Math.cos(a)).toFixed(1) + ' ' + (BODY_Y + 4 + r * Math.sin(a)).toFixed(1));
  }
  return 'M' + pts.join(' L') + ' Z';
})();

// Small four-point twinkle centered on (x, y).
function twinkle(x, y, r, delay) {
  var q = r * 0.18;
  return '<path class="star-twinkle" style="animation-delay:' + delay + 's" d="M' + x + ' ' + (y - r) +
    ' Q' + (x + q) + ' ' + (y - q) + ' ' + (x + r) + ' ' + y +
    ' Q' + (x + q) + ' ' + (y + q) + ' ' + x + ' ' + (y + r) +
    ' Q' + (x - q) + ' ' + (y + q) + ' ' + (x - r) + ' ' + y +
    ' Q' + (x - q) + ' ' + (y - q) + ' ' + x + ' ' + (y - r) + ' Z"/>';
}

function starHtml(letter, showLetter) {
  return '<svg viewBox="0 0 100 ' + VIEW_H + '" aria-hidden="true">' +
    '<path class="balloon-string" d="M50 96 C43 114 57 132 50 150 C46 160 52 166 50 170"/>' +
    '<path class="star-body" d="' + STAR_PATH + '"/>' +
    '<ellipse class="balloon-shine" cx="60" cy="42" rx="6" ry="10" transform="rotate(-30 60 42)"/>' +
    (showLetter ? '<text class="balloon-letter" x="50" y="' + (BODY_Y + 8) + '" text-anchor="middle" dominant-baseline="central">' + letter + '</text>' : '') +
    twinkle(92, 18, 9, 0) + twinkle(6, 34, 7, 0.45) + twinkle(90, 96, 6, 0.9) +
  '</svg>';
}

// A soap bubble (no string) holding a coin or a music note.
function bubbleHtml(kind, letter, showLetter) {
  var inside = kind === 'coin'
    ? '<image class="bubble-coin" href="assets/Coin.png" x="25" y="35" width="50" height="50"/>'
    : '<g class="bubble-note">' +
        '<path d="M54 36 L54 76" stroke-width="6" stroke-linecap="round"/>' +
        '<path class="bubble-note-fill" d="M52 34 C62 38 72 44 70 58 C68 50 62 47 56 46 Z"/>' +
        '<ellipse class="bubble-note-fill" cx="45" cy="78" rx="12" ry="9" transform="rotate(-22 45 78)"/>' +
      '</g>';
  return '<svg viewBox="0 0 100 ' + VIEW_H + '" aria-hidden="true">' +
    '<g class="bubble-orb">' +
      '<circle class="bubble-fill" cx="50" cy="' + BODY_Y + '" r="46"/>' +
      inside +
      '<path class="bubble-rim-a" d="M6.8 44.3 A46 46 0 0 1 58 14.7"/>' +
      '<path class="bubble-rim-b" d="M93.2 75.7 A46 46 0 0 1 65.7 103.2"/>' +
      '<circle class="bubble-edge" cx="50" cy="' + BODY_Y + '" r="46"/>' +
      '<ellipse class="balloon-shine" cx="68" cy="32" rx="7" ry="12" transform="rotate(-38 68 32)"/>' +
    '</g>' +
    (showLetter ? '<g class="bubble-tag"><circle cx="50" cy="122" r="15"/>' +
      '<text x="50" y="123" text-anchor="middle" dominant-baseline="central">' + letter + '</text></g>' : '') +
  '</svg>';
}

// Short sounds made on the fly (own context, at the piano volume).
var popCtx = null;
function popVolume() {
  try {
    var value = localStorage.getItem('piano-pogo-volume-piano');
    var volume = Number(value);
    return value !== null && isFinite(volume) ? Math.max(0, Math.min(100, volume)) / 100 : 0.75;
  } catch (err) { return 0.75; }
}
// Created/resumed on the Start click so the first pop isn't silent.
function popContext() {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!popCtx) popCtx = new AC();
  if (popCtx.state !== 'running') popCtx.resume();
  return popCtx;
}
function withAudio(draw) {
  var ac = popContext();
  var vol = popVolume();
  if (ac && vol > 0) draw(ac, ac.currentTime + 0.005, vol);
}

function tone(ac, at, freq, dur, type, level) {
  var osc = ac.createOscillator();
  var gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

// Balloon: see popSound. pan places it left/right to match the balloon.
function playPop(pan) {
  withAudio(function (ac, now, vol) { popSound(ac, now, vol, pan); });
}

// Golden star: pop, then a rising sparkle arpeggio.
function playStar() {
  withAudio(function (ac, now, vol) {
    popSound(ac, now, vol);
    [1047, 1319, 1568, 2093, 2637].forEach(function (f, i) {
      tone(ac, now + 0.05 + i * 0.065, f, 0.45, 'triangle', 0.16 * vol);
    });
  });
}

// Bubble: a soft rising "bloop", then a coin ding or a two-note chime.
function playBubble(kind) {
  withAudio(function (ac, now, vol) {
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.1);
    gain.gain.setValueAtTime(0.28 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.14);
    if (kind === 'coin') {
      tone(ac, now + 0.08, 988, 0.09, 'square', 0.07 * vol);
      tone(ac, now + 0.16, 1319, 0.35, 'square', 0.07 * vol);
    } else {
      tone(ac, now + 0.08, 784, 0.4, 'triangle', 0.2 * vol);
      tone(ac, now + 0.18, 1175, 0.5, 'triangle', 0.2 * vol);
    }
  });
}

// Noise that dies away exponentially: tau (s) is the decay time constant.
function decayingNoise(ac, seconds, tau) {
  var length = Math.floor(ac.sampleRate * seconds);
  var buffer = ac.createBuffer(1, length, ac.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * tau));
  }
  var source = ac.createBufferSource();
  source.buffer = buffer;
  return source;
}

function filtered(ac, source, type, freq, q, level, out) {
  var filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  var gain = ac.createGain();
  gain.gain.value = level;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
}

// Balloon pop, in layers: a sharp rubbery snap (bright noise, gone in ~15ms),
// a soft low "whump" of air, and a quick cartoon "pop" that drops in pitch.
// Each pop is pitched a little differently so a run of them doesn't sound canned.
// pan: -1 (left) .. 1 (right), from the balloon's place on screen.
function popSound(ac, now, vol, pan) {
  var vary = 0.88 + Math.random() * 0.24;
  var out = ac.createGain();
  out.gain.value = vol;
  if (pan && ac.createStereoPanner) {
    var panner = ac.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan)) * 0.6;
    out.connect(panner);
    panner.connect(ac.destination);
  } else {
    out.connect(ac.destination);
  }

  var snap = decayingNoise(ac, 0.07, 0.012);
  filtered(ac, snap, 'highpass', 1400 * vary, 0.6, 0.5, out);
  snap.start(now);

  var air = decayingNoise(ac, 0.14, 0.035);
  filtered(ac, air, 'lowpass', 520 * vary, 0.9, 0.9, out);
  air.start(now);

  var osc = ac.createOscillator();
  var body = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1100 * vary, now);
  osc.frequency.exponentialRampToValueAtTime(240 * vary, now + 0.035);
  body.gain.setValueAtTime(0.0001, now);
  body.gain.exponentialRampToValueAtTime(0.32, now + 0.003);
  body.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
  osc.connect(body);
  body.connect(out);
  osc.start(now);
  osc.stop(now + 0.08);
}

function emptyTally() {
  var tally = { miss: 0 };
  GRADES.forEach(function (g) { tally[g.id] = 0; });
  SPECIALS.forEach(function (s) { tally[s.id] = 0; });
  return tally;
}

function div(className) {
  var node = document.createElement('div');
  node.className = className;
  return node;
}

// Background clouds drifting behind the whole page at three depths:
// far ones are small, faint, soft and slow; near ones are big, clear and faster.
var CLOUD_IMAGES = [1, 2, 3, 4].map(function (n) { return 'assets/games/clouds/cloud-' + n + '.png'; });
var CLOUD_DEPTHS = [
  { count: 4, width: [110, 170], opacity: [0.35, 0.5], blur: 1.6, speed: [110, 150], top: [0, 70] },
  { count: 3, width: [190, 270], opacity: [0.55, 0.7], blur: 0.6, speed: [75, 100], top: [8, 85] },
  { count: 2, width: [300, 400], opacity: [0.75, 0.88], blur: 0, speed: [50, 65], top: [25, 90] }
];

function between(range) {
  return range[0] + Math.random() * (range[1] - range[0]);
}

function cloudLayer() {
  var layer = div('balloon-clouds');
  layer.setAttribute('aria-hidden', 'true');
  var images = CLOUD_IMAGES.slice().sort(function () { return Math.random() - 0.5; });
  var next = 0;
  CLOUD_DEPTHS.forEach(function (depth, level) {
    for (var i = 0; i < depth.count; i += 1) {
      var img = document.createElement('img');
      img.className = 'balloon-cloud';
      img.src = images[next++ % images.length];
      img.alt = '';
      var duration = between(depth.speed);
      img.style.setProperty('--w', between(depth.width).toFixed(0) + 'px');
      img.style.setProperty('--top', between(depth.top).toFixed(1) + '%');
      img.style.setProperty('--opacity', between(depth.opacity).toFixed(2));
      img.style.setProperty('--blur', depth.blur + 'px');
      img.style.setProperty('--dur', duration.toFixed(1) + 's');
      // Negative delay: start somewhere along the path, not all off-screen left.
      img.style.setProperty('--delay', (-Math.random() * duration).toFixed(1) + 's');
      img.style.setProperty('--x', (Math.random() * 100).toFixed(1) + 'vw');
      img.style.setProperty('--bob', (3 + Math.random() * 4).toFixed(1) + 's');
      if (Math.random() < 0.5) img.classList.add('is-flipped');
      img.style.zIndex = String(level);
      layer.appendChild(img);
    }
  });
  return layer;
}

var INTRO_TITLE = 'Balloon Pop';
var INTRO_TEXT = 'Balloons float up to the piano! Play each balloon\'s key just as it reaches its ring to pop it. The closer your timing, the more points! Watch for golden stars and bubbles for bonus points and coins.';

// opts.skipIntro: jump straight into play (game.js sets it once the intro has been seen).
export function startBalloonPop(stage, opts) {
  var settings = getGameSettings();
  var pool = settings.treble.map(function (l) { return 'treble_' + l.toLowerCase(); })
    .concat(settings.bass.map(function (l) { return 'bass_' + l.toLowerCase(); }));
  var hasTreble = settings.treble.length > 0;
  var hasBass = settings.bass.length > 0;
  var riseS = RISE_S[settings.speed] || RISE_S.normal;
  var intervalS = INTERVAL_S[settings.speed] || INTERVAL_S.normal;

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

  // --- Scene ---
  field.innerHTML = '';
  var sky = div('balloon-sky');
  var targetLine = div('balloon-target-line');
  var ringLayer = div('balloon-rings');
  var balloonLayer = div('balloon-layer');
  var fxLayer = div('balloon-fx');
  sky.appendChild(targetLine);
  sky.appendChild(ringLayer);
  sky.appendChild(balloonLayer);
  sky.appendChild(fxLayer);
  field.appendChild(sky);
  var clouds = cloudLayer();
  document.body.insertBefore(clouds, document.querySelector('.app-screen'));

  var piano = mountPiano(pianoHost, { range: hasTreble && hasBass ? 'both' : hasBass ? 'bass' : 'treble' });
  piano.setKeyLetters(settings.showKeyLetters);
  heartsEl.hidden = true;

  // Phones: show only the keys chosen in Game Settings, so each one is big enough to tap.
  // Black keys stay only between two neighbouring chosen keys, re-spaced to match.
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
      // Boards share the width in proportion to their key count, so every key is the same size.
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

  // Coins won this round sit next to the score (removed again in stop()).
  var scorePill = scoreEl.parentNode;
  var coinsPill = document.createElement('span');
  coinsPill.className = 'game-coins';
  coinsPill.innerHTML = '<img src="assets/Coin.png" alt="" width="30" height="30"><strong>0</strong>';
  var coinsEl = coinsPill.querySelector('strong');
  scorePill.parentNode.insertBefore(coinsPill, scorePill);
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (overlayArt) {
    overlayArt.src = 'assets/games/balloon-pop.png';
    overlayArt.classList.add('is-wide');
  }

  // Target rings, one under each key that can get balloons.
  var rings = {};
  pool.forEach(function (noteId) {
    var ring = div('balloon-ring');
    ring.setAttribute('data-note', noteId);
    ring.style.setProperty('--balloon', COLORS[getNote(noteId).letter][0]);
    ringLayer.appendChild(ring);
    rings[noteId] = ring;
  });

  // --- Layout (px, measured from the piano keys) ---
  var columns = {};         // noteId -> center x
  var fieldH = 0;
  var balloonW = 60;
  var balloonH = 102;
  var targetY = 70;         // where a balloon's body center should be when played

  function measure() {
    var fieldRect = sky.getBoundingClientRect();
    if (!fieldRect.width) return;
    fieldH = fieldRect.height;
    var keyW = 60;
    pool.forEach(function (noteId) {
      var key = pianoHost.querySelector('.piano-key[data-note="' + noteId + '"]');
      if (!key) return;
      var r = key.getBoundingClientRect();
      columns[noteId] = r.left + r.width / 2 - fieldRect.left;
      keyW = r.width;
    });
    balloonW = Math.max(20, Math.min(84, keyW * 0.86, fieldH * 0.22));
    balloonH = balloonW * VIEW_H / 100;
    var bodyHalf = balloonH * BODY_R / VIEW_H;
    // Clear space between the keys and the top of the target rings.
    targetY = bodyHalf + Math.max(28, Math.min(56, fieldH * 0.07));
    sky.style.setProperty('--balloon-w', balloonW.toFixed(1) + 'px');
    // Ring hugs the balloon body (94 of 100 wide) so neighbouring keys' rings don't overlap.
    sky.style.setProperty('--ring-w', Math.min(keyW - 2, balloonW * 0.94 + 8).toFixed(1) + 'px');
    sky.style.setProperty('--ring-h', (bodyHalf * 2 + 8).toFixed(1) + 'px');
    targetLine.style.top = targetY.toFixed(1) + 'px';
    pool.forEach(function (noteId) {
      var x = columns[noteId];
      if (x === undefined) return;
      rings[noteId].style.transform = 'translate(' + x.toFixed(1) + 'px, ' + targetY.toFixed(1) + 'px)';
    });
  }

  var observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  if (observer) {
    observer.observe(sky);
    observer.observe(pianoHost);
  } else {
    window.addEventListener('resize', measure);
  }

  // --- State ---
  var phase = 'ready';      // ready | playing | paused | over
  var clock = 0;            // game seconds; only runs while playing
  var frameAt = 0;          // performance.now() of the last frame
  var raf = 0;
  var balloons = [];
  var spawned = 0;
  var nextSpawnAt = 0;
  var score = 0;
  var coins = 0;
  var coinsShown = 0;       // catches up with coins when the flying coin lands
  var tally = emptyTally();
  var hintNote = null;
  var endTimer = 0;
  var nextRoundTimer = 0;
  var nextRoundOnResume = false;

  function renderStats() {
    scoreEl.textContent = score.toLocaleString();
    coinsEl.textContent = String(coinsShown);
    coinsPill.setAttribute('aria-label', coinsShown + ' coins this round');
  }

  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }

  function setHint(noteId) {
    var next = settings.showKeys ? noteId : null;
    if (next === hintNote) return;
    hintNote = next;
    piano.setHint(next);
  }

  // Body center y at game time t (it keeps rising after the ideal moment).
  function balloonY(b, t) {
    var startY = fieldH + balloonH * (BODY_Y / VIEW_H) + 8;
    return targetY + (startY - targetY) * (b.idealAt - t) / riseS;
  }

  function rollKind() {
    if (spawned < 2) return 'plain';
    if (balloons.some(function (b) { return b.state === 'rising' && b.kind !== 'plain'; })) return 'plain';
    var r = Math.random();
    for (var i = 0; i < SPECIALS.length; i += 1) {
      if (r < SPECIALS[i].chance) return SPECIALS[i].id;
      r -= SPECIALS[i].chance;
    }
    return 'plain';
  }

  function spawn() {
    var noteId = pool[Math.floor(Math.random() * pool.length)];
    var letter = getNote(noteId).letter;
    var kind = rollKind();
    var node = div('balloon is-' + kind);
    var colors = kind === 'star' ? GOLD : COLORS[letter];
    node.style.setProperty('--balloon', colors[0]);
    node.style.setProperty('--balloon-dark', colors[1]);
    node.innerHTML = kind === 'star' ? starHtml(letter, settings.showLetters)
      : kind === 'plain' ? balloonHtml(letter, settings.showLetters)
      : bubbleHtml(kind, letter, settings.showLetters);
    balloonLayer.appendChild(node);
    var b = { note: noteId, kind: kind, idealAt: clock + riseS, node: node, state: 'rising', y: 0, earlyAt: -Infinity, sway: Math.random() * Math.PI * 2 };
    balloons.push(b);
    spawned += 1;
    place(b);
  }

  function place(b) {
    var x = columns[b.note];
    if (x === undefined) return;
    var drift = 0;
    if (b.state === 'away') {
      var s = clock - b.resolvedAt;
      drift = Math.sin(b.sway + s * 3) * 10 + s * 36 * (b.sway > Math.PI ? 1 : -1);
    } else {
      drift = Math.sin(b.sway + clock * 2.2) * 2.5;
    }
    b.y = balloonY(b, clock);
    var left = x - balloonW / 2 + drift;
    var top = b.y - balloonH * BODY_Y / VIEW_H;
    b.node.style.transform = 'translate(' + left.toFixed(1) + 'px, ' + top.toFixed(1) + 'px)';
  }

  // Highest spot (smallest y) a label may start at: the sky clips at the piano,
  // and the label is centered on y and drifts up about its own height as it fades.
  var FEEDBACK_MIN_Y = 64;

  function feedback(x, y, text, kind) {
    y = Math.max(y, FEEDBACK_MIN_Y);
    var tag = div('balloon-feedback is-' + kind);
    tag.textContent = text;
    tag.style.left = x.toFixed(1) + 'px';
    tag.style.top = y.toFixed(1) + 'px';
    fxLayer.appendChild(tag);
    window.setTimeout(function () { tag.remove(); }, 1000);
  }

  // Confetti bits flying out from (x, y). variant: '' (balloon scraps),
  // 'is-gold' (star sparkles) or 'is-bubble' (soapy droplets).
  function burst(x, y, color, variant, count, reach) {
    var group = div('balloon-burst' + (variant ? ' ' + variant : ''));
    group.style.left = x.toFixed(1) + 'px';
    group.style.top = y.toFixed(1) + 'px';
    group.style.setProperty('--balloon', color);
    count = count || 10;
    for (var i = 0; i < count; i += 1) {
      var bit = document.createElement('span');
      var angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      var dist = balloonW * (reach || 1) * (0.7 + Math.random() * 0.5);
      bit.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      bit.style.setProperty('--dy', (Math.sin(angle) * dist).toFixed(1) + 'px');
      group.appendChild(bit);
    }
    fxLayer.appendChild(group);
    window.setTimeout(function () { group.remove(); }, 900);
  }

  // A one-shot effect element in the sky, removed after ms.
  function fx(className, x, y, ms, text) {
    var node = div(className);
    if (text) node.textContent = text;
    if (x !== null) node.style.left = x.toFixed(1) + 'px';
    if (y !== null) node.style.top = y.toFixed(1) + 'px';
    fxLayer.appendChild(node);
    window.setTimeout(function () { node.remove(); }, ms);
    return node;
  }

  // Golden star: shockwave, sparkle burst, a glitter shower over the whole
  // sky, a golden flash and a banner.
  function starEffects(x, y, bonus) {
    fx('balloon-shock', x, y, 800);
    burst(x, y, GOLD[0], 'is-gold', 16, 1.9);
    if (!reduceMotion) {
      var width = sky.clientWidth;
      for (var i = 0; i < 26; i += 1) {
        var glitter = fx('balloon-glitter', Math.random() * width, -12, 2400, '✦');
        glitter.style.setProperty('--fall', (fieldH * (0.55 + Math.random() * 0.5)).toFixed(0) + 'px');
        glitter.style.setProperty('--drift', ((Math.random() - 0.5) * 80).toFixed(0) + 'px');
        glitter.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's';
        glitter.style.fontSize = (12 + Math.random() * 16).toFixed(0) + 'px';
      }
    }
    fx('balloon-flash', null, null, 900);
    fx('balloon-banner', null, null, 1700, 'Golden Star! +' + bonus);
  }

  // Sends a copy of an icon from the sky to a HUD element, then calls done.
  function flyTo(html, fromX, fromY, target, done) {
    var node = div('balloon-flyer');
    node.innerHTML = html;
    var stageRect = stage.getBoundingClientRect();
    var skyRect = sky.getBoundingClientRect();
    var to = target.getBoundingClientRect();
    var x0 = skyRect.left - stageRect.left + fromX;
    var y0 = skyRect.top - stageRect.top + fromY;
    var x1 = to.left + to.width / 2 - stageRect.left;
    var y1 = to.top + to.height / 2 - stageRect.top;
    if (reduceMotion || typeof node.animate !== 'function') {
      done();
      return;
    }
    stage.appendChild(node);
    function at(x, y, s) {
      return 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) translate(-50%, -50%) scale(' + s + ')';
    }
    var anim = node.animate([
      { transform: at(x0, y0, 0.6), opacity: 0 },
      { transform: at(x0, y0 - 34, 1.4), opacity: 1, offset: 0.28 },
      { transform: at(x1, y1, 0.55), opacity: 1 }
    ], { duration: 900, easing: 'cubic-bezier(0.55, 0, 0.3, 1)' });
    anim.onfinish = function () {
      node.remove();
      done();
    };
  }

  function pop(b, grade) {
    b.state = 'popped';
    b.resolvedAt = clock;
    sayLetter(getNote(b.note).letter);
    tally[grade.id] += 1;
    var x = columns[b.note] || 0;
    var points = grade.points;
    b.node.classList.add('is-popped');
    window.setTimeout(function () { b.node.remove(); }, 420);

    if (b.kind === 'star') {
      var bonus = grade.points + STAR_BONUS;   // double the grade's points, plus a bonus
      points += bonus;
      playStar();
      starEffects(x, b.y, bonus);
    } else if (b.kind === 'coin') {
      playBubble('coin');
      burst(x, b.y, '#bff3ff', 'is-bubble', 12, 1.2);
      coins += COIN_REWARD;
      feedback(x, b.y + balloonH * 0.3, '+' + COIN_REWARD + ' coins', 'coin');
      flyTo('<img src="assets/Coin.png" alt="">', x, b.y, coinsPill, function () {
        coinsShown = coins;
        renderStats();
        bump(coinsPill);
      });
    } else if (b.kind === 'note') {
      points += NOTE_BONUS;
      playBubble('note');
      burst(x, b.y, '#bff3ff', 'is-bubble', 12, 1.2);
      feedback(x, b.y + balloonH * 0.3, '+' + NOTE_BONUS + ' bonus', 'bonus');
      flyTo('<svg viewBox="30 30 45 60"><path d="M54 36 L54 76" stroke="#7b4dff" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M52 34 C62 38 72 44 70 58 C68 50 62 47 56 46 Z" fill="#7b4dff"/>' +
        '<ellipse cx="45" cy="78" rx="12" ry="9" transform="rotate(-22 45 78)" fill="#7b4dff"/></svg>',
        x, b.y, scorePill, function () { bump(scorePill); });
    } else {
      playPop(sky.clientWidth ? x / sky.clientWidth * 2 - 1 : 0);
      burst(x, b.y, COLORS[getNote(b.note).letter][0]);
    }
    if (b.kind !== 'plain') tally[b.kind] += 1;
    score += points;
    renderStats();
    feedback(x, b.y - balloonH * 0.2, grade.label, grade.id);
    var ring = rings[b.note];
    if (ring) {
      ring.classList.remove('is-hit');
      void ring.offsetWidth;
      ring.classList.add('is-hit');
    }
  }

  function miss(b) {
    b.state = 'away';
    b.resolvedAt = clock;
    sayLetter(getNote(b.note).letter);  // tells the player which note it was
    tally.miss += 1;
    b.node.classList.add('is-away');
    feedback(columns[b.note] || 0, targetY + balloonH * 0.15, 'Miss', 'miss');
  }

  function gradeFor(offset) {
    var off = Math.abs(offset);
    for (var i = 0; i < GRADES.length; i += 1) {
      if (off <= GRADES[i].window) return GRADES[i];
    }
    return null;
  }

  // The unresolved balloon for this note that's closest to its ideal moment.
  function closestBalloon(noteId, t) {
    var best = null;
    balloons.forEach(function (b) {
      if (b.state !== 'rising' || b.note !== noteId) return;
      if (!best || Math.abs(t - b.idealAt) < Math.abs(t - best.idealAt)) best = b;
    });
    return best;
  }

  var offNote = onNote(function (noteId) {
    if (phase !== 'playing') return;
    // Time of the press, not of the last frame.
    var t = clock + Math.min(0.05, (performance.now() - frameAt) / 1000);
    var b = closestBalloon(noteId, t);
    if (!b) return;
    var offset = t - b.idealAt;
    var grade = gradeFor(offset);
    if (grade) {
      pop(b, grade);
    } else if (offset < 0 && -offset <= EARLY_WINDOW && clock - b.earlyAt > 0.5) {
      b.earlyAt = clock;
      feedback(columns[b.note] || 0, Math.max(targetY + balloonH * 0.3, b.y - balloonH * 0.55), 'Too Early', 'early');
    }
  });

  function tick(time) {
    raf = window.requestAnimationFrame(tick);
    var dt = frameAt ? Math.min(0.05, (time - frameAt) / 1000) : 0;
    frameAt = time;
    if (phase !== 'playing') return;
    clock += dt;

    if (spawned < ROUND && clock >= nextSpawnAt) {
      spawn();
      nextSpawnAt = clock + intervalS * (0.85 + Math.random() * 0.3);
    }

    var next = null;
    balloons.forEach(function (b) {
      if (b.state === 'rising') {
        if (clock - b.idealAt > HIT_WINDOW) miss(b);
        else if (!next || b.idealAt < next.idealAt) next = b;
      }
      if (b.state !== 'popped') place(b);
    });
    balloons = balloons.filter(function (b) {
      if (b.state === 'popped' && clock - b.resolvedAt > 0.4) return false;
      if (b.state === 'away' && clock - b.resolvedAt > AWAY_S) {
        b.node.remove();
        return false;
      }
      return true;
    });

    // Rings glow while a balloon is in reach.
    pool.forEach(function (noteId) {
      var near = balloons.some(function (b) {
        return b.state === 'rising' && b.note === noteId && Math.abs(clock - b.idealAt) <= HIT_WINDOW;
      });
      rings[noteId].classList.toggle('is-near', near);
    });

    setHint(next ? next.note : null);

    if (spawned >= ROUND && !balloons.some(function (b) { return b.state === 'rising'; }) && !endTimer) {
      endTimer = window.setTimeout(roundOver, 900);
    }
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

  function clearBalloons() {
    balloons.forEach(function (b) { b.node.remove(); });
    balloons = [];
    fxLayer.innerHTML = '';
    stage.querySelectorAll('.balloon-flyer').forEach(function (node) { node.remove(); });
  }

  function begin() {
    unlock();
    popContext();
    window.clearTimeout(endTimer);
    endTimer = 0;
    clearBalloons();
    clock = 0;
    spawned = 0;
    nextSpawnAt = 0.4;
    score = 0;
    coins = 0;
    coinsShown = 0;
    tally = emptyTally();
    renderStats();
    measure();
    overlay.hidden = true;
    phase = 'playing';
  }

  function pause() {
    if (phase === 'over') {
      // Between rounds: hold the next round until they resume.
      window.clearTimeout(nextRoundTimer);
      nextRoundTimer = 0;
      nextRoundOnResume = true;
    } else if (phase !== 'playing') {
      return;
    }
    phase = 'paused';
    setHint(null);
    // Pause brings back the opening panel (how to play), with Resume.
    showOverlay(INTRO_TITLE, INTRO_TEXT, 'Resume', true);
  }

  function resume() {
    overlay.hidden = true;
    if (nextRoundOnResume) {
      nextRoundOnResume = false;
      begin();
      return;
    }
    frameAt = 0;
    phase = 'playing';
  }

  // Settings open: freeze (or hold the next round) without the Paused popup;
  // release() carries on.
  var held = false;
  function hold() {
    if (phase === 'over') {
      window.clearTimeout(nextRoundTimer);
      nextRoundTimer = 0;
      nextRoundOnResume = true;
    } else if (phase !== 'playing') {
      return;
    }
    held = true;
    phase = 'paused';
    setHint(null);
  }
  function release() {
    if (!held) return;
    held = false;
    if (phase === 'paused' && overlay.hidden) resume();
  }

  // End of a round: a big message that fades on its own, then the next round
  // starts by itself (nothing to dismiss).
  function roundOver() {
    endTimer = 0;
    if (phase !== 'playing') return;
    phase = 'over';
    setHint(null);
    var isBest = recordScore(GAME_ID, score) && score > 0;
    var banner = div('balloon-banner is-round' + (isBest ? ' is-best' : ''));
    banner.innerHTML = '<span></span><small></small>';
    banner.firstChild.textContent = isBest ? 'New Best Score!' : 'Round Complete!';
    banner.lastChild.textContent = score.toLocaleString() + ' points' + (coins ? '  ·  +' + coins + ' coins' : '');
    fxLayer.appendChild(banner);
    window.setTimeout(function () { banner.remove(); }, ROUND_BANNER_MS);
    nextRoundTimer = window.setTimeout(function () {
      nextRoundTimer = 0;
      if (phase === 'over') begin();
    }, ROUND_BANNER_MS + 400);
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

  // Key presses just play the note (stray presses stay quiet); the letter is
  // said on pop/miss, if "Say the letter out loud" is on.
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
      window.clearTimeout(endTimer);
      window.clearTimeout(nextRoundTimer);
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
      heartsEl.hidden = false;
      clouds.remove();
      coinsPill.remove();
      stage.querySelectorAll('.balloon-flyer').forEach(function (node) { node.remove(); });
      if (overlayArt) overlayArt.classList.remove('is-wide');
    }
  };
}
