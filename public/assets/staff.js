import { getNote } from './notes.js';
import { clefMarkup } from './clefs.js?v=1';

export function showLetterAt(state, index) {
  if (!state) return true;
  if (state.showLetters === false) return false;
  if (typeof state.hideLettersFrom === 'number') return index < state.hideLettersFrom;
  return true;
}

var LINE_GAP = 26;
var STAFF_TOP = 28;
var VIEW_W = 720;
var VIEW_H = 180;
var STAFF_LEFT = 18;
var STAFF_RIGHT = 702;
var GRAND_BASS_TOP = STAFF_TOP + LINE_GAP * 4 + 72;
var HEAD_W = 38;
var LINE_STROKE = 2.4;
var LEDGER_STROKE = 4;

function setLayout(width, height, grand) {
  var w = Math.max(width, 40);
  VIEW_W = w;
  var padX = Math.max(6, w * 0.012);
  LINE_GAP = (w - padX * 2) / (grand ? 18 : 24);
  HEAD_W = LINE_GAP * 1.46;
  LINE_STROKE = Math.max(1.5, LINE_GAP * 0.092);
  LEDGER_STROKE = Math.max(2.2, LINE_GAP * 0.15);
  // A grand staff's lines start to the right of its brace.
  STAFF_LEFT = grand ? padX + LINE_GAP * 1.3 : padX;
  STAFF_RIGHT = w - padX;
  var spaceTop = LINE_GAP * 1.55;
  var spaceBottom = LINE_GAP * 1.95;
  STAFF_TOP = spaceTop;
  if (grand) {
    GRAND_BASS_TOP = STAFF_TOP + LINE_GAP * 4 + LINE_GAP * 2.4;
    VIEW_H = GRAND_BASS_TOP + LINE_GAP * 4 + spaceBottom;
  } else {
    GRAND_BASS_TOP = STAFF_TOP + LINE_GAP * 4 + LINE_GAP * 2.4;
    VIEW_H = STAFF_TOP + LINE_GAP * 4 + spaceBottom;
  }
}

function lineY(top, indexFromTop) {
  return top + indexFromTop * LINE_GAP;
}

function trebleY(stepsFromC, top) {
  var e4 = lineY(top, 4);
  return e4 - (stepsFromC - 2) * (LINE_GAP / 2);
}

// Bass: G2 on the bottom line, so C3 (stepsFromC 0) is the 2nd space, three
// half-steps up (same as seal-chase.js / step-skip-jump.js).
function bassY(stepsFromC, top) {
  var g2 = lineY(top, 4);
  return g2 - (stepsFromC + 3) * (LINE_GAP / 2);
}

function noteY(note, topForClef) {
  if (note.clef === 'bass') return bassY(note.stepsFromC, topForClef);
  return trebleY(note.stepsFromC, topForClef);
}

// { line: n } or { space: n } (bass Meet lessons): highlight line n (1-5) or
// space n (1-4) inside the staff, counted from the bottom, and number the
// lines or spaces down the right edge.
function guidedStaffLines(x1, x2, top, guide) {
  var html = '';
  var lineEnd = x2 - LINE_GAP * 2.4;
  var numberX = x2 - LINE_GAP * 0.8;
  var count = guide.line ? 5 : 4;
  var target = guide.line || guide.space;
  // y of line or space n (1 = bottom).
  function yOf(n) {
    return guide.line ? lineY(top, 5 - n) : lineY(top, 4 - n) + LINE_GAP * 0.5;
  }
  var hy = yOf(target);
  var band = guide.line ? LINE_GAP * 0.72 : LINE_GAP * 1.04;
  html += '<rect class="' + (guide.line ? 'staff-line-highlight' : 'staff-space-highlight') + '" x="' + (x1 - LINE_GAP * 0.45).toFixed(1) + '" y="' + (hy - band / 2).toFixed(1) + '" width="' + (lineEnd - x1 + LINE_GAP * 0.9).toFixed(1) + '" height="' + band.toFixed(1) + '" rx="' + (band / 2).toFixed(1) + '" />';
  for (var i = 0; i < 5; i += 1) {
    var y = lineY(top, i);
    html += '<line class="staff-line" x1="' + x1.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + lineEnd.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke-width="' + LINE_STROKE.toFixed(2) + '" />';
  }
  for (var n = 1; n <= count; n += 1) {
    var ny = yOf(n);
    if (n === target) {
      html += '<circle class="staff-line-number-highlight" cx="' + numberX.toFixed(1) + '" cy="' + (ny - LINE_GAP * 0.04).toFixed(1) + '" r="' + (LINE_GAP * 0.68).toFixed(1) + '" />';
    }
    html += '<text class="staff-line-number" x="' + numberX.toFixed(1) + '" y="' + ny.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle">' + n + '</text>';
  }
  return html;
}

