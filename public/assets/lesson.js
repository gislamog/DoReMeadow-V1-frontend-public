import { getLesson, LEARN_PATH, lessonSteps, nextPath } from './curriculum.js?v=21';
import { mountStaff } from './staff.js?v=26';
import { mountPiano } from './piano.js?v=23';
import { startPlayNote } from './activities/playNote.js?v=11';
import { startPlaceNote } from './activities/placeNote.js?v=4';
import { startEchoNote } from './activities/echoNote.js?v=2';
import { play, unlock } from './audio.js';
import { getNote } from './notes.js';
import { STAR_COUNT, STAR_EMPTY, STAR_FULL, isUngraded, lessonStars } from './stars.js';
import { markLessonComplete, hasSeenIntro, markIntroSeen } from './progress.js';
import { isCompleteContinueClick, isCompleteContinueKey } from './complete-continue.js?v=2';

var live = null;

function lessonIdFromPath() {
  var params = new URLSearchParams(window.location.search);
  var fromQuery = params.get('lesson') || params.get('id');
  if (fromQuery) return fromQuery;

  var path = window.location.pathname.replace(/\/+$/, '');
  var parts = path.split('/').filter(Boolean);
  var learnIdx = parts.lastIndexOf('learn');
  if (learnIdx >= 0 && parts[learnIdx + 1]) {
    var afterLearn = parts[learnIdx + 1];
    if (afterLearn && afterLearn !== 'lesson' && afterLearn.indexOf('.html') === -1) {
      return decodeURIComponent(afterLearn);
    }
  }

  var last = parts[parts.length - 1] || '';
  try { last = decodeURIComponent(last); } catch (err) {}
  if (!last || last === 'learn' || last === 'lesson' || last === 'lesson.html' || last === 'piano-pogo') {
    return null;
  }
  return last;
}

function fillText(selector, text) {
  var el = document.querySelector(selector);
  if (el) el.textContent = text;
}

function fillAttr(selector, name, value) {
  var el = document.querySelector(selector);
  if (el) el.setAttribute(name, value);
}

function goTo(url) {
  if (typeof window.pogoNavigate === 'function') {
    window.pogoNavigate(url);
    return;
  }
  window.location.replace(url);
}

function staffClef(mode) {
  if (mode === 'both') return 'grand';
  return mode || 'treble';
}

function stepNoteCount(step) {
  if (step && step.notes && step.notes.length) return step.notes.length;
  return (step && (step.visible || step.repeats)) || 1;
}

function isMeetLesson(lesson) {
  return !!(lesson && lesson.id && lesson.id.indexOf('meet-') === 0);
}

function uniqueNoteIds(step) {
  var source = (step.pool && step.pool.length)
    ? step.pool
    : (step.notes && step.notes.length)
      ? step.notes
      : (step.note ? [step.note] : []);
  var out = [];
  source.forEach(function (id) {
    if (id && out.indexOf(id) === -1) out.push(id);
  });
  return out;
}

function fillLessonNav(title) {
  var nav = document.querySelector('#nav-mount .main-nav');
  if (!nav) return;
  nav.classList.add('is-lesson');
  nav.setAttribute('aria-label', 'Lesson progress');
  nav.innerHTML =
    '<h1 class="lesson-hud-title" data-hud-title></h1>' +
    '<ol class="lesson-steps" data-progress-steps></ol>';
  fillText('[data-hud-title]', title);
}

export function teardown() {
  if (!live) return;
  if (live.abort) live.abort.abort();
  if (live.activity && live.activity.stop) live.activity.stop();
  live = null;
}

