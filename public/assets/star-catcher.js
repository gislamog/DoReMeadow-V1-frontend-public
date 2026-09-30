// Star Catcher: one note at a time on the staff (a grand staff when both clefs
// are on in the game settings), with the letter buttons underneath. A right
// answer turns the note into a shooting star that drops through the mouth of
// a jar at the bottom of the screen. A full jar makes room for a new one; once
// the row of jars is full, stars fall to the ground and pile up from the bottom.
// Letters are shared by both clefs: the one "A" button answers a treble A or a
// bass A. Piano keys (on screen or MIDI) answer too, by their letter.
import { mountStaff } from './staff.js?v=49';
import { onNote } from './input.js?v=7';
import { play, unlock, sayLetter, setSpeakOnPlay } from './audio.js?v=7';
import { getNote } from './notes.js';
import { NOTE_LETTERS, getGameSettings } from './game-settings.js?v=3';
import { recordScore } from './progress.js?v=2';

var GAME_ID = 'star-catcher';
var ART = 'assets/games/star-catcher/';

var POINTS = 10;          // right on the first try
var RETRY_POINTS = 5;     // right after a wrong letter
var JAR_BONUS = 50;       // filling a jar
// Seconds from a right answer to the next note, scaled by the speed setting.
var NEXT_NOTE_S = 0.6;
var PACE = { slow: 1.35, normal: 1, fast: 0.7 };

// --- Jar geometry, as fractions of jar.png (420 x 406) ---
var JAR_ASPECT = 406 / 420;           // height / width
var MOUTH_Y = 0.07;                   // middle of the opening
var NECK_Y = 0.2;                     // below here the jar widens out
var FLOOR_Y = 0.875;                  // inside bottom, under the middle
var STAR_D = 0.19;                    // a star inside a jar, fraction of jar width
// Inside of the glass: [y, half-width from the middle] (y of height, half of width).
var INSIDE = [[0.14, 0.29], [0.2, 0.3], [0.25, 0.33], [0.3, 0.38], [0.4, 0.42], [0.5, 0.45], [0.7, 0.45], [0.8, 0.42], [0.86, 0.37]];
var MAX_JARS = 3;
// Falling stars: gravity (px/s²), the little hop up off the note (px/s), and
// the steepest slope the pile of stars holds before one rolls on, like an anthill.
var GRAVITY = 2200;
var POP_UP = 420;
var REPOSE = Math.tan(32 * Math.PI / 180);

function insideHalf(y) {
  if (y <= INSIDE[0][0]) return INSIDE[0][1];
  for (var i = 1; i < INSIDE.length; i += 1) {
    if (y <= INSIDE[i][0]) {
      var a = INSIDE[i - 1];
      var b = INSIDE[i];
      return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    }
  }
  return INSIDE[INSIDE.length - 1][1];
}

// Where the stars sit in a jar, filled in order: rows from the floor up, each
// row from the middle out. Neighbouring rows are offset by half a star so the
// stars nest. x, y are fractions of the jar image; rot in degrees.
var SLOTS = (function () {
  var d = STAR_D;
  var r = d / 2;
  var slots = [];
  var yc = FLOOR_Y * JAR_ASPECT - r;   // row centre, in jar-width units
  var prevCount = 0;
  while ((yc - r) / JAR_ASPECT >= 0.15) {
    var half = Math.min(
      insideHalf((yc - r) / JAR_ASPECT),
      insideHalf(yc / JAR_ASPECT),
      insideHalf(Math.min(yc + r, 0.86 * JAR_ASPECT) / JAR_ASPECT));
    var span = half - r * 0.85;         // star points may tuck in a little
    if (span < 0) break;
    var step = d * 0.98;
    var count = Math.floor(span * 2 / step) + 1;
    if (prevCount && count > 1 && count % 2 === prevCount % 2) count -= 1;
    var row = [];
    for (var i = 0; i < count; i += 1) row.push((i - (count - 1) / 2) * step);
    row.sort(function (a, b) { return Math.abs(a) - Math.abs(b) || a - b; });
    row.forEach(function (dx) {
      var n = slots.length;
      slots.push({ x: 0.5 + dx, y: yc / JAR_ASPECT, rot: (n * 37) % 34 - 17 });
    });
    prevCount = count;
    yc -= d * 0.86;
  }
  return slots;
})();
var PER_JAR = SLOTS.length;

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

