// Star Catcher: one note at a time on the staff (a grand staff when both clefs
// are on in the game settings), with the letter buttons underneath. A right
// answer turns the note into a shooting star that drops through the mouth of
// a jar at the bottom of the screen. A full jar makes room for a new one; once
// the row of jars is full, stars fall to the ground beside the jars and pile up
// around and on top of them (never in front). Any star at rest can be picked
// up and dropped into a jar or onto the heap.
// Letters are shared by both clefs: the one "A" button answers a treble A or a
// bass A. Piano keys (on screen or MIDI) answer too, by their letter.
import { mountStaff } from './staff.js?v=55';
import { onNote } from './input.js?v=8';
import { play, unlock, sayLetter, setSpeakOnPlay } from './audio.js?v=10';
import { getNote } from './notes.js';
import { NOTE_LETTERS, getGameSettings } from './game-settings.js?v=4';
import { recordScore } from './progress.js?v=2';

var GAME_ID = 'star-catcher';
var ART = 'assets/games/star-catcher/';

var POINTS = 10;          // right on the first try
var RETRY_POINTS = 5;     // right after a wrong letter, or with Help on

// Each caught star is one of these (rolled on a right answer, by weight). The
// colours add a little to the score; the rare ones add a lot, plus coins.
// Rare kinds only come from a first-try answer without Help.
var STAR_KINDS = [
  { id: 'gold', weight: 80, bonus: 0, coins: 0 },
  { id: 'blue', weight: 5, bonus: 2, coins: 0 },
  { id: 'pink', weight: 4, bonus: 3, coins: 0 },
  { id: 'green', weight: 3.5, bonus: 3, coins: 0 },
  { id: 'purple', weight: 2.5, bonus: 5, coins: 0 },
  { id: 'glitter', weight: 2.5, bonus: 15, coins: 1, rare: true, name: 'Golden star!' },
  { id: 'rainbow', weight: 0.8, bonus: 30, coins: 3, rare: true, name: 'Rainbow star!' }
];
function rollStar(allowRare) {
  var pool = STAR_KINDS.filter(function (k) { return allowRare || !k.rare; });
  var total = pool.reduce(function (s, k) { return s + k.weight; }, 0);
  var r = Math.random() * total;
  for (var i = 0; i < pool.length; i += 1) {
    r -= pool[i].weight;
    if (r <= 0) return pool[i];
  }
  return pool[0];
}
var JAR_BONUS = 50;       // filling a jar
// Seconds from a right answer to the next note, scaled by the speed setting.
var NEXT_NOTE_S = 0.6;
var PACE = { slow: 1.35, normal: 1, fast: 0.7 };

// --- Jar geometry, as fractions of jar.png (420 x 406) ---
var JAR_ASPECT = 406 / 420;           // height / width
var MOUTH_Y = 0.07;                   // middle of the opening
var STAR_D = 0.19;                    // a star inside a jar, fraction of jar width
// Inside of the glass, traced from jar.png less the thickness of the glass:
// [y, half-width from the middle] (y of height, half of width), from the
// opening, down the neck, out over the shoulder and down to the floor.
var INSIDE = [[0, 0.29], [0.19, 0.29], [0.22, 0.31], [0.24, 0.335], [0.26, 0.36], [0.28, 0.38], [0.3, 0.4], [0.335, 0.425], [0.375, 0.44], [0.43, 0.457], [0.55, 0.47], [0.65, 0.47], [0.75, 0.455], [0.82, 0.43], [0.86, 0.4], [0.885, 0.35]];
var MOUTH_HALF = INSIDE[0][1];
// Outside of the glass, as seen from above (for the heap on the ground):
// [y, half-width], across the lip and out over the shoulder to the widest point.
var OUTSIDE = [[0.01, 0.35], [0.2, 0.35], [0.24, 0.39], [0.28, 0.43], [0.33, 0.46], [0.4, 0.48], [0.5, 0.495]];

// Top of the jar's outside (fraction of its height) at dx jar widths from the
// middle, or -1 when clear of it.
function outsideTop(dx) {
  for (var i = 1; i < OUTSIDE.length; i += 1) {
    var a = OUTSIDE[i - 1];
    var b = OUTSIDE[i];
    if (dx <= a[1]) return a[0];
    if (dx <= b[1]) return a[0] + (b[0] - a[0]) * (dx - a[1]) / (b[1] - a[1]);
  }
  return -1;
}

// Half-width of the inside at y (fraction of height), or -1 below the floor.
// Above the opening it's the opening.
function insideHalf(y) {
  if (y <= 0) return MOUTH_HALF;
  for (var i = 1; i < INSIDE.length; i += 1) {
    var a = INSIDE[i - 1];
    var b = INSIDE[i];
    if (y <= b[0]) return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
  }
  return -1;
}
// A star coming to rest with its middle up here, at the top of the neck, has
// nowhere further to go.
var FULL_Y = 0.16;
var MAX_JARS = 3;
// Falling stars: gravity (px/s²), the little hop up off the note (px/s), and
// the steepest slope the pile of stars holds before one rolls on, like an anthill.
var GRAVITY = 2200;
var POP_UP = 420;
var REPOSE = Math.tan(32 * Math.PI / 180);
// In a jar, stars tumble like marbles: each is a circle a little smaller than
// the star (the points tuck in between neighbours), with a small bounce and
// friction that slows sliding and rolling until it comes to rest in a pocket.
var STAR_R = STAR_D / 2 * 0.82;       // in jar widths
var BOUNCE = 0.28;
var FRICTION = 2.5;                   // per second, along a surface
var SUBSTEP = 1 / 480;                // s

// The inside wall as line segments, in jar widths from the jar's top-left
// corner (y too, so a star stays round). It runs on up past the top, so a star
// dropping in off-centre glances off the inside of the lip.
var WALLS = (function () {
  var pts = [{ x: 0.5 - MOUTH_HALF, y: -1 }];
  INSIDE.forEach(function (p) { pts.push({ x: 0.5 - p[1], y: p[0] * JAR_ASPECT }); });
  INSIDE.slice().reverse().forEach(function (p) { pts.push({ x: 0.5 + p[1], y: p[0] * JAR_ASPECT }); });
  pts.push({ x: 0.5 + MOUTH_HALF, y: -1 });
  var segs = [];
  for (var i = 1; i < pts.length; i += 1) {
    var dx = pts[i].x - pts[i - 1].x;
    var dy = pts[i].y - pts[i - 1].y;
    segs.push({ x: pts[i - 1].x, y: pts[i - 1].y, dx: dx, dy: dy, len2: dx * dx + dy * dy });
  }
  return segs;
})();