export function boot() {
  teardown();
  var id = lessonIdFromPath();
  var lesson = getLesson(id);
  if (!lesson) {
    goTo(LEARN_PATH);
    return;
  }
  if (!document.querySelector('[data-play-card]')) return;

  fillLessonNav(lesson.title);

  var steps = lessonSteps(lesson);
  var stepIndex = 0;
  var notesDone = 0;
  var noteResults = [];
  var gradeTries = !isUngraded(lesson);
  var activity = null;
  var leaving = false;
  var completeReady = false;
  var abort = new AbortController();
  var totalNotes = steps.reduce(function (sum, step) {
    return sum + stepNoteCount(step);
  }, 0);

  document.title = lesson.title + ' - Piano Pogo';
  fillText('[data-hud-title]', lesson.title);
  fillText('[data-complete-kicker]', 'Lesson ' + lesson.sectionIndex + ' of ' + lesson.sectionTotal + ' complete');
  fillText('[data-complete-message]', lesson.completeMessage);
  fillText('[data-coins]', '+' + lesson.coins + ' coins');

  var letter = lesson.letter || 'C';
  function setHear(noteIdValue) {
    if (activity && activity.replayPrompt) {
      fillText('[data-hear-label]', 'Hear');
      fillText('[data-hear-hint]', 'Tap to hear the tune again!');
      return;
    }
    var note = getNote(noteIdValue);
    var hearLetter = (note && note.letter) || letter;
    fillText('[data-hear-label]', 'Hear ' + hearLetter);
    fillText('[data-hear-hint]', 'Tap to listen to the note ' + hearLetter + '!');
  }
  setHear(letter);

  var starsEl = document.querySelector('[data-stars]');
  var playCard = document.querySelector('[data-play-card]');
  var completeCard = document.querySelector('[data-complete-card]');
  if (playCard) {
    playCard.hidden = false;
    playCard.removeAttribute('aria-hidden');
  }
  if (completeCard) {
    completeCard.hidden = true;
    completeCard.setAttribute('aria-hidden', 'true');
  }

  function renderStars(earned) {
    if (!starsEl) return;
    var html = '';
    for (var i = 0; i < STAR_COUNT; i += 1) {
      var full = i < earned;
      html += '<img class="complete-star" src="' + (full ? STAR_FULL : STAR_EMPTY) + '" alt="">';
    }
    starsEl.innerHTML = html;
    starsEl.setAttribute('aria-label', earned + ' of ' + STAR_COUNT + ' stars');
  }

  var stepsEl = document.querySelector('[data-progress-steps]');
  var cardTitleEl = document.querySelector('[data-card-title]');
  var helpEl = document.querySelector('[data-help]');

  function renderSteps(total) {
    if (!stepsEl) return;
    var html = '';
    for (var i = 1; i <= total; i += 1) {
      html += '<li class="lesson-step" data-step="' + i + '">' + i + '</li>';
    }
    stepsEl.innerHTML = html;
  }

  renderSteps(totalNotes);
  if (stepsEl) stepsEl.setAttribute('data-count', String(totalNotes));

  var staffHost = document.querySelector('[data-staff-host]');
  var pianoHost = document.querySelector('[data-piano-host]');
    playCard.classList.toggle('is-meet-c', lesson.id === 'meet-c');
    pianoHost.classList.toggle('is-meet-c', lesson.id === 'meet-c');
  var staff = mountStaff(staffHost, {
    clef: staffClef(lesson.staff)
  });
  var piano = mountPiano(pianoHost, {
    range: lesson.piano,
    enableHand: lesson.id === 'meet-c'
  });
  var nudgeRoot = document.querySelector('[data-staff-nudge]');
  var nudge = {
    root: nudgeRoot,
    up: document.querySelector('[data-nudge-up]'),
    down: document.querySelector('[data-nudge-down]'),
    check: document.querySelector('[data-nudge-check]')
  };

  function setProgress(done, total) {
    if (!stepsEl) return;
    var items = stepsEl.querySelectorAll('.lesson-step');
    items.forEach(function (el, index) {
      var n = index + 1;
      var result = noteResults[index];
      el.classList.toggle('is-current', done < total && done + 1 === n);
      el.classList.toggle('is-done', done >= n && result !== 'yellow');
      el.classList.toggle('is-retry', done >= n && result === 'yellow');
    });
  }

  function yellowCount() {
    return noteResults.filter(function (result) { return result === 'yellow'; }).length;
  }

  function currentNote() {
    if (activity && activity.currentNote) return activity.currentNote();
    var step = steps[stepIndex] || steps[0];
    if (step && step.notes && step.notes.length) return step.notes[0];
    if (step && step.pool && step.pool.length) return step.pool[0];
    return (step && step.note) || lesson.note;
  }

  function hearNote(event) {
    unlock();
    var btn = event && event.currentTarget;
    if (btn && btn.classList) {
      btn.classList.remove('is-playing');
      void btn.offsetWidth;
      btn.classList.add('is-playing');
    }
    var panel = document.querySelector('.staff-panel');
    if (panel) {
      panel.classList.remove('is-hearing');
      void panel.offsetWidth;
      panel.classList.add('is-hearing');
    }
    if (activity && activity.replayPrompt) {
      activity.replayPrompt();
      return;
    }
    play(currentNote());
    if (staff.flashHear) staff.flashHear();
    if (piano.pulseHint) piano.pulseHint();
  }

  document.querySelectorAll('[data-hear]').forEach(function (btn) {
    btn.addEventListener('click', hearNote, { signal: abort.signal });
  });

  function continueAfterComplete() {
    if (leaving) return;
    leaving = true;
    goTo(nextPath(lesson));
  }

  function replayLesson(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (leaving) return;
    boot();
  }

  var pointersDown = 0;

  function continueOpts() {
    return {
      panel: completeCard,
      replay: document.querySelector('[data-replay]'),
      ready: completeReady
    };
  }

  function armCompleteContinue() {
    completeReady = false;
    function arm() {
      completeReady = true;
    }
    if (pointersDown > 0) {
      window.addEventListener('pointerup', function () {
        window.setTimeout(arm, 0);
      }, { once: true, capture: true, signal: abort.signal });
      return;
    }
    window.setTimeout(arm, 0);
  }

  function bindCompleteContinue() {
    var replayBtn = document.querySelector('[data-replay]');

    document.addEventListener('pointerdown', function () {
      pointersDown += 1;
    }, { capture: true, signal: abort.signal });
    document.addEventListener('pointerup', function () {
      if (pointersDown > 0) pointersDown -= 1;
    }, { capture: true, signal: abort.signal });
    document.addEventListener('pointercancel', function () {
      if (pointersDown > 0) pointersDown -= 1;
    }, { capture: true, signal: abort.signal });

    document.addEventListener('click', function (event) {
      if (!completeCard || completeCard.hidden) return;
      if (!isCompleteContinueClick(event, continueOpts())) return;
      continueAfterComplete();
    }, { signal: abort.signal });

    window.addEventListener('keydown', function (event) {
      if (!completeCard || completeCard.hidden) return;
      if (!isCompleteContinueKey(event, continueOpts())) return;
      event.preventDefault();
      continueAfterComplete();
    }, { signal: abort.signal });

    if (replayBtn) {
      replayBtn.addEventListener('click', replayLesson, { signal: abort.signal });
    }
  }

  function showComplete() {
    markLessonComplete(lesson.id);
    renderStars(lessonStars(lesson, yellowCount(), totalNotes));
    playCard.hidden = true;
    playCard.setAttribute('aria-hidden', 'true');
    completeCard.hidden = false;
    completeCard.removeAttribute('aria-hidden');
    setProgress(totalNotes, totalNotes);
    armCompleteContinue();
    if (completeCard && typeof completeCard.focus === 'function') completeCard.focus();
  }

  function stopActivity() {
    if (activity && activity.stop) activity.stop();
    activity = null;
    if (live) live.activity = null;
  }

  function startStep(index) {
    stopActivity();
    stepIndex = index;
    var step = steps[stepIndex];
    if (!step) return;
    if (cardTitleEl) cardTitleEl.textContent = step.title;
    if (helpEl) helpEl.textContent = step.help || '';
    var shared = {
      note: step.note,
      notes: step.notes,
      repeats: step.repeats || 1,
      visible: step.visible || 1,
      hintKey: step.hintKey,
      showLetters: step.showLetters,
      showKeyLetters: step.showKeyLetters,
      hideLettersFrom: step.hideLettersFrom,
      pool: step.pool,
      random: step.random,
      ladder: step.ladder,
      startNote: step.startNote,
      duration: step.duration || 'quarter',
      durations: step.durations,
      phraseLength: step.phraseLength,
      staff: staff,
      piano: piano,
      onProgress: function (done, total, result) {
        if (done > 0) {
          var kind = result === 'yellow' || result === 'green' ? result : 'green';
          if (!gradeTries) kind = 'green';
          noteResults[notesDone + done - 1] = kind;
        }
        setProgress(notesDone + done, totalNotes);
        setHear(currentNote());
      },
      onMiss: function () {},
      onComplete: function () {
        notesDone += stepNoteCount(step);
        if (stepIndex + 1 < steps.length) startStep(stepIndex + 1);
        else showComplete();
      }
    };
    if (!isMeetLesson(lesson)) {
      var pool = uniqueNoteIds(step);
      if (pool.length > 1) {
        shared.random = true;
        shared.pool = pool;
      }
    }
    if (step.activity === 'echo') {
      activity = startEchoNote(shared);
    } else if (step.activity === 'place') {
      activity = startPlaceNote(Object.assign({}, shared, {
        nudge: nudge,
        onPrompt: function (noteId) {
          var note = getNote(noteId);
          var promptLetter = (note && note.letter) || lesson.letter;
          if (cardTitleEl) cardTitleEl.textContent = 'Place ' + promptLetter;
          if (helpEl) helpEl.textContent = 'Use the arrows to move the note to ' + promptLetter + ', then tap the check.';
          setHear(noteId);
        }
      }));
    } else {
      activity = startPlayNote(shared);
    }
    if (live) live.activity = activity;
    if (piano.setHandVisible) {
      piano.setHandVisible(lesson.id === 'meet-c' && step.id === 'find-c');
    }
    setHear(currentNote());
    setProgress(notesDone, totalNotes);
  }

  live = {
    abort: abort,
    activity: null
  };

  bindCompleteContinue();

  function runLessonSteps() {
    try {
      startStep(0);
    } catch (err) {
      console.error('Lesson failed to start', err);
    }
  }

  if (PLACE_INTRO_LESSONS.indexOf(lesson.id) !== -1) {
    var introSeen = PLACE_INTRO_LESSONS.some(hasSeenIntro);
    setupPlaceIntro(abort.signal, !introSeen);
    if (!introSeen) markIntroSeen(lesson.id);
  }
  runLessonSteps();
}

