import { play, unlock } from './audio.js?v=10';
import { emit } from './input.js?v=8';
import { getNote, noteId } from './notes.js';
import { HAND, HAND_FILL_OPACITY, HAND_LETTERS, fingerSrcForLetter, fingerLayersForLetter, fingerClipForLetter, layoutHand } from './piano-hand.js?v=18';

var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
var BLACK_LEFT = ['14.28%', '28.57%', '57.14%', '71.43%', '85.71%'];

function keyboardHtml(clef) {
  var whites = LETTERS.map(function (letter) {
    var id = noteId(clef, letter);
    return '<button type="button" class="piano-key" data-note="' + id + '" aria-label="' + letter + '">' + letter + '</button>';
  }).join('');
  var blacks = BLACK_LEFT.map(function (left) {
    return '<button type="button" class="piano-black" style="left:' + left + '" tabindex="-1" aria-hidden="true"></button>';
  }).join('');
  return '<div class="piano-board" data-clef="' + clef + '">' + whites + blacks + '</div>';
}

function bindKeys(root) {
  root.querySelectorAll('.piano-key').forEach(function (key) {
    key.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      unlock();
      var id = key.getAttribute('data-note');
      key.classList.add('is-down');
      play(id);
      emit(id, 'piano');
    });
    key.addEventListener('pointerup', function () { key.classList.remove('is-down'); });
    key.addEventListener('pointerleave', function () { key.classList.remove('is-down'); });
    key.addEventListener('pointercancel', function () { key.classList.remove('is-down'); });
  });
  root.querySelectorAll('.piano-black').forEach(function (key) {
    key.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      event.stopPropagation();
    });
  });
}

function handLayer(className) {
  var el = document.createElement('img');
  el.className = className;
  el.alt = '';
  el.setAttribute('aria-hidden', 'true');
  el.draggable = false;
  return el;
}

function setSrc(el, src) {
  if (src && el.getAttribute('src') !== src) el.src = src;
}

function matchBox(el, img) {
  el.style.left = img.style.left;
  el.style.top = img.style.top;
  el.style.width = img.style.width;
  el.style.height = img.style.height;
}

// Layers, bottom to top:
//   fill group  hand fill + moving finger fill, both solid, made see-through
//               together so their overlap never shows darker or as a seam
//   img         hand outline (or the plain filled hand for other letters)
//   frame       moving finger outline, clipped at the finger's base line
function mountHand(host) {
  host.classList.add('has-hand');

  var fillGroup = document.createElement('div');
  fillGroup.className = 'piano-hand-fill';
  fillGroup.style.opacity = String(HAND_FILL_OPACITY);
  fillGroup.hidden = true;
  var handFill = handLayer('piano-hand-fill-layer');
  var fingerFill = handLayer('piano-hand-fill-layer piano-hand-finger');
  fillGroup.appendChild(handFill);
  fillGroup.appendChild(fingerFill);
  host.appendChild(fillGroup);

  var img = handLayer('piano-hand');
  img.src = fingerSrcForLetter('C');
  img.hidden = true;
  host.appendChild(img);

  var fingerFrame = document.createElement('div');
  fingerFrame.className = 'piano-hand-finger-frame';
  fingerFrame.hidden = true;
  var finger = handLayer('piano-hand-finger');
  fingerFrame.appendChild(finger);
  host.appendChild(fingerFrame);

  function syncFinger() {
    var layers = fingerLayersForLetter(currentLetter);
    var off = img.hidden || !layers;
    fillGroup.hidden = off;
    fingerFrame.hidden = off;
    if (layers) {
      setSrc(handFill, layers.fill);
      setSrc(fingerFill, layers.fingerFill);
      setSrc(finger, layers.finger);
    }
    fingerFrame.style.clipPath = fingerClipForLetter(currentLetter);
    matchBox(fillGroup, img);
    matchBox(fingerFrame, img);
  }

  var currentLetter = 'C';

  function place() {
    if (img.hidden) return;
    var hostRect = host.getBoundingClientRect();
    var board = host.querySelector('.piano-board');
    if (!board || hostRect.width === 0) return;
    var keys = [];
    var i;
    for (i = 0; i < HAND_LETTERS.length; i += 1) {
      var el = host.querySelector('.piano-key[aria-label="' + HAND_LETTERS[i] + '"]');
      if (!el) return;
      var r = el.getBoundingClientRect();
      keys.push({
        x: r.left + r.width / 2 - hostRect.left,
        y: r.top + r.height * 0.55 - hostRect.top
      });
    }
    var box = layoutHand(HAND, keys);
    img.style.left = box.left + 'px';
    img.style.top = box.top + 'px';
    img.style.width = box.width + 'px';
    img.style.height = box.height + 'px';
    syncFinger();
    var boardRect = board.getBoundingClientRect();
    var visibleBottom = box.top + box.height;
    var below = visibleBottom - (boardRect.bottom - hostRect.top);
    host.style.paddingBottom = Math.max(0, below) + 'px';
  }

  function setHandFinger(letter) {
    currentLetter = letter;
    var next = fingerSrcForLetter(letter);
    if (img.getAttribute('src') !== next) img.src = next;
    syncFinger();
  }

  function setHandVisible(on) {
    img.hidden = !on;
    host.classList.toggle('has-hand', !!on);
    syncFinger();
    if (!on) {
      host.style.paddingBottom = '';
      return;
    }
    place();
  }

  if (typeof ResizeObserver === 'function') {
    var observer = new ResizeObserver(place);
    observer.observe(host);
    var board = host.querySelector('.piano-board');
    if (board) observer.observe(board);
  } else {
    window.addEventListener('resize', place);
  }
  img.addEventListener('load', place);

  return { setHandVisible: setHandVisible, setHandFinger: setHandFinger };
}