// Push a tumbling star b out of a surface along the normal (nx, ny): it
// bounces a little, and slides or rolls along it, slowed by friction. Notes
// what's holding it up: the floor, or something on each side.
function contact(b, nx, ny, depth, h, wall) {
  b.x += nx * depth;
  b.y += ny * depth;
  b.touching = true;
  if (wall && ny < -0.95) b.onFloor = true;
  if (ny < 0.7) {   // wedged under the shoulder counts
    if (nx > 0.08) b.heldL = true;
    if (nx < -0.08) b.heldR = true;
  }
  var vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return;
  var vt = b.vy * nx - b.vx * ny;     // along the tangent (-ny, nx)
  b.hit = Math.max(b.hit, -vn);
  vn = -vn > 0.4 ? -vn * BOUNCE : 0;  // no jitter once it's settling
  vt *= Math.exp(-FRICTION * h);
  b.vx = nx * vn - ny * vt;
  b.vy = ny * vn + nx * vt;
}

// Advance a star tumbling in a jar by dt seconds, against the glass and the
// other stars in there (others: anything with x, y). g is gravity in jar
// widths/s². True once it has come to rest.
function tumble(b, others, g, dt) {
  if (b.rest) return true;
  var n = Math.max(1, Math.ceil(dt / SUBSTEP));
  var h = dt / n;
  var min = STAR_R * 2;
  for (var i = 0; i < n; i += 1) {
    b.vy += g * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    b.touching = b.onFloor = b.heldL = b.heldR = false;
    for (var pass = 0; pass < 2; pass += 1) {
      for (var o = 0; o < others.length; o += 1) {
        var dx = b.x - others[o].x;
        var dy = b.y - others[o].y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < min && d > 1e-6) contact(b, dx / d, dy / d, min - d, h, false);
      }
      for (var w = 0; w < WALLS.length; w += 1) {
        var s = WALLS[w];
        var u = Math.max(0, Math.min(1, ((b.x - s.x) * s.dx + (b.y - s.y) * s.dy) / s.len2));
        var ex = b.x - (s.x + s.dx * u);
        var ey = b.y - (s.y + s.dy * u);
        var e = Math.sqrt(ex * ex + ey * ey);
        if (e < STAR_R && e > 1e-6) contact(b, ex / e, ey / e, STAR_R - e, h, true);
      }
    }
    b.age += h;
    // At rest only once it's stopped somewhere it can stay: on the floor, or in
    // a pocket held from both sides. Perched on top of another star, a nudge
    // sends it rolling off.
    var held = b.onFloor || (b.heldL && b.heldR);
    if (b.touching && !held) b.vx += (Math.random() - 0.5) * 0.03;
    var slow = b.touching && Math.sqrt(b.vx * b.vx + b.vy * b.vy) < 0.08;
    b.still = slow ? b.still + h : 0;
    if ((held && b.still > 0.18) || b.still > 0.6 || b.age > 5) {
      b.rest = true;
      return true;
    }
  }
  return false;
}

// A falling star, in jar widths, from x at the top of the opening.
function dropBody(x, vy) {
  return { x: x, y: -STAR_R, vx: 0, vy: vy, hit: 0, still: 0, age: 0, touching: false, rest: false };
}

// Full once the opening is stopped up: a star dropped in anywhere across it
// (left, middle, right) comes to rest up in the neck. Stars piled to the neck
// on one side, with room still under the opening, don't count.
function openingBlocked(rested, g) {
  var reach = (MOUTH_HALF - STAR_R) * 0.6;
  return [-reach, 0, reach].every(function (dx) {
    var b = dropBody(0.5 + dx, 3);
    while (!tumble(b, rested, g, 0.05)) { /* settling */ }
    return b.y < FULL_Y * JAR_ASPECT;
  });
}

// Repeatable 0..1 from an integer, so a relayout drops the pile the same way.
function seeded(n) {
  var v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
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
// Shooting star: a quick rising sparkle.
function playLaunch() {
  withAudio(function (ac, now, vol) {
    [1319, 1760, 2349].forEach(function (f, i) { tone(ac, now + i * 0.05, f, 0.3, 'triangle', 0.07 * vol); });
  });
}
// Landing: a small glassy clink.
function playClink(pitch) {
  withAudio(function (ac, now, vol) {
    tone(ac, now, 2093 * pitch, 0.25, 'sine', 0.09 * vol);
    tone(ac, now, 3136 * pitch, 0.14, 'sine', 0.04 * vol);
  });
}
// A jar fills up: a bright arpeggio.
function playJarFull() {
  withAudio(function (ac, now, vol) {
    [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(ac, now + i * 0.08, f, 0.5, 'triangle', 0.12 * vol); });
  });
}
// Wrong letter: a soft low bump.
function playWrong() {
  withAudio(function (ac, now, vol) {
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22 * vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  });
}

function div(className) {
  var node = document.createElement('div');
  node.className = className;
  return node;
}

function starImg(className, kind) {
  var img = document.createElement('img');
  img.className = className + ' is-' + (kind || 'gold');
  img.src = ART + 'star.png';
  img.alt = '';
  img.draggable = false;
  return img;
}

function replayClass(node, className) {
  if (!node) return;
  node.classList.remove(className);
  void node.getBoundingClientRect();
  node.classList.add(className);
}

function place(node, x, y, size, rot) {
  node.style.width = size.toFixed(1) + 'px';
  node.style.transform = 'translate(' + (x - size / 2).toFixed(1) + 'px, ' + (y - size / 2).toFixed(1) + 'px) rotate(' + (rot || 0).toFixed(1) + 'deg)';
}

var INTRO_TITLE = 'Star Catcher';
var INTRO_TEXT = 'Name the note to catch a star! Tap its letter (or play it on the piano) and watch it shoot into the jar. Fill a jar for bonus points, then fill them all!';