var PLACE_INTRO_LESSONS = ['place-c-e-g', 'place-c-d-e-f-g'];
var INTRO_NOTE_IDS ={ c: 'treble_c', e: 'treble_e', g: 'treble_g' };
var INTRO_SEQUENCE = ['c', 'e', 'g'];
var INTRO_STEP_MS = 1100;

function setupPlaceIntro(signal, openNow) {
  var modal = document.querySelector('[data-intro-modal]');
  var card = document.querySelector('[data-intro-card]');
  var staffHost = document.querySelector('[data-intro-staff-host]');
  var labelEl = document.querySelector('[data-intro-note-label]');
  var upEl = document.querySelector('[data-intro-up]');
  var downEl = document.querySelector('[data-intro-down]');
  var startBtn = document.querySelector('[data-intro-start]');
  var helpBtn = document.querySelector('[data-intro-help]');
  if (!modal || !card || !staffHost || !startBtn || !helpBtn) return;

  if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }

  var introStaff = mountStaff(staffHost, { clef: 'treble' });
  var timers = [];
  var loopToken = 0;

  function schedule(fn, delay) {
    var id = window.setTimeout(fn, delay);
    timers.push(id);
    return id;
  }

  function clearAllTimers() {
    timers.forEach(function (id) { window.clearTimeout(id); });
    timers = [];
  }

  function pulse(el) {
    if (!el) return;
    el.classList.remove('is-active');
    void el.offsetWidth;
    el.classList.add('is-active');
    schedule(function () { el.classList.remove('is-active'); }, 260);
  }

  function showNote(letter) {
    introStaff.showNotes([INTRO_NOTE_IDS[letter]], {
      current: -1,
      doneCount: 0,
      duration: 'quarter',
      showLetters: false
    });
    if (labelEl) labelEl.textContent = letter.toUpperCase();
  }

  function runStep(index, token) {
    if (token !== loopToken) return;
    if (index >= INTRO_SEQUENCE.length) {
      startBtn.disabled = false;
      schedule(function () { runLoop(token); }, 900);
      return;
    }
    var target = INTRO_SEQUENCE[index];
    var isUp = index > 0;
    pulse(isUp ? upEl : downEl);
    schedule(function () {
      if (token !== loopToken) return;
      showNote(target);
    }, 120);
    schedule(function () {
      runStep(index + 1, token);
    }, INTRO_STEP_MS);
  }

  function runLoop(token) {
    if (token !== loopToken) return;
    showNote('c');
    schedule(function () { runStep(1, token); }, 500);
  }

  function openModal() {
    loopToken += 1;
    var token = loopToken;
    clearAllTimers();
    modal.hidden = false;
    modal.removeAttribute('aria-hidden');
    modal.classList.remove('is-minimizing');
    card.style.transform = '';
    card.style.opacity = '';
    startBtn.disabled = true;
    helpBtn.hidden = true;
    runLoop(token);
  }

  function minimizeModal() {
    loopToken += 1;
    clearAllTimers();
    modal.classList.add('is-minimizing');
    schedule(function () {
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      modal.classList.remove('is-minimizing');
      helpBtn.hidden = false;
    }, 420);
  }

  startBtn.addEventListener('click', function () {
    if (startBtn.disabled) return;
    minimizeModal();
  }, { signal: signal });

  helpBtn.addEventListener('click', openModal, { signal: signal });

  if (signal) {
    signal.addEventListener('abort', function () {
      loopToken += 1;
      clearAllTimers();
    });
  }

  if (openNow) {
    openModal();
  } else {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    helpBtn.hidden = false;
  }
}