function staffLines(x1, x2, top, lineGuide) {
  if (lineGuide && typeof lineGuide === 'object') return guidedStaffLines(x1, x2, top, lineGuide);
  var html = '';
  var guideKind = lineGuide;
  var lineEnd = guideKind ? x2 - LINE_GAP * 2.4 : x2;
  if (guideKind === 'd' || guideKind === 'f') {
    var highlightedSpace = guideKind === 'd' ? 1 : 2;
    var highlightedSpaceY = lineY(top, 4 - highlightedSpace + 1) + LINE_GAP * 0.5;
    html += '<rect class="staff-space-highlight" x="' + (x1 - LINE_GAP * 0.45).toFixed(1) + '" y="' + (highlightedSpaceY - LINE_GAP * 0.52).toFixed(1) + '" width="' + (lineEnd - x1 + LINE_GAP * 0.9).toFixed(1) + '" height="' + (LINE_GAP * 1.04).toFixed(1) + '" rx="' + (LINE_GAP * 0.52).toFixed(1) + '" />';
  }
  for (var i = 0; i < 5; i += 1) {
    var y = lineY(top, i);
    var isHighlightedLine = guideKind === 'e' ? i === 4 : guideKind === 'g' ? i === 3 : false;
    var lineClass = isHighlightedLine ? 'staff-line staff-line-' + guideKind : 'staff-line';
    if (isHighlightedLine) {
      html += '<rect class="staff-line-highlight" x="' + (x1 - LINE_GAP * 0.45).toFixed(1) + '" y="' + (y - LINE_GAP * 0.36).toFixed(1) + '" width="' + (lineEnd - x1 + LINE_GAP * 0.9).toFixed(1) + '" height="' + (LINE_GAP * 0.72).toFixed(1) + '" rx="' + (LINE_GAP * 0.36).toFixed(1) + '" />';
    }
    html += '<line class="' + lineClass + '" x1="' + x1.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + lineEnd.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke-width="' + LINE_STROKE.toFixed(2) + '" />';
    if (guideKind && guideKind !== 'd' && guideKind !== 'f') {
      var number = 5 - i;
      var numberClass = 'staff-line-number';
      var numberX = x2 - LINE_GAP * 0.8;
      if ((number === 1 && guideKind === 'e') || (number === 2 && guideKind === 'g')) {
        html += '<circle class="staff-line-number-highlight" cx="' + numberX.toFixed(1) + '" cy="' + (y - LINE_GAP * 0.04).toFixed(1) + '" r="' + (LINE_GAP * 0.68).toFixed(1) + '" />';
      }
      html += '<text class="' + numberClass + '" x="' + numberX.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle">' + number + '</text>';
    }
  }
  if (guideKind === 'c') {
    var cY = lineY(top, 4) + LINE_GAP;
    var cX = (x1 + x2) / 2;
    var labelX = x2 - LINE_GAP * 2.2;
    html += '<rect class="staff-c-ledger-highlight" x="' + (cX - LINE_GAP * 1.45).toFixed(1) + '" y="' + (cY - LINE_GAP * 0.36).toFixed(1) + '" width="' + (LINE_GAP * 2.9).toFixed(1) + '" height="' + (LINE_GAP * 0.72).toFixed(1) + '" rx="' + (LINE_GAP * 0.36).toFixed(1) + '" />';
    var trioXs = noteXs(3);
    html += '<rect class="staff-c-ledger-highlight-trio" x="' + (trioXs[0] - LINE_GAP * 1.45).toFixed(1) + '" y="' + (cY - LINE_GAP * 0.36).toFixed(1) + '" width="' + (trioXs[2] - trioXs[0] + LINE_GAP * 2.9).toFixed(1) + '" height="' + (LINE_GAP * 0.72).toFixed(1) + '" rx="' + (LINE_GAP * 0.36).toFixed(1) + '" />';
    html += '<rect class="staff-middle-c-highlight" x="' + (labelX - LINE_GAP * 2.15).toFixed(1) + '" y="' + (cY - LINE_GAP * 0.55).toFixed(1) + '" width="' + (LINE_GAP * 4.3).toFixed(1) + '" height="' + (LINE_GAP * 1.1).toFixed(1) + '" rx="' + (LINE_GAP * 0.55).toFixed(1) + '" />';
    html += '<text class="staff-middle-c" x="' + labelX.toFixed(1) + '" y="' + cY.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle">Middle C</text>';
  }
  if (guideKind === 'd' || guideKind === 'f') {
    var dX = x2 - LINE_GAP * 0.8;
    for (var space = 0; space < 6; space += 1) {
      var spaceNumber = space + 1;
      var spaceY = lineY(top, 4 - space) + LINE_GAP * 0.5;
      if (spaceNumber === highlightedSpace) {
        html += '<circle class="staff-line-number-highlight" cx="' + dX.toFixed(1) + '" cy="' + (spaceY - LINE_GAP * 0.04).toFixed(1) + '" r="' + (LINE_GAP * 0.68).toFixed(1) + '" />';
      }
      html += '<text class="staff-line-number" x="' + dX.toFixed(1) + '" y="' + spaceY.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle">' + spaceNumber + '</text>';
    }
  }
  return html;
}