// opts.skipIntro: jump straight into play (game.js sets it once the intro has been seen).
export function startStarCatcher(stage, opts) {
  var settings = getGameSettings();
  var pool = settings.treble.map(function (l) { return 'treble_' + l.toLowerCase(); })
    .concat(settings.bass.map(function (l) { return 'bass_' + l.toLowerCase(); }));
  var hasTreble = settings.treble.length > 0;
  var hasBass = settings.bass.length > 0;
  // One button per letter, even when both staffs have it.
  var letters = NOTE_LETTERS.filter(function (l) {
    return settings.treble.indexOf(l) !== -1 || settings.bass.indexOf(l) !== -1;
  });
  var pace = PACE[settings.speed] || PACE.normal;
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

  // --- Scene, back to front: stars inside the jars, the glass, the pile on
  // the ground, the staff card, and stars in flight. ---
  if (pianoHost) pianoHost.innerHTML = '';
  field.innerHTML = '';
  var inner = div('sc-layer sc-inner');
  var jarLayer = div('sc-layer sc-jars');
  var pileLayer = div('sc-layer sc-pile');
  var card = div('sc-card');
  var flyLayer = div('sc-layer sc-fly');
  [inner, jarLayer, pileLayer, card, flyLayer].forEach(function (node) { field.appendChild(node); });
  inner.setAttribute('aria-hidden', 'true');
  jarLayer.setAttribute('aria-hidden', 'true');
  pileLayer.setAttribute('aria-hidden', 'true');
  flyLayer.setAttribute('aria-hidden', 'true');
  card.innerHTML =
    '<div class="sc-staff staff-panel"><div class="staff-host" data-sc-staff></div></div>' +
    // Help sits at the end of the letter row, off the staff, so it can't
    // cover the hint letters down the staff's right edge.
    '<div class="sc-answers">' +
      '<div class="sc-letters" role="group" aria-label="Which letter is the note?">' +
        letters.map(function (l) {
          return '<button type="button" class="sc-letter" data-sc-letter="' + l + '" disabled>' + l + '</button>';
        }).join('') +
      '</div>' +
      '<button type="button" class="sc-help" data-sc-help aria-pressed="false" aria-label="Help" disabled>' +
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z"/></svg>' +
        '<span>Help</span></button>' +
    '</div>';
  var staffHost = card.querySelector('[data-sc-staff]');
  var letterEls = {};
  Array.prototype.forEach.call(card.querySelectorAll('[data-sc-letter]'), function (btn) {
    letterEls[btn.getAttribute('data-sc-letter')] = btn;
  });
  var staff = mountStaff(staffHost, { clef: hasTreble && hasBass ? 'grand' : hasBass ? 'bass' : 'treble' });
  var trailSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  trailSvg.setAttribute('class', 'sc-trails');
  flyLayer.appendChild(trailSvg);

  // --- HUD: stars caught and the score (no hearts) ---
  heartsEl.hidden = true;
  var scorePill = scoreEl.closest('.game-score');
  var starsPill = document.createElement('span');
  starsPill.className = 'game-coins sc-stars-pill';
  starsPill.innerHTML = '<img src="' + ART + 'star.png" alt="" width="30" height="30"><strong>0</strong>';
  var starsEl = starsPill.querySelector('strong');
  scorePill.parentNode.insertBefore(starsPill, scorePill);
  // Coins from rare stars this round; shows once the first one is caught.
  var coinsPill = document.createElement('span');
  coinsPill.className = 'game-coins sc-coins-pill';
  coinsPill.hidden = true;
  coinsPill.innerHTML = '<img src="assets/Coin.png" alt="" width="30" height="30"><strong>0</strong>';
  var coinsEl = coinsPill.querySelector('strong');
  scorePill.parentNode.insertBefore(coinsPill, scorePill);
  var helpBtn = card.querySelector('[data-sc-help]');
  if (overlayArt) {
    overlayArt.src = 'assets/games/star-catcher.jpg?v=1';
    overlayArt.classList.add('is-wide');
  }

  // --- Layout (px in the field), set by measure() ---
  var fieldW = 0;
  var fieldH = 0;
  var jarW = 0;
  var jarH = 0;
  var jarTop = 0;
  var jarLefts = [];        // by jar number (filled first = 0), left edge
  var slotCount = 1;        // jars that fit across the screen
  var jarNodes = [];
  var ground = [];          // pile: top of the ground per COL px column
  var COL = 3;
  var pileCeiling = 0;      // bottom of the staff card, and its sides
  var cardLeft = 0;
  var cardRight = 0;

  // --- State ---
  var phase = 'ready';      // ready | playing | paused
  var clock = 0;
  var frameAt = 0;
  var raf = 0;
  var timers = [];
  var score = 0;
  var answers = 0;          // every letter pressed
  var rightAnswers = 0;     // ...that named the note
  var caught = 0;          // stars sent to a jar or the pile (in flight or landed)
  var landed = 0;
  var flights = [];
  var q = null;             // current note
  var lastNote = '';
  var jarsShown = 0;
  var jarStars = [];        // by jar number: stars at rest in it, {x, y, rot} in jar widths
  var jarFull = [];         // by jar number
  // Stars on the heap (or on their way there): {k, kind, x, y, rot, el, f}.
  // x, y is where it rests; f is its flight until it gets there.
  var pile = [];
  var pileW = 0;            // field width the heap was laid out for
  var drag = null;          // the star being moved
  var coins = 0;

  function after(seconds, fn) {
    timers.push({ at: clock + seconds, fn: fn });
  }

  function renderStats() {
    scoreEl.textContent = score.toLocaleString();
    starsEl.textContent = rightAnswers + '/' + answers;
    starsPill.setAttribute('aria-label', rightAnswers + ' right out of ' + answers + ' answers');
    coinsEl.textContent = String(coins);
    coinsPill.hidden = coins === 0;
    coinsPill.setAttribute('aria-label', coins + ' coins this round');
  }

  function addScore(points) {
    score += points;
    recordScore(GAME_ID, score);
    renderStats();
  }

  // Where the next star goes: the first jar that isn't full yet, or (once every
  // jar is full) the pile.
  function openJar() {
    for (var j = 0; j < slotCount; j += 1) if (!jarFull[j]) return j;
    return -1;
  }
  function fullJars() {
    var n = 0;
    for (var j = 0; j < slotCount; j += 1) if (jarFull[j]) n += 1;
    return n;
  }
  function starsIn(j) {
    return jarStars[j] || (jarStars[j] = []);
  }
  function starSize() {
    return jarW * STAR_D;
  }
  // Jar widths inside jar j to field px.
  function inJar(j, p) {
    return { x: jarLefts[j] + p.x * jarW, y: jarTop + p.y * jarW };
  }
  function mouthPoint(j) {
    return { x: jarLefts[j] + jarW / 2, y: jarTop + MOUTH_Y * jarH };
  }

  // --- The pile: a height map of the ground, from the bottom of the screen.
  // The jars stand on it like rocks, so the heap builds up beside them, in the
  // dip between them and over their tops, never in front of the glass. ---
  function resetGround() {
    var cols = Math.ceil(fieldW / COL) + 1;
    var lefts = jarLefts.slice(0, jarsShown).sort(function (a, b) { return a - b; });
    var dip = jarTop + OUTSIDE[OUTSIDE.length - 1][0] * jarH;
    ground = [];
    for (var c = 0; c < cols; c += 1) {
      var x = c * COL;
      var top = fieldH;
      for (var i = 0; i < lefts.length; i += 1) {
        var mid = lefts[i] + jarW / 2;
        var at = outsideTop(Math.abs(x - mid) / jarW);
        if (at >= 0) top = Math.min(top, jarTop + at * jarH);
        // The narrow gap to the next jar is filled to their widest point.
        if (i + 1 < lefts.length && x > mid && x < lefts[i + 1] + jarW / 2) top = Math.min(top, dip);
      }
      ground.push(top);
    }
  }
  function pileR() {
    return starSize() * 0.41;   // stars nest a little closer than their full size
  }
  // Claim a resting star's spot on the ground.
  function stamp(x, y, r) {
    var c0 = Math.max(0, Math.floor((x - r) / COL));
    var c1 = Math.min(ground.length - 1, Math.ceil((x + r) / COL));
    for (var c = c0; c <= c1; c += 1) {
      var dx = c * COL - x;
      if (Math.abs(dx) <= r) ground[c] = Math.min(ground[c], y - Math.sqrt(r * r - dx * dx));
    }
  }
  // Inside the staff card's footprint: the heap can't rest there.
  function underCard(x, y, r) {
    return y - r < pileCeiling && x + r > cardLeft && x - r < cardRight;
  }
  // Centre y of a resting star (as a circle of radius r) at x.
  function restY(x, r) {
    var best = fieldH - r;
    var c0 = Math.max(0, Math.floor((x - r) / COL));
    var c1 = Math.min(ground.length - 1, Math.ceil((x + r) / COL));
    for (var c = c0; c <= c1; c += 1) {
      var dx = c * COL - x;
      if (Math.abs(dx) > r) continue;
      best = Math.min(best, ground[c] - Math.sqrt(r * r - dx * dx));
    }
    return best;
  }
  // Drop at x, then roll down the slope while it's steeper than the pile can
  // hold, like sand on an anthill. Claims the resting spot on the ground and
  // returns it with the path rolled along (path[0] is where it first lands).
  function settle(x, r, k) {
    var y = restY(x, r);
    var path = [{ x: x, y: y }];
    // Stable only if it couldn't rest much lower two radii to either side: a
    // star can't balance on the tip or shoulder of another, or sit in a
    // pocket on a face steeper than the pile holds.
    var reach = r * 2;
    var drop = reach * REPOSE;
    var prefer = seeded(k + 5) < 0.5 ? -1 : 1;   // which way off a level top
    var outward = 0;
    for (var i = 0; i < 1500; i += 1) {
      var left = x - reach >= r ? restY(x - reach, r) : -Infinity;
      var right = x + reach <= fieldW - r ? restY(x + reach, r) : -Infinity;
      var canLeft = left > y + drop;
      var canRight = right > y + drop;
      var dir = canLeft && canRight ? (Math.abs(left - right) < 0.5 ? prefer : left > right ? -1 : 1)
        : canLeft ? -1 : canRight ? 1 : 0;
      // Up against the staff card: roll outward along the top of the heap
      // (over small bumps, one way only) until clear of it.
      if (underCard(x, y, r)) {
        if (!outward) outward = x < fieldW / 2 - 1 ? -1 : x > fieldW / 2 + 1 ? 1 : prefer;
        dir = outward;
        var nextX = x + dir * COL;
        if (nextX < r || nextX > fieldW - r || restY(nextX, r) < y - r * 0.6) dir = 0;
      }
      if (!dir) break;
      x += dir * COL;
      y = restY(x, r);
      path.push({ x: x, y: y });
    }
    // No room left below the card (or the top of the screen): the star fades away.
    var full = y - r < 0 || underCard(x, y, r);
    if (!full) stamp(x, y, r);
    return { x: x, y: y, full: full, path: path };
  }
  // Every pile star drops beside the row of jars, the middle of the space on
  // one side or the other (a hair either way, so the heap doesn't grow as a
  // single column). With no room beside them, it drops onto the jars.
  function pileSpot(k) {
    var r = pileR();
    var left = Infinity;
    var right = -Infinity;
    for (var j = 0; j < jarsShown; j += 1) {
      left = Math.min(left, jarLefts[j]);
      right = Math.max(right, jarLefts[j] + jarW);
    }
    var sides = [];
    if (jarsShown && left >= r * 2.4) sides.push(left / 2);
    if (jarsShown && fieldW - right >= r * 2.4) sides.push((right + fieldW) / 2);
    var x = sides.length ? sides[Math.floor(seeded(k + 11) * sides.length)] : fieldW / 2;
    var spot = settle(x + (seeded(k) - 0.5) * 4, r, k);
    spot.rot = seeded(k + 999) * 60 - 30;
    return spot;
  }

  // A star dropping onto the heap from (x, y), straight down, then rolling to
  // rest. Not yet on its way (flights.push).
  function pileFlight(entry, x, y, vy) {
    var size = starSize();
    var spot = settle(x, pileR(), entry.k);
    spot.rot = entry.rot;
    var f = {
      k: entry.k, kind: entry.kind, jar: -1, el: entry.el, t: 0, stage: 'fall',
      x0: x, x: x, tx: x, y: y, vy: vy, glideT: 1,
      size0: size, size1: size, rot: entry.rot, endRot: entry.rot, spin: 0,
      end: spot, path: spot.path, pileFull: spot.full,
      entryY: spot.full ? y : spot.path[0].y, moved: true
    };
    if (!spot.full) {
      entry.x = spot.x;
      entry.y = spot.y;
      entry.f = f;
      f.entry = entry;
    }
    return f;
  }

  // Lay the heap out again on the ground as it is now (a star taken off it,
  // or a new jar put out), bottom up. Stars that lost what held them up fall;
  // any now inside a jar hop out on top of it.
  function resettlePile() {
    resetGround();
    var r = pileR();
    pile.sort(function (a, b) { return b.y - a.y; });
    pile.slice().forEach(function (p) {
      var floor = restY(p.x, r);
      // Still on its way there, or still held up where it is.
      if (p.f || !p.el || (floor < p.y + 1.5 && floor > p.y - r * 0.3)) {
        stamp(p.x, p.y, r);
        return;
      }
      var hop = floor < p.y ? -Math.sqrt(2 * GRAVITY * (p.y - floor + r)) : 0;
      var f = pileFlight(p, p.x, p.y, hop);
      f.quiet = true;
      if (f.pileFull) pile.splice(pile.indexOf(p), 1);
      flights.push(f);
      if (reduceMotion) land(f);
    });
  }

  // --- Jars ---
  function showJars(count, animate) {
    count = Math.min(count, slotCount);
    var added = jarsShown < count;
    while (jarsShown < count) {
      var j = jarsShown;
      var node = div('sc-jar');
      node.innerHTML = '<img src="' + ART + 'jar.png" alt="" draggable="false">';
      node.style.width = jarW.toFixed(1) + 'px';
      node.style.transform = 'translate(' + jarLefts[j].toFixed(1) + 'px, ' + jarTop.toFixed(1) + 'px)';
      if (animate && !reduceMotion) node.classList.add('is-new');
      jarLayer.appendChild(node);
      jarNodes[j] = node;
      jarsShown += 1;
    }
    // The new jar stands on the ground too: any stars moved onto the ground
    // where it stands hop out of its way.
    if (added && animate) resettlePile();
  }

  // Jars fill from the middle out.
  function layoutJars() {
    var gap = jarW * 0.08;
    slotCount = Math.max(1, Math.min(MAX_JARS, Math.floor((fieldW + gap) / (jarW + gap))));
    var total = slotCount * jarW + (slotCount - 1) * gap;
    var start = (fieldW - total) / 2;
    var order = [];
    for (var i = 0; i < slotCount; i += 1) order.push(i);
    var mid = (slotCount - 1) / 2;
    order.sort(function (a, b) { return Math.abs(a - mid) - Math.abs(b - mid) || a - b; });
    jarLefts = order.map(function (i) { return start + i * (jarW + gap); });
  }

  // Redraw every landed star (after a resize, or a flight cut short).
  function rebuild() {
    if (drag) dropDrag();
    // A star still on its way into a jar drops straight to where it would rest.
    // One on its way to the heap is laid out with the rest of the heap below.
    var cut = flights;
    flights = [];
    cut.forEach(function (f) {
      f.el.remove();
      if (f.trail) f.trail.remove();
      if (f.jar < 0) return;
      if (f.stage !== 'inside') enterJar(f, true);
      while (!tumble(f.body, starsIn(f.jar), GRAVITY / jarW, 0.05)) { /* settling */ }
      addToJar(f.jar, { x: f.body.x, y: f.body.y, rot: f.rot, kind: f.kind });
    });
    flights = [];   // (a jar filled just now may have nudged the heap)
    landed = caught;
    inner.innerHTML = '';
    pileLayer.innerHTML = '';
    jarLayer.innerHTML = '';
    jarNodes = [];
    jarsShown = 0;
    showJars(fullJars() + 1, false);
    resetGround();
    var size = starSize();
    for (var j = 0; j < slotCount; j += 1) {
      starsIn(j).forEach(function (s) {
        var p = inJar(j, s);
        s.el = starImg('sc-star', s.kind);
        place(s.el, p.x, p.y, size, s.rot);
        inner.appendChild(s.el);
      });
    }
    // The heap, bottom up, each star dropped again where it was (scaled to
    // the new width).
    var scale = pileW ? fieldW / pileW : 1;
    var r = pileR();
    pileW = fieldW;
    pile = pile.sort(function (a, b) { return b.y - a.y; }).filter(function (p) {
      var spot = settle(p.x * scale, r, p.k);
      if (spot.full) return false;
      p.x = spot.x;
      p.y = spot.y;
      p.f = null;
      p.el = starImg('sc-star', p.kind);
      place(p.el, p.x, p.y, size, p.rot);
      pileLayer.appendChild(p.el);
      return true;
    });
    renderStats();
  }

  function measure() {
    var w = field.clientWidth;
    var h = field.clientHeight;
    if (!w || !h) return;
    if (w !== fieldW || h !== fieldH) {
      fieldW = w;
      fieldH = h;
      // As big as fits: 30% of the height (22% on a short screen, so the
      // staff gets the room), or three across the width.
      var share = h < 460 ? 0.22 : 0.3;
      jarW = Math.max(56, Math.min(h * share / JAR_ASPECT, 290, (w - 12) / (MAX_JARS + 0.16)));
      jarH = jarW * JAR_ASPECT;
      jarTop = h - jarH - 2;
      layoutJars();
      // The card keeps clear of the jars.
      field.style.setProperty('--sc-card-max-h', Math.max(160, jarTop - 12).toFixed(0) + 'px');
    }
    // The heap stays out from under the staff card (its size settles late).
    var fieldBox = field.getBoundingClientRect();
    var cardBox = card.getBoundingClientRect();
    var bottom = Math.round(cardBox.bottom - fieldBox.top + 2);
    var left = Math.round(cardBox.left - fieldBox.left);
    var right = Math.round(cardBox.right - fieldBox.left);
    if (bottom === pileCeiling && left === cardLeft && right === cardRight && jarLefts.length && ground.length) return;
    pileCeiling = bottom;
    cardLeft = left;
    cardRight = right;
    rebuild();
  }

  var observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  if (observer) {
    observer.observe(field);
    observer.observe(card);
  } else {
    window.addEventListener('resize', measure);
  }

  // --- Feedback text ---
  function popText(x, y, text, kind) {
    var tag = div('sc-pop' + (kind ? ' is-' + kind : ''));
    tag.textContent = text;
    tag.style.left = x.toFixed(1) + 'px';
    tag.style.top = Math.max(24, y).toFixed(1) + 'px';
    flyLayer.appendChild(tag);
    window.setTimeout(function () { tag.remove(); }, 1100);
  }

  function sparkle(x, y, size, kind) {
    if (reduceMotion) return;
    var s = div('sc-spark' + (kind ? ' is-' + kind : ''));
    s.style.left = x.toFixed(1) + 'px';
    s.style.top = y.toFixed(1) + 'px';
    s.style.setProperty('--s', size.toFixed(1) + 'px');
    s.style.setProperty('--dx', ((Math.random() - 0.5) * 30).toFixed(1) + 'px');
    s.style.setProperty('--dy', ((Math.random() - 0.2) * 26).toFixed(1) + 'px');
    flyLayer.appendChild(s);
    window.setTimeout(function () { s.remove(); }, 650);
  }

  // --- Shooting stars ---
  // Middle of the note head on screen, in field px.
  function notePoint() {
    var node = staffHost.querySelector('.staff-note');
    var svg = staffHost.querySelector('svg');
    if (!node || !svg || !svg.getScreenCTM) return null;
    var m = /translate\(\s*([-\d.]+)[\s,]+([-\d.]+)\s*\)/.exec(node.getAttribute('transform') || '');
    var ctm = svg.getScreenCTM();
    if (!m || !ctm) return null;
    var pt = svg.createSVGPoint();
    pt.x = Number(m[1]);
    pt.y = Number(m[2]);
    var p = pt.matrixTransform(ctm);
    var box = field.getBoundingClientRect();
    var glyph = node.querySelector('.staff-note-glyph');
    var head = glyph ? glyph.getBoundingClientRect().width : 30;
    return { x: p.x - box.left, y: p.y - box.top, size: Math.max(30, Math.min(72, head * 1.25)) };
  }

  function launch(from, kind) {
    var k = caught;
    caught += 1;
    var j = openJar();
    if (j >= 0 && j >= jarsShown) showJars(j + 1, true);
    var size = starSize();
    var el = starImg('sc-star is-flying', kind.id);
    // A real fall: the star hops up off the note and falls under gravity,
    // gliding sideways over its target on the way (easing in and out), so by
    // the time it gets there it's dropping straight down.
    //   fall    toward somewhere across the jar's opening (or the top of the pile)
    //   inside  through the opening, behind the glass, tumbling down off the
    //           glass and the stars already in there until it comes to rest
    //   roll    pile only: down the side of the heap to where it comes to rest
    var f = {
      k: k, kind: kind.id, rare: !!kind.rare, jar: j, el: el, t: 0, stage: 'fall',
      x0: from.x, x: from.x, y: from.y, vy: -POP_UP,
      size0: from.size, size1: size, rot: 0,
      spin: (seeded(k + 7) < 0.5 ? -1 : 1) * 400
    };
    if (j >= 0) {
      var mouth = mouthPoint(j);
      // Anywhere across the opening that clears the lip, in jar widths.
      f.ux = 0.5 + (Math.random() * 2 - 1) * (MOUTH_HALF - STAR_R) * 0.8;
      f.tx = jarLefts[j] + f.ux * jarW;
      f.entryY = mouth.y - size * 0.3;      // the rim: behind the glass from here
      f.endRot = Math.random() * 40 - 20;
    } else {
      var spot = pileSpot(k);
      if (!spot.full) {
        f.entry = { k: k, kind: kind.id, x: spot.x, y: spot.y, rot: spot.rot, el: null, f: f };
        pile.push(f.entry);
      }
      f.end = spot;
      f.endRot = spot.rot;
      f.pileFull = spot.full;
      f.path = spot.path;
      f.tx = spot.path[0].x;
      f.entryY = spot.full ? from.y + 60 : spot.path[0].y;
    }
    // Time to fall to the target height; the sideways glide ends a bit before.
    var dy = Math.max(10, f.entryY - from.y);
    var fallT = (POP_UP + Math.sqrt(POP_UP * POP_UP + 2 * GRAVITY * dy)) / GRAVITY;
    f.glideT = fallT * 0.85;
    if (!reduceMotion) {
      f.trail = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      f.trail.setAttribute('class', 'sc-trail');
      trailSvg.appendChild(f.trail);
      f.pts = [from.x.toFixed(1) + ' ' + from.y.toFixed(1)];
      f.lastPt = { x: from.x, y: from.y };
      f.sparkAt = 0;
    }
    place(el, from.x, from.y, from.size, 0);
    flyLayer.appendChild(el);
    flights.push(f);
    playLaunch();
    if (reduceMotion) land(f);
  }

  // Point at distance s along a roll path (cumulative lengths in f.lens).
  function alongPath(f, s) {
    var i = 1;
    while (i < f.path.length - 1 && f.lens[i] < s) i += 1;
    var a = f.path[i - 1];
    var b = f.path[i];
    var seg = f.lens[i] - f.lens[i - 1] || 1;
    var u = Math.max(0, Math.min(1, (s - f.lens[i - 1]) / seg));
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  }

  function startRoll(f) {
    f.stage = 'roll';
    f.s = 0;
    f.speed = 160;
    f.lens = [0];
    for (var i = 1; i < f.path.length; i += 1) {
      f.lens.push(f.lens[i - 1] + Math.hypot(f.path[i].x - f.path[i - 1].x, f.path[i].y - f.path[i - 1].y));
    }
    f.rollDir = f.path[f.path.length - 1].x < f.path[0].x ? -1 : 1;
    f.rot0 = f.rot;
  }

  function stepFlight(f, dt) {
    f.t += dt;
    if (f.stage === 'roll') {
      // Rolls down the heap, picking up a little speed, turning as it goes.
      f.speed = Math.min(700, f.speed + 1100 * dt);
      f.s = Math.min(f.lens[f.lens.length - 1], f.s + f.speed * dt);
      var at = alongPath(f, f.s);
      f.x = at.x;
      f.y = at.y;
      f.rot = f.rot0 + f.rollDir * f.s / (f.size1 * 0.45) * 180 / Math.PI;
    } else if (f.stage === 'inside') {
      // Tumbling in the jar, against the stars at rest there and any others
      // still falling in alongside it.
      var b = f.body;
      var others = starsIn(f.jar).concat(flights
        .filter(function (g) { return g !== f && g.jar === f.jar && g.body; })
        .map(function (g) { return g.body; }));
      var resting = tumble(b, others, GRAVITY / jarW, dt);
      var at = inJar(f.jar, b);
      f.x = at.x;
      f.y = at.y;
      // Turns as it rolls.
      f.rot += b.vx / STAR_R * 180 / Math.PI * dt;
      // Clink on the first knock against the glass or another star.
      if (!f.clinked && b.hit > 0.5) {
        f.clinked = true;
        playClink(0.9 + seeded(f.k + 3) * 0.25);
        if (!reduceMotion) replayClass(f.el, 'is-landed');
      }
      if (resting) {
        land(f);
        return;
      }
    } else {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      var u = Math.min(1, f.t / f.glideT);
      f.x = f.x0 + (f.tx - f.x0) * u * u * (3 - 2 * u);
      // A pile star stops on the heap, not a frame past it (one hopping up
      // out of a jar's way passes it on the way up).
      if (f.jar < 0 && !f.pileFull && f.vy > 0) f.y = Math.min(f.y, f.entryY);
      // Spins as it falls, slowing to the angle it lands at.
      f.rot = f.endRot + f.spin * Math.exp(-2.5 * f.t);
    }
    var size = f.size1 + (f.size0 - f.size1) * Math.exp(-4 * f.t);
    place(f.el, f.x, f.y, size, f.rot);
    if (f.trail && f.stage === 'fall') {
      if (Math.hypot(f.x - f.lastPt.x, f.y - f.lastPt.y) >= 3) {
        f.pts.push(f.x.toFixed(1) + ' ' + f.y.toFixed(1));
        f.lastPt = { x: f.x, y: f.y };
        f.trail.setAttribute('d', 'M' + f.pts.join(' L'));
      }
      if (f.t >= f.sparkAt) {
        // Rare stars throw off more (and bigger) sparkles.
        f.sparkAt = f.t + (f.rare ? 0.05 : 0.1);
        sparkle(f.x, f.y, (f.rare ? 7 : 5) + Math.random() * 4, f.kind);
      }
    }

    if (f.stage === 'fall' && f.y >= f.entryY && f.vy > 0) {
      fadeTrail(f);
      if (f.jar >= 0) {
        // Through the opening: behind the glass from here (not sooner, or it
        // would slip behind the staff card just above the jar).
        enterJar(f, false);
        inner.appendChild(f.el);
      } else if (f.pileFull || f.path.length < 2) {
        land(f);
      } else {
        startRoll(f);
      }
      return;
    }
    if (f.stage === 'roll' && f.s >= f.lens[f.lens.length - 1]) land(f);
  }

  // Into jar f.jar: from here it's a body tumbling in jar widths. cutShort: it
  // hadn't reached the opening yet (a resize, or reduced motion), so it starts
  // there, dropping in.
  function enterJar(f, cutShort) {
    f.stage = 'inside';
    f.body = dropBody(f.ux, Math.max(0, f.vy) / jarW);
    f.body.vx = (Math.random() - 0.5) * 0.6;
    if (cutShort) f.rot = f.endRot;
    else f.body.y = (f.y - jarTop) / jarW;
  }

  // A star comes to rest in jar j (s in jar widths). Once the stars are up to
  // the neck and stop up the opening, the jar's full: bring out the next one.
  function addToJar(j, s) {
    starsIn(j).push(s);
    if (jarFull[j] || s.y > 0.35 * JAR_ASPECT || !openingBlocked(starsIn(j), GRAVITY / jarW)) return;
    jarFull[j] = true;
    var jar = jarNodes[j];
    if (jar) replayClass(jar, 'is-full');
    addScore(JAR_BONUS);
    playJarFull();
    if (j < slotCount) popText(jarLefts[j] + jarW / 2, jarTop - 14, 'Jar full! +' + JAR_BONUS, 'jar');
    showJars(fullJars() + 1, true);
  }

  function fadeTrail(f) {
    var trail = f.trail;
    f.trail = null;
    if (!trail) return;
    trail.classList.add('is-fading');
    window.setTimeout(function () { trail.remove(); }, 700);
  }

  function land(f) {
    fadeTrail(f);
    flights = flights.filter(function (g) { return g !== f; });
    if (!f.moved) landed += 1;
    f.el.classList.remove('is-flying');
    if (f.jar >= 0) {
      // Rests wherever it tumbled to (reduced motion: dropped in, settled at once).
      if (f.stage !== 'inside') enterJar(f, true);
      while (!tumble(f.body, starsIn(f.jar), GRAVITY / jarW, 0.05)) { /* settling */ }
      var s = { x: f.body.x, y: f.body.y, rot: f.rot, kind: f.kind, el: f.el };
      var p = inJar(f.jar, s);
      place(f.el, p.x, p.y, f.size1, s.rot);
      if (f.el.parentNode !== inner) inner.appendChild(f.el);
      if (!f.clinked) playClink(0.9 + seeded(f.k + 3) * 0.25);
      addToJar(f.jar, s);
    } else {
      // A pile star keeps the angle it rolled to; one with no room fades where it is.
      var rot = f.stage === 'roll' ? f.rot : f.end.rot;
      if (!f.pileFull) place(f.el, f.end.x, f.end.y, f.size1, rot);
      if (f.entry) {
        f.entry.el = f.el;
        f.entry.rot = rot;
        f.entry.f = null;
      }
      if (f.pileFull) {
        // No room left: it fades away.
        var gone = f.el;
        gone.classList.add('is-gone');
        window.setTimeout(function () { gone.remove(); }, 450);
      } else {
        pileLayer.appendChild(f.el);
      }
      if (!reduceMotion && f.el.isConnected) replayClass(f.el, 'is-landed');
      if (!f.quiet) playClink(0.9 + seeded(f.k + 3) * 0.25);
    }
    if (f.moved) return;
    renderStats();
    bump(starsPill);
  }

  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }

  // --- Moving stars: pick up any star at rest, in a jar or on the heap, and
  // drop it into a jar (through the opening, or moved about inside one) or
  // onto the heap. It can't be held in front of a jar: there it rides over
  // the top, like on the heap. ---
  function fieldPoint(event) {
    var box = field.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  // The resting star under (x, y): the heap is in front, so it comes first.
  function starAt(x, y) {
    var best = null;
    var bestD = starSize() * 0.5;
    for (var i = 0; i < pile.length; i += 1) {
      var p = pile[i];
      if (p.f || !p.el) continue;
      var d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = { pile: p }; bestD = d; }
    }
    if (best) return best;
    for (var j = 0; j < jarsShown; j += 1) {
      starsIn(j).forEach(function (s) {
        if (!s.el) return;
        var at = inJar(j, s);
        var d = Math.hypot(at.x - x, at.y - y);
        if (d < bestD) { best = { jar: j, s: s, at: at }; bestD = d; }
      });
    }
    return best;
  }

  // The jar a star at (x, y) would be inside (or just above the opening of), or -1.
  function jarHolding(x, y) {
    for (var j = 0; j < jarsShown; j += 1) {
      var u = (x - jarLefts[j]) / jarW - 0.5;
      var v = (y - jarTop) / jarW;
      if (v < -STAR_R * 2) continue;
      var half = insideHalf(v / JAR_ASPECT);
      if (half > 0 && Math.abs(u) < half - STAR_R * 0.5) return j;
    }
    return -1;
  }

  // The jar whose opening is right under x, or -1.
  function jarUnder(x) {
    for (var j = 0; j < jarsShown; j += 1) {
      if (Math.abs(x - jarLefts[j] - jarW / 2) < MOUTH_HALF * jarW) return j;
    }
    return -1;
  }

  // Where the held star can be, nearest (x, y): in the field, and inside a
  // jar or above the heap and the jars.
  function holdPoint(x, y) {
    var r = pileR();
    x = Math.max(r, Math.min(fieldW - r, x));
    y = Math.max(r, y);
    if (jarHolding(x, y) < 0) y = Math.min(y, restY(x, r));
    return { x: x, y: y };
  }

  function moveDrag(pt) {
    var at = holdPoint(pt.x + drag.dx, pt.y + drag.dy);
    drag.x = at.x;
    drag.y = at.y;
    // Behind the glass while inside a jar.
    var layer = at.y > jarTop && jarHolding(at.x, at.y) >= 0 ? inner : flyLayer;
    if (drag.el.parentNode !== layer) layer.appendChild(drag.el);
    place(drag.el, at.x, at.y, starSize(), drag.rot);
  }

  // A jar star taken out leaves a gap: the stars it held up tumble again.
  function wakeAbove(j, gone) {
    var size = starSize();
    var woken = starsIn(j).filter(function (s) {
      return s.y < gone.y && Math.hypot(s.x - gone.x, s.y - gone.y) < STAR_R * 2.3;
    });
    if (!woken.length) return;
    jarStars[j] = starsIn(j).filter(function (s) { return woken.indexOf(s) === -1; });
    woken.forEach(function (s) {
      var f = {
        k: 0, kind: s.kind, jar: j, el: s.el, t: 0, stage: 'inside',
        size0: size, size1: size, rot: s.rot, clinked: true, moved: true,
        body: { x: s.x, y: s.y, vx: 0, vy: 0, hit: 0, still: 0, age: 0, touching: false, rest: false }
      };
      flights.push(f);
      wakeAbove(j, s);
      if (reduceMotion) land(f);
    });
  }

  function onPointerDown(event) {
    if (drag || phase !== 'playing' || event.button > 0) return;
    if (event.target.closest('.sc-card')) return;
    var pt = fieldPoint(event);
    var hit = starAt(pt.x, pt.y);
    if (!hit) return;
    event.preventDefault();
    var from;
    if (hit.pile) {
      from = hit.pile;
      pile.splice(pile.indexOf(from), 1);
      resettlePile();
    } else {
      from = hit.s;
      jarStars[hit.jar] = starsIn(hit.jar).filter(function (s) { return s !== from; });
      wakeAbove(hit.jar, from);
    }
    var at = hit.at || from;
    drag = {
      id: event.pointerId, el: from.el, kind: from.kind, rot: from.rot, k: from.k || 0,
      dx: at.x - pt.x, dy: at.y - pt.y, x: at.x, y: at.y
    };
    drag.el.classList.remove('is-landed');
    drag.el.classList.add('is-held');
    field.classList.add('is-dragging');
    try { field.setPointerCapture(event.pointerId); } catch (err) { /* not captured: still works */ }
    moveDrag(pt);
    playClink(1.25);
  }

  function onPointerMove(event) {
    if (drag) {
      if (event.pointerId === drag.id) moveDrag(fieldPoint(event));
      return;
    }
    // A hand over a star that can be picked up (mouse only).
    if (event.pointerType !== 'mouse') return;
    var pt = fieldPoint(event);
    var over = phase === 'playing' && !event.target.closest('.sc-card') && starAt(pt.x, pt.y);
    field.classList.toggle('is-over-star', !!over);
  }

  function onPointerUp(event) {
    if (drag && event.pointerId === drag.id) dropDrag();
  }

  // Let go: into the jar it's in or over, or down onto the heap.
  function dropDrag() {
    var d = drag;
    drag = null;
    field.classList.remove('is-dragging');
    d.el.classList.remove('is-held');
    var size = starSize();
    var j = jarHolding(d.x, d.y);
    var f;
    if (j >= 0 && d.y > jarTop) {
      // Inside: tumbles from where it was let go.
      f = {
        k: d.k, kind: d.kind, jar: j, el: d.el, t: 0, stage: 'inside',
        size0: size, size1: size, rot: d.rot, moved: true,
        body: { x: (d.x - jarLefts[j]) / jarW, y: (d.y - jarTop) / jarW, vx: 0, vy: 0, hit: 0, still: 0, age: 0, touching: false, rest: false }
      };
      inner.appendChild(d.el);
    } else if (jarUnder(d.x) >= 0 && d.y < jarTop) {
      // Over an opening: drops in.
      j = jarUnder(d.x);
      var reach = MOUTH_HALF - STAR_R;
      var ux = Math.max(0.5 - reach, Math.min(0.5 + reach, (d.x - jarLefts[j]) / jarW));
      f = {
        k: d.k, kind: d.kind, jar: j, el: d.el, t: 0, stage: 'fall',
        x0: d.x, x: d.x, ux: ux, tx: jarLefts[j] + ux * jarW, y: d.y, vy: 0, glideT: 0.15,
        size0: size, size1: size, rot: d.rot, endRot: d.rot, spin: 0, moved: true,
        entryY: mouthPoint(j).y - size * 0.3
      };
    } else {
      // Onto the heap, straight down from here.
      var entry = { k: d.k, kind: d.kind, x: d.x, y: d.y, rot: d.rot, el: d.el, f: null };
      f = pileFlight(entry, d.x, d.y, 0);
      if (!f.pileFull) pile.push(entry);
    }
    flights.push(f);
    if (reduceMotion) land(f);
  }

  // --- Notes and answers ---
  function setLettersEnabled(on) {
    letters.forEach(function (l) { letterEls[l].disabled = !on; });
    helpBtn.disabled = !on;
  }

  // Help for the current note: neighbours with letters, not the answer.
  // Costs the first-try points (and the chance of a rare star) for this note.
  function setHelp(on) {
    if (on && q) staff.showHelp(q.id);
    else staff.hideHelp();
    helpBtn.classList.toggle('is-on', !!on);
    helpBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function onHelp() {
    if (phase !== 'playing' || !q || q.answered) return;
    q.helpedOnce = true;   // once opened, it counts for this note even if closed again
    setHelp(!helpBtn.classList.contains('is-on'));
  }

  function nextNote() {
    if (phase !== 'playing') return;
    var id = pool[0];
    for (var tries = 0; tries < 8; tries += 1) {
      id = pool[Math.floor(Math.random() * pool.length)];
      if (id !== lastNote || pool.length === 1) break;
    }
    lastNote = id;
    q = { id: id, letter: getNote(id).letter, misses: 0, answered: false, helpedOnce: false };
    setHelp(false);
    // Never the letter on the note, whatever the game settings say: naming it is the game.
    staff.showNotes([id], { current: 0, showLetters: false });
    var note = staffHost.querySelector('.staff-note');
    if (note && !reduceMotion) replayClass(note, 'sc-note-in');
    letters.forEach(function (l) { letterEls[l].classList.remove('is-right', 'is-wrong'); });
    setLettersEnabled(true);
  }

  function answer(letter, fromPiano) {
    if (phase !== 'playing' || !q || q.answered) return;
    var btn = letterEls[letter];
    if (btn && btn.classList.contains('is-wrong')) return;   // already ruled out
    var note = staffHost.querySelector('.staff-note');
    answers += 1;
    if (letter === q.letter) {
      rightAnswers += 1;
      q.answered = true;
      setLettersEnabled(false);
      if (btn) btn.classList.add('is-right');
      if (!fromPiano) play(q.id);
      sayLetter(q.letter);
      var from = notePoint() || { x: fieldW / 2, y: 80, size: 44 };
      var clean = !q.misses && !q.helpedOnce;
      var kind = rollStar(clean);
      var points = (clean ? POINTS : RETRY_POINTS) + kind.bonus;
      setHelp(false);
      addScore(points);
      if (kind.coins) {
        coins += kind.coins;
        renderStats();
        bump(coinsPill);
      }
      // Points just go on the score; only a rare star calls itself out (it
      // brings coins).
      if (kind.rare) {
        popText(from.x, from.y - from.size * 0.9, kind.name + ' +' + kind.coins + ' coin' + (kind.coins === 1 ? '' : 's'), 'rare is-' + kind.id);
        playJarFull();
      }
      if (note) note.classList.add('sc-note-out');
      launch(from, kind);
      var token = q;
      after(NEXT_NOTE_S * pace, function () { if (q === token) nextNote(); });
    } else {
      q.misses += 1;
      playWrong();
      if (btn) {
        btn.classList.add('is-wrong');
        btn.disabled = true;
      }
      if (note) replayClass(note, 'is-wrong');
      renderStats();
    }
  }

  function onLetterClick(event) {
    if (event.target.closest('[data-sc-help]')) { onHelp(); return; }
    var btn = event.target.closest('[data-sc-letter]');
    if (btn && !btn.disabled) answer(btn.getAttribute('data-sc-letter'), false);
  }

  var offNote = onNote(function (noteId) {
    var note = getNote(noteId);
    if (note) answer(note.letter, true);
  });

  // --- Loop ---
  function tick(time) {
    raf = window.requestAnimationFrame(tick);
    var dt = frameAt ? Math.min(0.05, (time - frameAt) / 1000) : 0;
    frameAt = time;
    if (phase !== 'playing') return;
    clock += dt;
    flights.slice().forEach(function (f) { stepFlight(f, dt); });
    var due = timers.filter(function (t) { return t.at <= clock; });
    if (!due.length) return;
    timers = timers.filter(function (t) { return t.at > clock; });
    due.sort(function (a, b) { return a.at - b.at; }).forEach(function (t) { t.fn(); });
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
    overlay.hidden = true;
    frameAt = 0;
    phase = 'playing';
    measure();
    nextNote();
  }

  function pause() {
    if (phase !== 'playing') return;
    phase = 'paused';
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
  }
  function release() {
    if (!held) return;
    held = false;
    if (phase === 'paused' && overlay.hidden) resume();
  }

  function onGo() {
    if (phase === 'paused') resume();
    else if (phase === 'ready') begin();
  }

  function onKey(event) {
    if (event.key === 'Escape') pause();
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') pause();
  }

  overlayGo.addEventListener('click', onGo);
  card.addEventListener('click', onLetterClick);
  field.addEventListener('pointerdown', onPointerDown);
  field.addEventListener('pointermove', onPointerMove);
  field.addEventListener('pointerup', onPointerUp);
  field.addEventListener('pointercancel', onPointerUp);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);

  // Key presses only play the note; the letter is said on a right answer.
  setSpeakOnPlay(false);
  measure();
  renderStats();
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
      overlayGo.removeEventListener('click', onGo);
      card.removeEventListener('click', onLetterClick);
      field.removeEventListener('pointerdown', onPointerDown);
      field.removeEventListener('pointermove', onPointerMove);
      field.removeEventListener('pointerup', onPointerUp);
      field.removeEventListener('pointercancel', onPointerUp);
      field.classList.remove('is-dragging', 'is-over-star');
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      heartsEl.hidden = false;
      starsPill.remove();
      coinsPill.remove();
      field.innerHTML = '';
      field.style.removeProperty('--sc-card-max-h');
      if (overlayArt) overlayArt.classList.remove('is-wide');
    }
  };
}
