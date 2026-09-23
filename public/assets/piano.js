import { play, unlock } from './audio.js';
import { emit } from './input.js';
import { getNote, noteId } from './notes.js';
import { HAND, HAND_LETTERS, fingerSrcForLetter, layoutHand } from './piano-hand.js?v=11';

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

function mountHand(host) {
  host.classList.add('has-hand');
  var img = document.createElement('img');
  img.className = 'piano-hand';
  img.src = fingerSrcForLetter('C');
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.draggable = false;
  img.hidden = true;
  host.appendChild(img);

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
    var boardRect = board.getBoundingClientRect();
    var visibleBottom = box.top + box.height;
    var below = visibleBottom - (boardRect.bottom - hostRect.top);
    host.style.paddingBottom = Math.max(0, below) + 'px';
  }

  function setHandFinger(letter) {
    var next = fingerSrcForLetter(letter);
    if (img.getAttribute('src') === next) return;
    img.src = next;
  }

  function setHandVisible(on) {
    img.hidden = !on;
    host.classList.toggle('has-hand', !!on);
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
