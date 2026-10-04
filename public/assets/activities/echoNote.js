import { onNote } from '../input.js?v=8';
import { play, unlock } from '../audio.js?v=10';

var PROMPT_GAP_MS = 700;
var NEXT_ROUND_MS = 700;

function allSame(ids) {
  if (!ids.length) return true;
  var first = ids[0];
  var i;
  for (i = 1; i < ids.length; i += 1) {
    if (ids[i] !== first) return false;
  }
  return true;
}

function samePhrase(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  var i;
  for (i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function pick(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

function randomPhrase(pool, length) {
  var phrase;
  var attempt;
  for (attempt = 0; attempt < 40; attempt += 1) {
    phrase = [];
    var i;
    for (i = 0; i < length; i += 1) phrase.push(pick(pool));
    if (pool.length < 2 || !allSame(phrase)) return phrase;
  }
  phrase = pool.slice(0, length);
  while (phrase.length < length) phrase.push(pool[0]);
  return phrase;
}

function coversPool(phrases, pool) {
  var used = {};
  phrases.forEach(function (phrase) {
    phrase.forEach(function (id) { used[id] = true; });
  });
  var i;
  for (i = 0; i < pool.length; i += 1) {
    if (!used[pool[i]]) return false;
  }
  return true;
}

export function echoPhrases(options) {
  var pool = (options && options.pool && options.pool.length)
    ? options.pool.slice()
    : ['treble_c', 'treble_e'];
  var rounds = (options && options.repeats) || 3;
  var length = (options && options.phraseLength) || 3;
  var phrases = [];
  var attempt;
  for (attempt = 0; attempt < 80; attempt += 1) {
    phrases = [];
    var i;
    for (i = 0; i < rounds; i += 1) {
      var next = randomPhrase(pool, length);
      var guard = 0;
      while (i > 0 && samePhrase(next, phrases[i - 1]) && guard < 20) {
        next = randomPhrase(pool, length);
        guard += 1;
      }
      phrases.push(next);
    }
    if (coversPool(phrases, pool)) return phrases;
  }
  return phrases;
}

export function startEchoNote(options) {
  var pool = options.pool || ['treble_c', 'treble_e'];
  var rounds = options.repeats || 3;
  var length = options.phraseLength || 3;
  var phrases = echoPhrases({
    pool: pool,
    repeats: rounds,
    phraseLength: length
  });
  var staff = options.staff;
  var piano = options.piano;
  var showLetters = options.showLetters === true;
  var showKeyLetters = options.showKeyLetters !== false;
  var duration = options.duration || 'quarter';
  var onProgress = options.onProgress || function () {};
  var onComplete = options.onComplete || function () {};
  var onMiss = options.onMiss || function () {};

  var round = 0;
  var slot = 0;
  var prompting = false;
  var locked = false;
  var misses = 0;
  var currentMisses = 0;
  var promptTimers = [];
  var roundTimer = 0;

  function currentPhrase() {
    return phrases[Math.min(round, phrases.length - 1)] || [];
  }

  function currentTarget() {
    var phrase = currentPhrase();
    if (!phrase.length) return null;
    return phrase[Math.min(slot, phrase.length - 1)];
  }

  function clearPromptTimers() {
    promptTimers.forEach(function (id) { window.clearTimeout(id); });
    promptTimers = [];
    if (roundTimer) {
      window.clearTimeout(roundTimer);
      roundTimer = 0;
    }
  }

  function paint(doneCount, current) {
    var phrase = currentPhrase();
    staff.showNotes(phrase, {
      current: current,
      doneCount: doneCount,
      duration: duration,
      showLetters: showLetters
    });
    if (piano && piano.setKeyLetters) piano.setKeyLetters(showKeyLetters);
    if (piano && piano.setHint) piano.setHint(null);
  }

  function playPrompt() {
    if (locked) return;
    clearPromptTimers();
    prompting = true;
    slot = 0;
    currentMisses = 0;
    var phrase = currentPhrase();
    paint(0, 0);
    unlock();

    phrase.forEach(function (noteId, index) {
      var timer = window.setTimeout(function () {
        if (locked) return;
        if (staff.setCurrent) staff.setCurrent(index);
        if (staff.flashHear) staff.flashHear();
        play(noteId);
        if (piano && piano.setHint) piano.setHint(noteId);
        if (piano && piano.pulseHint) piano.pulseHint();
        if (index === phrase.length - 1) {
          var endTimer = window.setTimeout(function () {
            prompting = false;
            slot = 0;
            if (piano && piano.setHint) piano.setHint(null);
            paint(0, 0);
          }, 320);
          promptTimers.push(endTimer);
        }
      }, index * PROMPT_GAP_MS);
      promptTimers.push(timer);
    });
  }

  function finishRound() {
    var result = currentMisses > 0 ? 'yellow' : 'green';
    currentMisses = 0;
    round += 1;
    onProgress(round, rounds, result);
    if (round >= rounds) {
      locked = true;
      prompting = false;
      if (piano && piano.setHint) piano.setHint(null);
      roundTimer = window.setTimeout(onComplete, NEXT_ROUND_MS);
      return;
    }
    slot = 0;
    roundTimer = window.setTimeout(playPrompt, NEXT_ROUND_MS);
  }

  var off = onNote(function (noteId) {
    if (locked || prompting) return;
    var phrase = currentPhrase();
    if (!phrase.length) return;
    if (noteId === phrase[slot]) {
      if (staff.flashCorrect) staff.flashCorrect(slot);
      if (staff.markDone) staff.markDone(slot);
      slot += 1;
      if (slot >= phrase.length) {
        finishRound();
      } else if (staff.setCurrent) {
        staff.setCurrent(slot);
      }
    } else {
      misses += 1;
      currentMisses += 1;
      if (piano && piano.flashWrong) piano.flashWrong(noteId);
      onMiss(misses);
    }
  });

  if (piano && piano.setKeyLetters) piano.setKeyLetters(showKeyLetters);
  onProgress(0, rounds);
  playPrompt();

  return {
    reset: function () {
      clearPromptTimers();
      round = 0;
      slot = 0;
      prompting = false;
      locked = false;
      misses = 0;
      currentMisses = 0;
      phrases = echoPhrases({
        pool: pool,
        repeats: rounds,
        phraseLength: length
      });
      onProgress(0, rounds);
      playPrompt();
    },
    misses: function () { return misses; },
    currentNote: currentTarget,
    replayPrompt: playPrompt,
    stop: function () {
      locked = true;
      prompting = false;
      clearPromptTimers();
      off();
    }
  };
}