// The shared clefs (clefs.js), so every staff in the app draws the same symbols.
function clefGlyph(kind, top) {
  var x = kind === 'bass' ? STAFF_LEFT + LINE_GAP * 0.3 : STAFF_LEFT + LINE_GAP * 0.15;
  return clefMarkup(kind, x, top, LINE_GAP, 'staff-clef ' + (kind === 'bass' ? 'bass' : 'treble'));
}

// Curly brace joining a grand staff, left of the lines, plus the line that
// joins the two staffs. The brace is two lobes that meet in a point at the
// middle, thickest halfway along each lobe.
function brace(top, bottom) {
  var w = LINE_GAP * 0.95;
  var left = STAFF_LEFT - LINE_GAP * 0.3 - w;
  var half = (bottom - top) / 2;
  function p(x, y) { return (left + x * w).toFixed(1) + ' ' + (top + y * half).toFixed(1); }
  var d = 'M' + p(1, 0) +
    ' C' + p(0.3, 0.06) + ' ' + p(0.62, 0.5) + ' ' + p(0.5, 0.78) +
    ' C' + p(0.44, 0.92) + ' ' + p(0.25, 0.98) + ' ' + p(0, 1) +
    ' C' + p(0.25, 1.02) + ' ' + p(0.44, 1.08) + ' ' + p(0.5, 1.22) +
    ' C' + p(0.62, 1.5) + ' ' + p(0.3, 1.94) + ' ' + p(1, 2) +
    ' C' + p(0.6, 1.92) + ' ' + p(0.78, 1.5) + ' ' + p(0.7, 1.22) +
    ' C' + p(0.64, 1.06) + ' ' + p(0.35, 1) + ' ' + p(0, 1) +
    ' C' + p(0.35, 1) + ' ' + p(0.64, 0.94) + ' ' + p(0.7, 0.78) +
    ' C' + p(0.78, 0.5) + ' ' + p(0.6, 0.08) + ' ' + p(1, 0) + ' Z';
  return '<path class="staff-brace" d="' + d + '" />' +
    '<line class="staff-system" x1="' + STAFF_LEFT.toFixed(1) + '" y1="' + top.toFixed(1) + '" x2="' + STAFF_LEFT.toFixed(1) + '" y2="' + bottom.toFixed(1) + '" stroke-width="' + LINE_STROKE.toFixed(2) + '" />';
}

