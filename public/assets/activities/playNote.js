import { onNote } from '../input.js?v=8';

function shuffle(list) {
  var items = list.slice();
  var i;
  for (i = items.length - 1; i > 0; i -= 1) {
    var j = Math.floor(Math.random() * (i + 1));
    var swap = items[i];
    items[i] = items[j];
    items[j] = swap;
  }
  return items;
}

function hasEvery(ids, pool) {
  var i;
  for (i = 0; i < pool.length; i += 1) {
    if (ids.indexOf(pool[i]) === -1) return false;
  }
  return true;
}

function randomFromPool(pool, length) {
  var ids = [];
  var i;
  for (i = 0; i < length; i += 1) {
    ids.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  if (length >= pool.length && !hasEvery(ids, pool)) {
    var missing = pool.filter(function (id) { return ids.indexOf(id) === -1; });
    var slots = shuffle(ids.map(function (_, index) { return index; }));
    missing.forEach(function (id, index) {
      ids[slots[index]] = id;
    });
  }
  return ids;
}

export function noteSequence(options) {
  if (options && options.random && options.pool && options.pool.length) {
    var count = options.repeats || options.visible || options.pool.length;
    return randomFromPool(options.pool, count);
  }
  if (options && options.notes && options.notes.length) {
    return options.notes.slice();
  }
  var note = options && options.note;
  var n = (options && (options.visible || options.repeats)) || 1;
  var ids = [];
  var i;
  for (i = 0; i < n; i += 1) ids.push(note);
  return ids;
}

export function startPlayNote(options) {
  var ids = noteSequence(options);
  var repeats = ids.length;
  var staff = options.staff;
  var piano = options.piano;
  var hintKey = options.hintKey !== false;
  var showLetters = options.showLetters !== false;
  var showKeyLetters = options.showKeyLetters !== false;
  var duration = options.duration || 'quarter';
  var durations = options.durations;
  var onProgress = options.onProgress || function () {};
  var onComplete = options.onComplete || function () {};
  var onMiss = options.onMiss || function () {};

  var count = 0;
  var misses = 0;
  var currentMisses = 0;
  var locked = false;
  var completeTimer = 0;
  var nudgeTimer = 0;
  var NUDGE_DELAY_MS = 4000;

  function currentTarget() {
    if (!ids.length) return null;
    return ids[Math.min(count, ids.length - 1)];
  }

  function stopNudge() {
    if (nudgeTimer) {
      window.clearTimeout(nudgeTimer);
      nudgeTimer = 0;
    }
  }

  function scheduleNudge() {
    stopNudge();
    if (!hintKey || locked) return;
    nudgeTimer = window.setTimeout(function () {
      if (piano.pulseHint) piano.pulseHint();
      scheduleNudge();
    }, NUDGE_DELAY_MS);
  }

  function hintForCount() {
    if (!hintKey || locked || count >= ids.length) {
      piano.setHint(null);
      stopNudge();
      return;
    }
    piano.setHint(ids[count]);
    scheduleNudge();
  }

  function showTarget() {
    staff.showNotes(ids, {
      current: count,
      doneCount: count,
      duration: duration,
      durations: durations,
      showLetters: showLetters,
      hideLettersFrom: options.hideLettersFrom
    });
    if (piano.setKeyLetters) piano.setKeyLetters(showKeyLetters);
    hintForCount();
  }

  function reset() {
    count = 0;
    misses = 0;
    currentMisses = 0;
    locked = false;
    if (completeTimer) {
      window.clearTimeout(completeTimer);
      completeTimer = 0;
    }
    showTarget();
    onProgress(0, repeats);
  }

  showTarget();
  onProgress(0, repeats);

  var off = onNote(function (noteId) {
    if (locked) return;
    if (noteId === ids[count]) {
      staff.flashCorrect(count);
      staff.markDone(count);
      var result = currentMisses > 0 ? 'yellow' : 'green';
      currentMisses = 0;
      count += 1;
      onProgress(count, repeats, result);
      if (count >= repeats) {
        locked = true;
        hintForCount();
        completeTimer = window.setTimeout(onComplete, 700);
      } else {
        hintForCount();
        if (staff.setCurrent) staff.setCurrent(count);
      }
    } else {
      misses += 1;
      currentMisses += 1;
      piano.flashWrong(noteId);
      onMiss(misses);
    }
  });

  return {
    reset: reset,
    misses: function () { return misses; },
    currentNote: currentTarget,
    stop: function () {
      if (completeTimer) {
        window.clearTimeout(completeTimer);
        completeTimer = 0;
      }
      stopNudge();
      off();
    }
  };
}
