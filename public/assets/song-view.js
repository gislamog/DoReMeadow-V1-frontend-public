// Draws a song (from createSong) as sheet music: measures wrap into lines
// ("systems") to fit the width, only the song's staves are drawn, and each
// system has its own timing bar that spans just those staves. The host element
// scrolls; scrollToBeat() keeps the playing line at the top so the next line
// (and the next note) is always in view.

import { CLEFS, clefMarkup } from './clefs.js?v=1';
import { DURATIONS } from './song-model.js?v=1';

var SVG_NS = 'http://www.w3.org/2000/svg';
var BOTTOM_STEP = { treble: 30, bass: 18 };   // E4 / G2 on the bottom line
var MIDDLE_STEP = { treble: 34, bass: 22 };   // B4 / D3 on the middle line

function f(v) { return (+v).toFixed(1); }

export function mountSongView(host, song, options) {
  var opts = options || {};
  var compact = !!opts.compact;
  var showLetters = opts.showLetters !== false && !compact;
  var sheet = document.createElement('div');
  sheet.className = 'song-sheet' + (compact ? ' is-compact' : '');
  host.appendChild(sheet);

  var systems = [];     // { el, svg, bar, startBeat, endBeat, anchors: [[beat, x]], top }
  var marks = {};       // event id -> class list kept across re-layouts
  var current = -1;
  var barBeat = null;
  var laidW = 0;
  var G = 10;

  function staffTops(sysTop) {
    var tops = {};
    var y = sysTop;
    song.staves.forEach(function (s, i) {
      if (i > 0) y += 4 * G + 4.4 * G;
      tops[s] = y;
    });
    return tops;
  }

  function yFor(step, staff, top) {
    return top + 4 * G - (step - BOTTOM_STEP[staff]) * G / 2;
  }

  // ---- horizontal layout ----
  function onsetsOf(m) {
    var beats = {};
    song.staves.forEach(function (s) {
      m.staves[s].forEach(function (ev) { beats[(ev.beat - m.startBeat).toFixed(4)] = true; });
    });
    var list = Object.keys(beats).map(Number).sort(function (a, b) { return a - b; });
    return list.map(function (b, i) {
      var next = i + 1 < list.length ? list[i + 1] : m.beats;
      return { beat: b, span: Math.max(0.5, next - b) };
    });
  }
  function spaceFor(span) { return G * (1.7 + 1.3 * Math.sqrt(span)); }

  // Usable width inside the host (its padding excluded), so lines never overflow.
  function innerWidth() {
    var cs = window.getComputedStyle(host);
    return (host.clientWidth || 320) - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  }

  function layout() {
    laidW = host.clientWidth;
    var width = Math.max(compact ? 60 : 200, innerWidth());
    G = compact ? opts.gap || 5 : Math.max(9, Math.min(14, width / 36));
    sheet.innerHTML = '';
    systems = [];
    var clefW = Math.max.apply(null, song.staves.map(function (s) { return CLEFS[s].width; })) * G + G * 1.1;
    var timeW = G * 2.6;
    var braceW = song.staves.length > 1 ? G * 1.4 : 0;
    var padL = G * 0.6;

    var plans = song.measures.map(function (m) {
      var onsets = onsetsOf(m);
      var w = G * 1.4 + onsets.reduce(function (sum, o) { return sum + spaceFor(o.span); }, 0) + G * 0.4;
      return { m: m, onsets: onsets, natural: w };
    });
    if (compact && opts.maxMeasures) plans = plans.slice(0, opts.maxMeasures);

    // Fill lines greedily.
    var lines = [];
    var line = null;
    plans.forEach(function (p) {
      var head = padL + braceW + clefW + (lines.length === 0 && (!line || !line.items.length) ? timeW : 0);
      if (!line) line = { head: head, items: [], used: 0 };
      var room = width - line.head - G * 0.4;
      if (line.items.length && line.used + p.natural > room && !compact) {
        lines.push(line);
        line = { head: padL + braceW + clefW, items: [], used: 0 };
        room = width - line.head - G * 0.4;
      }
      line.items.push(p);
      line.used += p.natural;
    });
    if (line && line.items.length) lines.push(line);

    var staffSpan = (song.staves.length - 1) * (4 * G + 4.4 * G) + 4 * G;
    var padTop = G * 3.2;
    var padBottom = G * 3.4;
    var sysH = padTop + staffSpan + padBottom;

    lines.forEach(function (ln, li) {
      var room = width - ln.head - G * 0.4;
      var last = li === lines.length - 1;
      var stretch = room / ln.used;
      if (compact || (last && ln.used < room * 0.72)) stretch = Math.min(stretch, 1.15);
      stretch = Math.max(0.6, stretch);
      drawSystem(ln, li, width, sysH, padTop, padL, braceW, clefW, timeW, stretch);
    });
    reapply();
  }

  function el(name, attrs, parent) {
    var n = document.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }

  function drawSystem(ln, li, width, sysH, padTop, padL, braceW, clefW, timeW, stretch) {
    var wrap = document.createElement('div');
    wrap.className = 'song-system';
    var svg = el('svg', { viewBox: '0 0 ' + f(width) + ' ' + f(sysH), width: f(width), height: f(sysH), 'aria-hidden': 'true' });
    wrap.appendChild(svg);
    sheet.appendChild(wrap);
    var tops = staffTops(padTop);
    var firstTop = tops[song.staves[0]];
    var lastBottom = tops[song.staves[song.staves.length - 1]] + 4 * G;
    var staffLeft = padL + braceW;
    var endX = staffLeft + (ln.head - staffLeft) + ln.items.reduce(function (s, p) { return s + p.natural * stretch; }, 0);
    if (compact) endX = Math.min(endX, width - 1);

    var g = el('g', { class: 'song-lines' }, svg);
    song.staves.forEach(function (s) {
      for (var i = 0; i < 5; i += 1) {
        el('line', { x1: f(staffLeft), x2: f(endX), y1: f(tops[s] + i * G), y2: f(tops[s] + i * G) }, g);
      }
      var clefX = staffLeft + G * 0.35;
      g.insertAdjacentHTML('beforeend', clefMarkup(s, clefX, tops[s], G, 'song-clef'));
      if (li === 0 && !compact) {
        var tx = staffLeft + clefW + timeW / 2 - G * 0.2;
        var parts = song.time.split('/');
        el('text', { class: 'song-time', x: f(tx), y: f(tops[s] + G), 'font-size': f(G * 2.3) }, g).textContent = parts[0];
        el('text', { class: 'song-time', x: f(tx), y: f(tops[s] + 3 * G), 'font-size': f(G * 2.3) }, g).textContent = parts[1];
      }
    });
    // Brace + system line when both staves show.
    if (song.staves.length > 1) {
      var bx = padL + braceW * 0.15;
      var h = (lastBottom - firstTop) / 2;
      var w = braceW * 0.7;
      el('path', { class: 'song-brace', d: 'M' + f(bx + w) + ' ' + f(firstTop) +
        ' C' + f(bx) + ' ' + f(firstTop + h * 0.1) + ' ' + f(bx + w * 0.7) + ' ' + f(firstTop + h * 0.8) + ' ' + f(bx) + ' ' + f(firstTop + h) +
        ' C' + f(bx + w * 0.7) + ' ' + f(firstTop + h * 1.2) + ' ' + f(bx) + ' ' + f(firstTop + h * 1.9) + ' ' + f(bx + w) + ' ' + f(lastBottom) }, svg);
    }
    el('line', { class: 'song-bar-line', x1: f(staffLeft), x2: f(staffLeft), y1: f(firstTop), y2: f(lastBottom) }, svg);

    // Measure number at the start of each line (like printed music).
    if (!compact && li > 0) {
      el('text', { class: 'song-measure-num', x: f(staffLeft + 2), y: f(firstTop - G * 1.2), 'font-size': f(G * 1.05) }, svg).textContent = String(ln.items[0].m.number || 1);
    }

    var notesG = el('g', { class: 'song-notes' }, svg);
    var anchors = [];
    var x = ln.head;
    ln.items.forEach(function (p, pi) {
      var m = p.m;
      var mx = x;
      var cursor = mx + G * 1.4 * stretch;
      var xAt = {};
      p.onsets.forEach(function (o) {
        xAt[o.beat.toFixed(4)] = cursor + G * 0.4;
        cursor += spaceFor(o.span) * stretch;
      });
      var mEnd = mx + p.natural * stretch;
      anchors.push([m.startBeat, mx + G * 0.6]);
      p.onsets.forEach(function (o) { anchors.push([m.startBeat + o.beat, xAt[o.beat.toFixed(4)]]); });
      song.staves.forEach(function (s) {
        m.staves[s].forEach(function (ev) {
          drawEvent(notesG, ev, xAt[(ev.beat - m.startBeat).toFixed(4)], tops[s], m);
        });
      });
      var isEnd = m.index === song.measures.length - 1;
      if (isEnd && !compact) {
        el('line', { class: 'song-bar-line', x1: f(mEnd - G * 0.55), x2: f(mEnd - G * 0.55), y1: f(firstTop), y2: f(lastBottom) }, svg);
        el('rect', { class: 'song-final-bar', x: f(mEnd - G * 0.35), y: f(firstTop), width: f(G * 0.35), height: f(lastBottom - firstTop) }, svg);
      } else if (!compact || pi < ln.items.length - 1) {
        el('line', { class: 'song-bar-line', x1: f(mEnd), x2: f(mEnd), y1: f(firstTop), y2: f(lastBottom) }, svg);
      }
      x = mEnd;
    });
    var lastM = ln.items[ln.items.length - 1].m;
    anchors.push([lastM.startBeat + lastM.beats, x - G * 0.3]);

    // Timing bar: spans only the staves in play, one system at a time.
    var bar = el('g', { class: 'song-timing-bar', visibility: 'hidden' }, svg);
    el('rect', { x: f(-G * 0.18), y: f(firstTop - G * 1.1), width: f(G * 0.36), height: f(lastBottom - firstTop + G * 2.2), rx: f(G * 0.18) }, bar);

    systems.push({
      el: wrap,
      svg: svg,
      bar: bar,
      startBeat: ln.items[0].m.startBeat,
      endBeat: lastM.startBeat + lastM.beats,
      anchors: anchors
    });
    drawTies(notesG, tops);
  }

  function drawEvent(parent, ev, x, top, m) {
    var g = el('g', { class: 'song-ev' + (ev.rest ? ' is-rest' : '') + (ev.tiedFrom ? ' is-held' : ''), 'data-ev': ev.id }, parent);
    var d = DURATIONS[ev.dur];
    if (ev.rest) {
      var full = Math.abs(ev.beats - m.full) < 1e-6 && m.staves[ev.staff].length === 1;
      drawRest(g, full ? 'w' : ev.dur, full ? x + G * 0.3 : x, top);
      return;
    }
    var y = yFor(ev.step, ev.staff, top);
    ev._x = x;
    ev._y = y;
    // Ledger lines.
    var below = BOTTOM_STEP[ev.staff];
    var above = below + 8;
    for (var st = below - 2; st >= ev.step; st -= 2) {
      el('line', { class: 'song-ledger', x1: f(x - G * 0.95), x2: f(x + G * 0.95), y1: f(yFor(st, ev.staff, top)), y2: f(yFor(st, ev.staff, top)) }, g);
    }
    for (var st2 = above + 2; st2 <= ev.step; st2 += 2) {
      el('line', { class: 'song-ledger', x1: f(x - G * 0.95), x2: f(x + G * 0.95), y1: f(yFor(st2, ev.staff, top)), y2: f(yFor(st2, ev.staff, top)) }, g);
    }
    el('circle', { class: 'song-halo', cx: f(x), cy: f(y), r: f(G * 1.15) }, g);
    var hollow = d.glyph === 'half' || d.glyph === 'whole';
    var whole = d.glyph === 'whole';
    el('ellipse', {
      class: 'song-head' + (hollow ? ' is-hollow' : ''),
      cx: f(x), cy: f(y), rx: f(G * (whole ? 0.72 : 0.62)), ry: f(G * (whole ? 0.48 : 0.44)),
      transform: whole ? '' : 'rotate(-20 ' + f(x) + ' ' + f(y) + ')',
      'stroke-width': f(G * (whole ? 0.2 : 0.16))
    }, g);
    if (!whole) {
      var up = ev.step < MIDDLE_STEP[ev.staff];
      var sx = up ? x + G * 0.56 : x - G * 0.56;
      var sy2 = up ? y - G * 3.4 : y + G * 3.4;
      el('line', { class: 'song-stem', x1: f(sx), x2: f(sx), y1: f(y + (up ? -G * 0.15 : G * 0.15)), y2: f(sy2), 'stroke-width': f(G * 0.13) }, g);
      if (d.glyph === 'eighth') {
        var dir = up ? 1 : -1;
        el('path', { class: 'song-flag', d: 'M' + f(sx) + ' ' + f(sy2) + ' q ' + f(G * 0.2) + ' ' + f(dir * G * 1.1) + ' ' + f(G * 1.0) + ' ' + f(dir * G * 1.6) + ' q ' + f(G * 0.3) + ' ' + f(dir * G * 0.5) + ' ' + f(-G * 0.1) + ' ' + f(dir * G * 1.3), 'stroke-width': f(G * 0.16) }, g);
      }
    }
    if (d.dot) {
      var onLine = (ev.step - BOTTOM_STEP[ev.staff]) % 2 === 0;
      el('circle', { class: 'song-dot', cx: f(x + G * 1.05), cy: f(onLine ? y - G * 0.5 : y), r: f(G * 0.18) }, g);
    }
    if (ev.fermata) {
      var fy = Math.min(top - G * 1.0, y - G * 4.2);
      el('path', { class: 'song-fermata', d: 'M' + f(x - G * 0.9) + ' ' + f(fy) + ' a ' + f(G * 0.9) + ' ' + f(G * 0.9) + ' 0 0 1 ' + f(G * 1.8) + ' 0', 'stroke-width': f(G * 0.16) }, g);
      el('circle', { class: 'song-dot', cx: f(x), cy: f(fy - G * 0.25), r: f(G * 0.16) }, g);
    }
    if (showLetters) {
      el('text', { class: 'song-letter' + (hollow ? ' on-hollow' : ''), x: f(x), y: f(y + G * 0.02), 'font-size': f(G * 0.78) }, g).textContent = ev.pitch.charAt(0);
    }
  }

  function drawRest(g, dur, x, top) {
    var mid = top + 2 * G;
    if (dur === 'w') { el('rect', { class: 'song-rest', x: f(x - G * 0.6), y: f(top + G), width: f(G * 1.2), height: f(G * 0.5) }, g); return; }
    if (dur === 'h' || dur === 'h.') { el('rect', { class: 'song-rest', x: f(x - G * 0.6), y: f(mid - G * 0.5), width: f(G * 1.2), height: f(G * 0.5) }, g); }
    else if (dur === 'q' || dur === 'q.') {
      el('path', { class: 'song-rest-stroke', d: 'M' + f(x - G * 0.25) + ' ' + f(mid - G * 1.5) + ' l ' + f(G * 0.6) + ' ' + f(G * 0.75) + ' l ' + f(-G * 0.55) + ' ' + f(G * 0.65) + ' l ' + f(G * 0.6) + ' ' + f(G * 0.7) + ' q ' + f(-G * 0.9) + ' ' + f(-G * 0.35) + ' ' + f(-G * 0.5) + ' ' + f(G * 0.7), 'stroke-width': f(G * 0.3) }, g);
    } else {
      el('circle', { class: 'song-rest', cx: f(x - G * 0.25), cy: f(mid - G * 0.55), r: f(G * 0.24) }, g);
      el('path', { class: 'song-rest-stroke', d: 'M' + f(x - G * 0.3) + ' ' + f(mid - G * 0.45) + ' L ' + f(x + G * 0.35) + ' ' + f(mid - G * 0.7) + ' L ' + f(x - G * 0.05) + ' ' + f(mid + G * 0.9), 'stroke-width': f(G * 0.16) }, g);
    }
    if (dur.indexOf('.') !== -1) el('circle', { class: 'song-dot', cx: f(x + G * 0.8), cy: f(mid - G * 0.5), r: f(G * 0.18) }, g);
  }

  // Ties between notes drawn on this system (a tie across lines is drawn as two halves).
  function drawTies(parent, tops) {
    var drawn = parent.querySelectorAll('.song-ev:not(.is-rest)');
    var onThis = {};
    Array.prototype.forEach.call(drawn, function (n) { onThis[n.getAttribute('data-ev')] = true; });
    song.staves.forEach(function (s) {
      var list = song.events.filter(function (e) { return e.staff === s; });
      list.forEach(function (ev, i) {
        if (!ev.tie) return;
        var next = list[i + 1];
        var a = onThis[ev.id] ? ev : null;
        var b = next && onThis[next.id] ? next : null;
        if (!a && !b) return;
        var below = (a || b).step < MIDDLE_STEP[s];
        var dy = below ? G * 0.7 : -G * 0.7;
        var y = (a || b)._y + dy;
        var x1 = a ? a._x + G * 0.5 : (b._x - G * 2.2);
        var x2 = b ? b._x - G * 0.5 : (a._x + G * 2.4);
        var bend = below ? G * 0.9 : -G * 0.9;
        el('path', { class: 'song-tie', d: 'M' + f(x1) + ' ' + f(y) + ' Q ' + f((x1 + x2) / 2) + ' ' + f(y + bend) + ' ' + f(x2) + ' ' + f(y), 'stroke-width': f(G * 0.16) }, parent);
      });
    });
  }

  // ---- state ----
  function reapply() {
    Object.keys(marks).forEach(function (id) { apply(id); });
    if (current >= 0) setStep(current, true);
    if (barBeat !== null) setBar(barBeat);
  }
  function nodeFor(id) { return sheet.querySelector('[data-ev="' + id + '"]'); }
  function apply(id) {
    var n = nodeFor(id);
    if (!n) return;
    n.setAttribute('class', n.getAttribute('class').replace(/\s+is-(right|wrong|perfect|good|miss|done)\b/g, '') + (marks[id] ? ' ' + marks[id] : ''));
  }
  function mark(id, cls) {
    marks[id] = cls || '';
    apply(id);
  }
  function flash(id, cls) {
    var n = nodeFor(id);
    if (!n) return;
    n.classList.remove(cls);
    void n.getBoundingClientRect();
    n.classList.add(cls);
    window.setTimeout(function () { n.classList.remove(cls); }, 420);
  }
  function clearMarks() {
    marks = {};
    Array.prototype.forEach.call(sheet.querySelectorAll('.song-ev'), function (n) {
      n.setAttribute('class', n.getAttribute('class').replace(/\s+is-(right|wrong|perfect|good|miss|done|current)\b/g, ''));
    });
  }
  function setStep(i, quiet) {
    current = i;
    Array.prototype.forEach.call(sheet.querySelectorAll('.song-ev.is-current'), function (n) { n.classList.remove('is-current'); });
    var step = song.steps[i];
    if (!step) return;
    step.notes.forEach(function (ev) { var n = nodeFor(ev.id); if (n) n.classList.add('is-current'); });
    if (!quiet) scrollToBeat(step.beat, true);
  }

  function systemIndexForBeat(beat) {
    for (var i = 0; i < systems.length; i += 1) {
      if (beat < systems[i].endBeat - 1e-6) return i;
    }
    return systems.length - 1;
  }
  function xForBeat(sys, beat) {
    var a = sys.anchors;
    for (var i = 1; i < a.length; i += 1) {
      if (beat <= a[i][0]) {
        var t = (beat - a[i - 1][0]) / Math.max(1e-6, a[i][0] - a[i - 1][0]);
        return a[i - 1][1] + (a[i][1] - a[i - 1][1]) * Math.max(0, Math.min(1, t));
      }
    }
    return a[a.length - 1][1];
  }
  var shownBarSys = -1;
  function setBar(beat) {
    barBeat = beat;
    if (beat === null) {
      systems.forEach(function (s) { s.bar.setAttribute('visibility', 'hidden'); });
      shownBarSys = -1;
      return;
    }
    var si = systemIndexForBeat(Math.max(0, beat));
    if (si !== shownBarSys) {
      systems.forEach(function (s, i) { s.bar.setAttribute('visibility', i === si ? 'visible' : 'hidden'); });
      shownBarSys = si;
    }
    systems[si].bar.setAttribute('transform', 'translate(' + f(xForBeat(systems[si], Math.max(0, beat))) + ' 0)');
  }
  var scrolledSys = -1;
  function scrollToBeat(beat, smooth) {
    var si = systemIndexForBeat(beat);
    if (si === scrolledSys) return;
    scrolledSys = si;
    var target = systems[si].el.offsetTop - sheet.offsetTop;
    host.scrollTo({ top: Math.max(0, target - 4), behavior: smooth ? 'smooth' : 'auto' });
  }

  var resizeObs = typeof ResizeObserver === 'function' ? new ResizeObserver(function () {
    if (Math.abs((host.clientWidth || 0) - laidW) > 2) { scrolledSys = -1; shownBarSys = -1; layout(); }
  }) : null;
  if (resizeObs) resizeObs.observe(host);
  layout();

  return {
    setStep: setStep,
    mark: mark,
    flash: flash,
    clearMarks: clearMarks,
    setBar: setBar,
    scrollToBeat: function (beat, smooth) { scrolledSys = -1; scrollToBeat(beat, smooth); },
    followBeat: scrollToBeat,
    setLetters: function (on) { showLetters = !!on && !compact; scrolledSys = -1; shownBarSys = -1; layout(); },
    relayout: function () { scrolledSys = -1; shownBarSys = -1; layout(); },
    destroy: function () { if (resizeObs) resizeObs.disconnect(); sheet.remove(); }
  };
}