function ledger(cx, cy) {
  var half = LINE_GAP * 1.35;
  return '<line class="staff-ledger" x1="' + (cx - half) + '" y1="' + cy + '" x2="' + (cx + half) + '" y2="' + cy + '" stroke-width="' + LEDGER_STROKE.toFixed(2) + '" />';
}

var NOTE_GLYPHS = {
  quarter: {
    href: 'assets/note-quarter.png',
    imgW: 887,
    imgH: 1774,
    headCx: 449.1,
    headCy: 1510.0,
    headW: 597
  },
  half: {
    href: 'assets/note-half.png',
    imgW: 1254,
    imgH: 1254,
    headCx: 533.9,
    headCy: 1043.5,
    headW: 434
  },
  whole: {
    href: 'assets/note-whole.png',
    imgW: 2000,
    imgH: 1167,
    headCx: 915.5,
    headCy: 581.6,
    headW: 1833
  }
};

function noteGlyph(duration) {
  return NOTE_GLYPHS[duration] || NOTE_GLYPHS.quarter;
}

function hearSparks(cx, cy) {
  var s = HEAD_W / 38;
  return (
    '<g class="staff-hear-sparks" aria-hidden="true">' +
      '<rect x="' + (cx + 26 * s) + '" y="' + (cy - 16 * s) + '" width="' + (16 * s) + '" height="' + (6 * s) + '" rx="' + (3 * s) + '" transform="rotate(-28 ' + (cx + 34 * s) + ' ' + (cy - 13 * s) + ')" />' +
      '<rect x="' + (cx + 28 * s) + '" y="' + (cy + 8 * s) + '" width="' + (13 * s) + '" height="' + (5 * s) + '" rx="' + (2.5 * s) + '" transform="rotate(22 ' + (cx + 34 * s) + ' ' + (cy + 10 * s) + ')" />' +
      '<rect x="' + (cx - 42 * s) + '" y="' + (cy - 12 * s) + '" width="' + (14 * s) + '" height="' + (5 * s) + '" rx="' + (2.5 * s) + '" transform="rotate(18 ' + (cx - 35 * s) + ' ' + (cy - 9 * s) + ')" />' +
    '</g>'
  );
}

function successSparks(cx, cy) {
  var s = HEAD_W / 38;
  var w = 48 * s;
  var h = 58 * s;
  var gap = 6 * s;
  var r = HEAD_W / 2;
  return (
    '<g class="staff-success-sparks" aria-hidden="true">' +
      '<image class="staff-success-spark staff-success-spark-left" href="assets/note-left-sparks.png" x="' + (cx - r - gap - w).toFixed(1) + '" y="' + (cy - h / 2).toFixed(1) + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMaxYMid meet" />' +
      '<image class="staff-success-spark staff-success-spark-right" href="assets/note-right-sparks.png" x="' + (cx + r + gap).toFixed(1) + '" y="' + (cy - h / 2).toFixed(1) + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMinYMid meet" />' +
    '</g>'
  );
}

function noteSvg(cx, cy, stemUp, index, extra, duration, letter, noteId) {
  var spec = noteGlyph(duration);
  var scale = HEAD_W / spec.headW;
  var imgW = spec.imgW * scale;
  var imgH = spec.imgH * scale;
  var x = -spec.headCx * scale;
  var y = -spec.headCy * scale;
  var flip = duration !== 'whole' && !stemUp ? ' transform="rotate(180)"' : '';
  var label = letter ? String(letter) : '';
  var letterSize = HEAD_W * 0.45;
  var labelMarkup = label
    ? '<text class="staff-note-letter" x="' + (-HEAD_W * 0.04).toFixed(1) + '" y="' + (HEAD_W * 0.02).toFixed(1) + '" font-size="' + letterSize.toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + label + '</text>'
    : '';
  return (
    '<g class="staff-note" data-index="' + index + '" data-note="' + (noteId || '') + '" data-duration="' + (duration || 'quarter') + '" transform="translate(' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')">' +
      '<g class="staff-note-body">' +
        (extra || '') +
        successSparks(0, 0) +
        hearSparks(0, 0) +
        '<image class="staff-note-glyph" href="' + spec.href + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + imgW.toFixed(1) + '" height="' + imgH.toFixed(1) + '"' + flip + ' />' +
        labelMarkup +
      '</g>' +
    '</g>'
  );
}