function starImg(className) {
  var img = document.createElement('img');
  img.className = className;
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
    '<div class="sc-letters" role="group" aria-label="Which letter is the note?">' +
      letters.map(function (l) {
        return '<button type="button" class="sc-letter" data-sc-letter="' + l + '" disabled>' + l + '</button>';
      }).join('') +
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

  function after(seconds, fn) {
    timers.push({ at: clock + seconds, fn: fn });
  }

  function renderStats() {
    scoreEl.textContent = score.toLocaleString();
    starsEl.textContent = rightAnswers + '/' + answers;
    starsPill.setAttribute('aria-label', rightAnswers + ' right out of ' + answers + ' answers');
  }

  function addScore(points) {
    score += points;
    recordScore(GAME_ID, score);
    renderStats();
  }

  // Where star k ends up: a slot in a jar, or (once every jar is full) the pile.
  function jarOf(k) {
    return k < slotCount * PER_JAR ? Math.floor(k / PER_JAR) : -1;
  }
  function starSize() {
    return jarW * STAR_D;
  }
  function slotPoint(k) {
    var slot = SLOTS[k % PER_JAR];
    var left = jarLefts[jarOf(k)];
    return { x: left + slot.x * jarW, y: jarTop + slot.y * jarH, rot: slot.rot };
  }
  function mouthPoint(j) {
    return { x: jarLefts[j] + jarW / 2, y: jarTop + MOUTH_Y * jarH };
  }

  // --- The pile: a height map of the ground. It heaps up in front of the
  // jars, from the bottom of the screen. ---
  function resetGround() {
    var cols = Math.ceil(fieldW / COL) + 1;
    ground = [];
    for (var c = 0; c < cols; c += 1) ground.push(fieldH);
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
    if (!full) {
      var c0 = Math.max(0, Math.floor((x - r) / COL));
      var c1 = Math.min(ground.length - 1, Math.ceil((x + r) / COL));
      for (var c = c0; c <= c1; c += 1) {
        var dx = c * COL - x;
        if (Math.abs(dx) <= r) ground[c] = Math.min(ground[c], y - Math.sqrt(r * r - dx * dx));
      }
    }
    return { x: x, y: y, full: full, path: path };
  }
  // Every pile star drops in the middle of the screen (a hair either side, so
  // the heap doesn't grow as a single column).
  function pileSpot(k) {
    var size = starSize();
    var r = size * 0.41;   // stars nest a little closer than their full size
    var x = fieldW / 2 + (seeded(k) - 0.5) * 4;
    var spot = settle(x, r, k);
    spot.rot = seeded(k + 999) * 60 - 30;
    return spot;
  }

  // --- Jars ---
  function showJars(count, animate) {
    count = Math.min(count, slotCount);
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
    flights.forEach(function (f) {
      f.el.remove();
      if (f.trail) f.trail.remove();
    });
    flights = [];
    landed = caught;
    inner.innerHTML = '';
    pileLayer.innerHTML = '';
    jarLayer.innerHTML = '';
    jarNodes = [];
    jarsShown = 0;
    resetGround();
    showJars(Math.floor(caught / PER_JAR) + 1, false);
    var size = starSize();
    for (var k = 0; k < caught; k += 1) {
      if (jarOf(k) >= 0) {
        var p = slotPoint(k);
        var el = starImg('sc-star');
        place(el, p.x, p.y, size, p.rot);
        inner.appendChild(el);
      } else {
        var spot = pileSpot(k);
        if (spot.full) continue;
        var pileEl = starImg('sc-star');
        place(pileEl, spot.x, spot.y, size, spot.rot);
        pileLayer.appendChild(pileEl);
      }
    }
    renderStats();
  }

  function measure() {
    var w = field.clientWidth;
    var h = field.clientHeight;
    if (!w || !h) return;
    if (w !== fieldW || h !== fieldH) {
      fieldW = w;
      fieldH = h;
      // As big as fits: 30% of the height, or three across the width.
      jarW = Math.max(64, Math.min(h * 0.3 / JAR_ASPECT, 290, (w - 12) / (MAX_JARS + 0.16)));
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

  function sparkle(x, y, size) {
    if (reduceMotion) return;
    var s = div('sc-spark');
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

  function launch(from) {
    var k = caught;
    caught += 1;
    var j = jarOf(k);
    if (j >= 0 && j >= jarsShown) showJars(j + 1, true);
    var size = starSize();
    var el = starImg('sc-star is-flying');
    // A real fall: the star hops up off the note and falls under gravity,
    // gliding sideways over its target on the way (easing in and out), so by
    // the time it gets there it's dropping straight down.
    //   fall    toward the jar's mouth (or the top of the pile)
    //   inside  on down through the opening, behind the glass, to its spot
    //   roll    pile only: down the side of the heap to where it comes to rest
    var f = {
      k: k, jar: j, el: el, t: 0, stage: 'fall',
      x0: from.x, x: from.x, y: from.y, vy: -POP_UP,
      size0: from.size, size1: size, rot: 0,
      spin: (seeded(k + 7) < 0.5 ? -1 : 1) * 400
    };
    if (j >= 0) {
      var mouth = mouthPoint(j);
      f.end = slotPoint(k);
      f.tx = mouth.x;
      f.entryY = mouth.y - size * 0.3;      // the rim: behind the glass from here
      f.neckY = jarTop + NECK_Y * jarH;
    } else {
      var spot = pileSpot(k);
      f.end = spot;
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
    } else {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.stage === 'fall') {
        var u = Math.min(1, f.t / f.glideT);
        f.x = f.x0 + (f.tx - f.x0) * u * u * (3 - 2 * u);
        // A pile star stops on the heap, not a frame past it.
        if (f.jar < 0 && !f.pileFull) f.y = Math.min(f.y, f.entryY);
      } else if (f.end.y > f.neckY) {
        // Inside: straight down the neck, then drift to its spot as it falls.
        var s = Math.max(0, Math.min(1, (f.y - f.neckY) / (f.end.y - f.neckY)));
        f.x = f.tx + (f.end.x - f.tx) * s * s * (3 - 2 * s);
      }
      // Spins as it falls, slowing to the angle it lands at.
      f.rot = f.end.rot + f.spin * Math.exp(-2.5 * f.t);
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
        f.sparkAt = f.t + 0.05;
        sparkle(f.x, f.y, 6 + Math.random() * 6);
      }
    }

    if (f.stage === 'fall' && f.y >= f.entryY) {
      fadeTrail(f);
      if (f.jar >= 0) {
        // Through the opening: behind the glass from here (not sooner, or it
        // would slip behind the staff card just above the jar).
        f.stage = 'inside';
        f.tx = f.x;
        inner.appendChild(f.el);
      } else if (f.pileFull || f.path.length < 2) {
        land(f);
      } else {
        startRoll(f);
      }
      return;
    }
    if (f.stage === 'inside' && f.y >= f.end.y) land(f);
    else if (f.stage === 'roll' && f.s >= f.lens[f.lens.length - 1]) land(f);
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
    landed += 1;
    f.el.classList.remove('is-flying');
    // A pile star keeps the angle it rolled to; one with no room fades where it is.
    if (!f.pileFull) place(f.el, f.end.x, f.end.y, f.size1, f.stage === 'roll' ? f.rot : f.end.rot);
    if (f.jar >= 0) {
      if (f.el.parentNode !== inner) inner.appendChild(f.el);
    } else if (f.pileFull) {
      // No room left: it fades away.
      var gone = f.el;
      gone.classList.add('is-gone');
      window.setTimeout(function () { gone.remove(); }, 450);
    } else {
      pileLayer.appendChild(f.el);
    }
    if (!reduceMotion && f.el.isConnected) replayClass(f.el, 'is-landed');
    playClink(0.9 + seeded(f.k + 3) * 0.25);
    renderStats();
    bump(starsPill);
    // The last slot in a jar: it's full, so bring out the next one.
    if (f.jar >= 0 && f.k % PER_JAR === PER_JAR - 1) {
      var jar = jarNodes[f.jar];
      if (jar) replayClass(jar, 'is-full');
      addScore(JAR_BONUS);
      playJarFull();
      popText(jarLefts[f.jar] + jarW / 2, jarTop - 14, 'Jar full! +' + JAR_BONUS, 'jar');
      showJars(f.jar + 2, true);
    }
  }

  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }

  // --- Notes and answers ---
  function setLettersEnabled(on) {
    letters.forEach(function (l) { letterEls[l].disabled = !on; });
  }

  function nextNote() {
    if (phase !== 'playing') return;
    var id = pool[0];
    for (var tries = 0; tries < 8; tries += 1) {
      id = pool[Math.floor(Math.random() * pool.length)];
      if (id !== lastNote || pool.length === 1) break;
    }
    lastNote = id;
    q = { id: id, letter: getNote(id).letter, misses: 0, answered: false };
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
      var points = q.misses ? RETRY_POINTS : POINTS;
      addScore(points);
      popText(from.x, from.y - from.size * 0.9, '+' + points, q.misses ? 'retry' : '');
      if (note) note.classList.add('sc-note-out');
      launch(from);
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
    stop: function () {
      setSpeakOnPlay(true);
      window.cancelAnimationFrame(raf);
      offNote();
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', measure);
      overlayGo.removeEventListener('click', onGo);
      card.removeEventListener('click', onLetterClick);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      heartsEl.hidden = false;
      starsPill.remove();
      field.innerHTML = '';
      field.style.removeProperty('--sc-card-max-h');
      if (overlayArt) overlayArt.classList.remove('is-wide');
    }
  };
}
