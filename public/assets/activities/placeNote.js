import { noteSequence } from './playNote.js?v=18';
import { play } from '../audio.js?v=10';

var DEFAULT_LADDER = ['treble_c', 'treble_e', 'treble_g'];

export function startPlaceNote(options) {
  var ids = noteSequence(options);
  var repeats = ids.length;
  var staff = options.staff;
  var piano = options.piano;
  var ladder = (options.ladder && options.ladder.length) ? options.ladder.slice() : DEFAULT_LADDER;
  var startId = options.startNote || ladder[0];
  var duration = options.duration || 'quarter';
  var showLetters = options.showLetters === true;
  var showKeyLetters = options.showKeyLetters !== false;
  var hintKey = options.hintKey === true;
  var nudge = options.nudge || {};
  var onProgress = options.onProgress || function () {};
  var onComplete = options.onComplete || function () {};
  var onMiss = options.onMiss || function () {};
  var onPrompt = options.onPrompt || function () {};

  var count = 0;
  var misses = 0;
  var currentMisses = 0;
  var locked = false;
  var placedId = startId;
  var completeTimer = 0;

  function currentTarget() {
    if (!ids.length) return null;
    return ids[Math.min(count, ids.length - 1)];
  }

  function ladderIndex(id) {
    var i = ladder.indexOf(id);
    return i < 0 ? 0 : i;
  }

  function paintNote(id, state) {
    staff.showNotes([id], {
      current: -1,
      doneCount: 0,
      duration: duration,
      showLetters: showLetters
    });
    var el = document.querySelector('.staff-note');
    if (el && state) el.classList.add(state);
  }

  function hintTarget() {
    if (!piano || !piano.setHint) return;
    if (!hintKey || locked || count >= ids.length) {
      piano.setHint(null);
      return;
    }
    piano.setHint(ids[count]);
  }

  function syncButtons() {
    if (nudge.up) nudge.up.disabled = locked || ladder.length < 2;
    if (nudge.down) nudge.down.disabled = locked || ladder.length < 2;
    if (nudge.check) nudge.check.disabled = locked;
  }

  function showRound() {
    placedId = startId;
    if (piano && piano.setKeyLetters) piano.setKeyLetters(showKeyLetters);
    paintNote(placedId);
    hintTarget();
    syncButtons();
    onPrompt(currentTarget(), count, repeats);
    onProgress(count, repeats);
  }

  function move(delta) {
    if (locked || ladder.length < 1) return;
    var len = ladder.length;
    var next = (ladderIndex(placedId) + delta) % len;
    if (next < 0) next += len;
    placedId = ladder[next];
    paintNote(placedId, 'is-nudge');
    play(placedId);
    syncButtons();
  }

  function submit() {
    if (locked) return;
    var target = currentTarget();
    if (placedId === target) {
      paintNote(placedId, 'is-correct');
      if (staff.flashCorrect) staff.flashCorrect(0);
      play(placedId);
      var result = currentMisses > 0 ? 'yellow' : 'green';
      currentMisses = 0;
      count += 1;
      onProgress(count, repeats, result);
      if (count >= repeats) {
        locked = true;
        hintTarget();
        syncButtons();
        completeTimer = window.setTimeout(onComplete, 700);
      } else {
        window.setTimeout(showRound, 520);
      }
    } else {
      misses += 1;
      currentMisses += 1;
      paintNote(placedId, 'is-wrong');
      if (piano && piano.flashWrong) piano.flashWrong(placedId);
      onMiss(misses);
    }
  }

  function onKey(event) {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  }

  if (nudge.root) {
    nudge.root.hidden = false;
    nudge.root.removeAttribute('aria-hidden');
  }
  if (nudge.up) nudge.up.addEventListener('click', function () { move(1); });
  if (nudge.down) nudge.down.addEventListener('click', function () { move(-1); });
  if (nudge.check) nudge.check.addEventListener('click', submit);
  window.addEventListener('keydown', onKey);

  showRound();

  return {
    reset: function () {
      count = 0;
      misses = 0;
      currentMisses = 0;
      locked = false;
      if (completeTimer) {
        window.clearTimeout(completeTimer);
        completeTimer = 0;
      }
      showRound();
    },
    misses: function () { return misses; },
    currentNote: currentTarget,
    stop: function () {
      if (completeTimer) {
        window.clearTimeout(completeTimer);
        completeTimer = 0;
      }
      window.removeEventListener('keydown', onKey);
      if (nudge.root) {
        nudge.root.hidden = true;
        nudge.root.setAttribute('aria-hidden', 'true');
      }
    }
  };
}