function noteX() {
  return (STAFF_LEFT + STAFF_RIGHT) / 2;
}

function noteXs(count) {
  var mid = noteX();
  if (count <= 1) return [mid];
  var minX = STAFF_LEFT + LINE_GAP * 3.4;
  var maxX = STAFF_RIGHT - LINE_GAP * 1.1;
  var gap = Math.min(LINE_GAP * 6.2, (maxX - minX) / (count - 1));
  var start = mid - (gap * (count - 1)) / 2;
  if (start < minX) start = minX;
  var xs = [];
  for (var i = 0; i < count; i += 1) {
    xs.push(start + gap * i);
  }
  return xs;
}

export function mountStaff(element, options) {
  if (!element) {
    return {
      show: function () {},
      showNotes: function () {},
      setCurrent: function () {},
      markDone: function () {},
      flashCorrect: function () {},
      flashHear: function () {},
      clear: function () {},
      showHelp: function () {},
      hideHelp: function () {}
    };
  }
  var mode = (options && options.clef) || 'treble';
  var lineGuide = options && options.lineGuide;
  if (mode === 'both') mode = 'grand';
  var grand = mode === 'grand';
  var svg = null;
  var layer = null;
  var lastIds = [];
  var lastState = null;
  var laidW = 0;
  var laidH = 0;

  var defs =
    '<defs>' +
      '<filter id="note-tint-grey" color-interpolation-filters="sRGB">' +
        '<feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.45  0 0 0 0 0.50  0 0 0 1 0"/>' +
      '</filter>' +
      '<filter id="note-tint-green" color-interpolation-filters="sRGB">' +
        '<feColorMatrix type="matrix" values="0 0 0 0 0.184  0 0 0 0 0.612  0 0 0 0 0.314  0 0 0 1 0"/>' +
      '</filter>' +
      '<filter id="note-tint-gold" color-interpolation-filters="sRGB">' +
        '<feColorMatrix type="matrix" values="0 0 0 0 0.788  0 0 0 0 0.537  0 0 0 0 0.071  0 0 0 1 0"/>' +
      '</filter>' +
    '</defs>';
  function staffInner() {
    var x1 = STAFF_LEFT;
    var x2 = STAFF_RIGHT;
    var inner = defs;
    if (grand) {
      inner += brace(STAFF_TOP, lineY(GRAND_BASS_TOP, 4));
      inner += staffLines(x1, x2, STAFF_TOP, lineGuide);
      inner += clefGlyph('treble', STAFF_TOP);
      inner += staffLines(x1, x2, GRAND_BASS_TOP, false);
      inner += clefGlyph('bass', GRAND_BASS_TOP);
    } else {
      inner += staffLines(x1, x2, STAFF_TOP, lineGuide);
      inner += clefGlyph(mode, STAFF_TOP);
    }
    return inner;
  }

  function paintFrame() {
    var w = element.clientWidth;
    if (w < 8) return;
    laidW = w;
    setLayout(w, 0, grand);
    element.innerHTML =
      '<svg class="pogo-staff" viewBox="0 0 ' + VIEW_W.toFixed(1) + ' ' + VIEW_H.toFixed(1) + '" preserveAspectRatio="xMidYMid meet" role="img" aria-hidden="true">' +
        staffInner() +
        '<g class="staff-note-layer"></g>' +
      '</svg>';
    svg = element.querySelector('.pogo-staff');
    layer = element.querySelector('.staff-note-layer');
    laidH = VIEW_H;
    var panel = element.closest('.staff-panel') || element.parentElement;
    if (panel && panel.style) {
      panel.style.setProperty('--staff-aspect', VIEW_W.toFixed(1) + ' / ' + VIEW_H.toFixed(1));
    }
  }

  function relayout() {
    var w = element.clientWidth;
    if (w < 8) return;
    if (svg && Math.abs(w - laidW) < 1) return;
    paintFrame();
    if (lastIds.length) renderNotes(lastIds, lastState);
    if (helpId) renderHelp();
  }

  relayout();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(relayout);
  }
  if (typeof ResizeObserver === 'function') {
    var resizeObs = new ResizeObserver(function () {
      relayout();
    });
    resizeObs.observe(element);
  } else {
    window.addEventListener('resize', relayout);
  }

  function noteMarkup(noteId, cx, index, duration, showLetter) {
    var note = getNote(noteId);
    if (!note) return '';
    var top = STAFF_TOP;
    if (grand) top = note.clef === 'bass' ? GRAND_BASS_TOP : STAFF_TOP;
    var y = noteY(note, top);
    var stemUp = y >= lineY(top, 2);
    var extra = '';
    // Middle C sits on a ledger line below the treble staff. Bass C3..B3 all fit
    // on the staff (B3 is the space just above it), so no ledger there.
    if (note.clef === 'treble' && note.letter === 'C') extra += ledger(0, 0);
    return noteSvg(cx, y, stemUp, index, extra, duration || 'quarter', showLetter === false ? '' : note.letter, noteId);
  }

  // Help (Star Catcher): faint ghost notes on the OTHER kind of position from
  // noteId (only lines, with middle C's ledger line on a treble staff, if it
  // sits in a space; only spaces if it's on a line),
  // on every staff shown (both, on a grand staff). Each ghost note sits just
  // left of its letter, in a column down the right edge. Shows the neighbours,
  // not the answer.
  var helpId = null;
  var HELP_ALWAYS_SPACES = true;
  var STAFF_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  // Position p: 0 = bottom line, odd = a space. Bottom line is E (treble) / G (bass).
  function bottomLetterOf(clef) {
    return clef === 'bass' ? 4 : 2;
  }
  function helpMarkup(noteId) {
    var note = getNote(noteId);
    if (!note) return '';
    var noteTop = grand && note.clef === 'bass' ? GRAND_BASS_TOP : STAFF_TOP;
    var p = Math.round((lineY(noteTop, 4) - noteY(note, noteTop)) / (LINE_GAP / 2));
    // Trying out: always the spaces. Set HELP_ALWAYS_SPACES to false to go back
    // to the other kind from the note (spaces for a line note, lines for a space note).
    var wantSpaces = HELP_ALWAYS_SPACES || p % 2 === 0;
    var staffs = grand
      ? [{ clef: 'treble', top: STAFF_TOP }, { clef: 'bass', top: GRAND_BASS_TOP }]
      : [{ clef: mode === 'bass' ? 'bass' : 'treble', top: STAFF_TOP }];
    // Right to left: the number (counted from the bottom, as in the lessons'
    // line and space guides), the letter, then the ghost note.
    var numberX = STAFF_RIGHT - LINE_GAP * 0.6;
    var lettersX = numberX - LINE_GAP * 1.3;
    var ghostX = lettersX - LINE_GAP * 1.45;
    var html = '<g class="staff-help">';
    staffs.forEach(function (staff) {
      var bottomY = lineY(staff.top, 4);
      // Lines on the treble staff include middle C, on its ledger line below.
      var from = !wantSpaces && staff.clef === 'treble' ? -2 : -1;
      for (var q = from; q <= 9; q += 1) {
        if ((Math.abs(q) % 2 === 1) !== wantSpaces) continue;
        var y = bottomY - q * (LINE_GAP / 2);
        var letter = STAFF_LETTERS[(bottomLetterOf(staff.clef) + q + 70) % 7];
        if (q < 0 && !wantSpaces) {
          html += '<line class="staff-help-ledger" x1="' + (ghostX - LINE_GAP * 0.95).toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + (ghostX + LINE_GAP * 0.95).toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke-width="' + LINE_STROKE.toFixed(2) + '" />';
        }
        html += '<ellipse class="staff-help-note" cx="' + ghostX.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="' + (LINE_GAP * 0.62).toFixed(1) + '" ry="' + (LINE_GAP * 0.44).toFixed(1) + '" transform="rotate(-20 ' + ghostX.toFixed(1) + ' ' + y.toFixed(1) + ')" />';
        html += '<circle class="staff-help-letter-bg" cx="' + lettersX.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (LINE_GAP * 0.5).toFixed(1) + '" />';
        html += '<text class="staff-help-letter" x="' + lettersX.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (LINE_GAP * 0.72).toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + letter + '</text>';
        // Spaces 1-6 from the one below the staff; lines 1-5 from the bottom
        // line (middle C's ledger line has no number).
        var number = wantSpaces ? (q + 3) / 2 : q / 2 + 1;
        if (number >= 1) {
          html += '<text class="staff-help-number" x="' + numberX.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (LINE_GAP * 0.66).toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + number + '</text>';
        }
      }
    });
    return html + '</g>';
  }
  function renderHelp() {
    if (!svg) return;
    var old = svg.querySelector('.staff-help');
    if (old) old.remove();
    if (helpId && layer) layer.insertAdjacentHTML('beforebegin', helpMarkup(helpId));
  }

  function noteAt(index) {
    if (!layer) return null;
    return layer.querySelector('.staff-note[data-index="' + index + '"]') || layer.querySelectorAll('.staff-note')[index] || null;
  }

  function renderNotes(noteIds, state) {
    if (!layer) return;
    var ids = noteIds || [];
    var xs = noteXs(ids.length);
    var durations = (state && state.durations) || [];
    var fallback = (state && state.duration) || 'quarter';
    var html = '';
    for (var i = 0; i < ids.length; i += 1) {
      html += noteMarkup(ids[i], xs[i], i, durations[i] || fallback, showLetterAt(state, i));
    }
    layer.innerHTML = html;
    layer.classList.toggle('has-many', ids.length > 1);
    if (svg) svg.classList.toggle('has-c-trio', lineGuide === 'c' && ids.length === 3);
    var current = state && typeof state.current === 'number' ? state.current : 0;
    var doneCount = state && typeof state.doneCount === 'number' ? state.doneCount : 0;
    layer.querySelectorAll('.staff-note').forEach(function (el, index) {
      el.classList.toggle('is-done', index < doneCount);
      el.classList.toggle('is-current', index === current && index >= doneCount);
    });
  }

  function showNotes(noteIds, state) {
    lastIds = noteIds || [];
    lastState = state || null;
    renderNotes(lastIds, lastState);
  }

  function show(noteId) {
    if (!noteId) {
      lastIds = [];
      lastState = null;
      if (!layer) return;
      layer.innerHTML = '';
      layer.classList.remove('has-many');
      return;
    }
    showNotes([noteId]);
  }

  function setCurrent(index) {
    if (!layer) return;
    layer.querySelectorAll('.staff-note').forEach(function (el, i) {
      var done = el.classList.contains('is-done');
      el.classList.toggle('is-current', i === index && !done);
    });
  }

  function markDone(index) {
    var el = noteAt(index);
    if (!el) return;
    el.classList.add('is-done');
    el.classList.remove('is-current');
  }

  function replayClass(node, className) {
    if (!node) return;
    node.classList.remove(className);
    void node.getBoundingClientRect();
    node.classList.add(className);
  }

  function flashCorrect(index) {
    if (!layer) return;
    var el = typeof index === 'number' ? noteAt(index) : layer.querySelector('.staff-note.is-current') || layer.querySelector('.staff-note');
    replayClass(el, 'is-correct');
  }

  function flashHear() {
    if (!layer) return;
    var el = layer.querySelector('.staff-note.is-current') || layer.querySelector('.staff-note');
    replayClass(el, 'is-hearing');
  }

  function clear() {
    lastIds = [];
    lastState = null;
    if (!layer) return;
    layer.innerHTML = '';
    layer.classList.remove('has-many');
  }

  return {
    show: show,
    showNotes: showNotes,
    setCurrent: setCurrent,
    markDone: markDone,
    flashCorrect: flashCorrect,
    flashHear: flashHear,
    clear: clear,
    showHelp: function (noteId) { helpId = noteId || null; renderHelp(); },
    hideHelp: function () { helpId = null; renderHelp(); }
  };
}