export function mountPiano(element, options) {
  if (!element) {
    return {
      setHint: function () {},
      flashWrong: function () {},
      pulseHint: function () {},
      setKeyLetters: function () {},
      setHandVisible: function () {},
      setHandFinger: function () {}
    };
  }
  var range = (options && options.range) || 'treble';
  if (range === 'grand') range = 'both';

  if (range === 'both') {
    element.innerHTML =
      '<div class="pogo-piano is-both">' +
        keyboardHtml('bass') +
        keyboardHtml('treble') +
      '</div>';
  } else {
    element.innerHTML = '<div class="pogo-piano">' + keyboardHtml(range) + '</div>';
  }

  bindKeys(element);
  var handApi = options && options.enableHand
    ? mountHand(element)
    : { setHandVisible: function () {}, setHandFinger: function () {} };

  function setHint(noteIdValue) {
    element.querySelectorAll('.piano-key').forEach(function (key) {
      key.classList.toggle('is-hint', key.getAttribute('data-note') === noteIdValue);
    });
    if (noteIdValue) {
      var note = getNote(noteIdValue);
      if (note && note.letter) handApi.setHandFinger(note.letter);
    }
  }

  function flashWrong(noteIdValue) {
    var key = element.querySelector('.piano-key[data-note="' + noteIdValue + '"]');
    if (!key) return;
    key.classList.remove('is-wrong');
    void key.offsetWidth;
    key.classList.add('is-wrong');
    window.setTimeout(function () { key.classList.remove('is-wrong'); }, 320);
  }

  function pulseHint() {
    var key = element.querySelector('.piano-key.is-hint');
    if (!key) return;
    key.classList.remove('is-hearing');
    void key.offsetWidth;
    key.classList.add('is-hearing');
  }

  function setKeyLetters(on) {
    element.querySelectorAll('.piano-key').forEach(function (key) {
      var letter = key.getAttribute('aria-label') || '';
      key.textContent = on === false ? '' : letter;
      key.classList.toggle('is-blank', on === false);
    });
  }

  return {
    setHint: setHint,
    flashWrong: flashWrong,
    pulseHint: pulseHint,
    setKeyLetters: setKeyLetters,
    setHandVisible: handApi.setHandVisible,
    setHandFinger: handApi.setHandFinger
  };
}
