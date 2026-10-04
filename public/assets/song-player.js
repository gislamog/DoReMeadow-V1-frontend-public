// Plays one song (from createSong) in one of three modes:
//   Classic    play at your own pace; the song moves on when you play the right key(s).
//              Optional metronome ticking in the background.
//   Metronome  a timing bar sweeps through the music at the chosen speed (BPM, saved
//              per song, with a one-tap reset to the song's default). Hit each note as
//              the bar reaches it; every note is scored Perfect / Good / Miss.
//   Audio      like Metronome, but timed to the song's recording (only songs with
//              audio). Optional metronome ticking on top.
// The bar only spans the staves in play, one line at a time, and the view scrolls so
// the next line is always visible.

import { mountPiano } from './piano.js?v=36';
import { onNote } from './input.js?v=8';
import { unlock, setSpeakOnPlay } from './audio.js?v=10';
import { mountSongView } from './song-view.js?v=1';
import { getSongPrefs, setSongPrefs } from './song-model.js?v=1';
import { getBestScore, recordScore } from './progress.js?v=2';

var PERFECT_S = 0.12;   // |error| for Perfect
var GOOD_S = 0.25;      // |error| for Good; later than this counts as a Miss
var POINTS = { perfect: 100, good: 50, miss: 0 };

function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}

function volume() {
  try {
    var v = parseFloat(localStorage.getItem('piano-pogo-volume-piano'));
    return isFinite(v) ? Math.max(0, Math.min(1, v / 100)) : 0.8;
  } catch (err) { return 0.8; }
}

export function openSongPlayer(container, song, hooks) {
  var cb = hooks || {};
  var prefs = getSongPrefs(song.id);
  var state = {
    mode: prefs.mode === 'metronome' || (prefs.mode === 'audio' && song.audio) ? prefs.mode : 'classic',
    bpm: prefs.bpm || song.bpm,
    tick: !!prefs.tick,
    letters: prefs.letters !== false,
    hints: prefs.hints !== false
  };

  var root = document.createElement('section');
  root.className = 'song-player';
  root.innerHTML =
    '<header class="song-player-head">' +
      '<button type="button" class="song-player-back" data-sp-back aria-label="Back to Songs">' +
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>' +
      '</button>' +
      '<div class="song-player-title"><h2>' + esc(song.title) + '</h2>' +
        (song.credit ? '<p>' + esc(song.credit) + '</p>' : '') + '</div>' +
      '<span class="song-player-meta">' + esc(song.time) + '</span>' +
    '</header>' +
    '<div class="song-modes" role="tablist" aria-label="How to play">' +
      '<button type="button" role="tab" data-sp-mode="classic">Classic</button>' +
      '<button type="button" role="tab" data-sp-mode="metronome">Metronome</button>' +
      (song.audio ? '<button type="button" role="tab" data-sp-mode="audio">Audio</button>' : '') +
    '</div>' +
    '<div class="song-controls">' +
      '<div class="song-bpm" data-sp-bpm>' +
        '<button type="button" class="song-round" data-sp-bpm-step="-5" aria-label="Slower">−</button>' +
        '<label class="song-bpm-value"><input type="number" min="30" max="240" step="1" data-sp-bpm-input aria-label="Speed in beats per minute"><span>BPM</span></label>' +
        '<button type="button" class="song-round" data-sp-bpm-step="5" aria-label="Faster">+</button>' +
        '<button type="button" class="song-chip" data-sp-bpm-reset>Default ' + song.bpm + '</button>' +
      '</div>' +
      '<label class="song-toggle" data-sp-tick-wrap><input type="checkbox" data-sp-tick> <span>Metronome tick</span></label>' +
      '<label class="song-toggle"><input type="checkbox" data-sp-letters> <span>Letters</span></label>' +
      '<label class="song-toggle"><input type="checkbox" data-sp-hints> <span>Key hints</span></label>' +
    '</div>' +
    '<div class="song-status">' +
      '<span class="song-feedback" data-sp-feedback aria-live="polite"></span>' +
      '<span class="song-score" data-sp-score></span>' +
      '<button type="button" class="song-go" data-sp-go>Start</button>' +
    '</div>' +
    '<div class="song-scroll" data-sp-scroll></div>' +
    '<div class="song-piano piano-host" data-sp-piano></div>' +
    '<div class="song-result" data-sp-result hidden></div>';
  container.appendChild(root);

  var $ = function (sel) { return root.querySelector(sel); };
  var scroll = $('[data-sp-scroll]');
  var feedback = $('[data-sp-feedback]');
  var scoreEl = $('[data-sp-score]');
  var goBtn = $('[data-sp-go]');
  var resultEl = $('[data-sp-result]');
  var bpmInput = $('[data-sp-bpm-input]');
  var view = mountSongView(scroll, song, { showLetters: state.letters });
  var range = song.staves.length > 1 ? 'both' : song.staves[0];
  var piano = mountPiano($('[data-sp-piano]'), { range: range });
  setSpeakOnPlay(false);

  var audioEl = null;
  if (song.audio) {
    audioEl = new Audio(song.audio.src);
    audioEl.preload = 'auto';
  }

  // ---- run state ----
  var running = false;
  var stepIndex = 0;          // classic: next step to play
  var pressed = {};           // classic: notes of the current step already played
  var raf = 0;
  var t0 = 0;                 // timed: performance.now() (ms) when beat 0 sounds
  var judged = {};            // timed: step index -> 'perfect' | 'good' | 'miss'
  var counts = { perfect: 0, good: 0, miss: 0 };
  var score = 0;
  var wrong = 0;
  var startedAt = 0;
  var tickTimer = 0;
  var nextTickBeat = 0;
  var ac = null;

  function save(patch) { setSongPrefs(song.id, patch); }
  function secPerBeat() { return 60 / (state.mode === 'audio' ? song.bpm : state.bpm); }

  // ---- metronome clicks (WebAudio, scheduled a little ahead) ----
  function click(at, accent) {
    if (!ac) return;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(accent ? 1760 : 1175, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.18 * volume(), at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(at);
    osc.stop(at + 0.08);
  }
  // Clicks from beat `fromBeat` (negative = count-in) while running.
  function startTicks(fromBeat, beatZeroAcTime) {
    nextTickBeat = Math.ceil(fromBeat - 1e-6);
    function schedule() {
      if (!running || !ac) return;
      var spb = secPerBeat();
      var horizon = ac.currentTime + 0.25;
      while (beatZeroAcTime + nextTickBeat * spb < horizon) {
        var at = beatZeroAcTime + nextTickBeat * spb;
        if (at >= ac.currentTime - 0.01) {
          var inMeasure = ((nextTickBeat - song.pickup) % song.perMeasure + song.perMeasure) % song.perMeasure;
          click(Math.max(at, ac.currentTime), inMeasure === 0);
        }
        nextTickBeat += 1;
      }
      tickTimer = window.setTimeout(schedule, 60);
    }
    schedule();
  }

  // ---- UI state ----
  function renderMode() {
    Array.prototype.forEach.call(root.querySelectorAll('[data-sp-mode]'), function (b) {
      var on = b.getAttribute('data-sp-mode') === state.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('[data-sp-bpm]').hidden = state.mode !== 'metronome';
    $('[data-sp-tick-wrap]').hidden = state.mode === 'metronome';
    $('[data-sp-tick]').checked = state.tick;
    $('[data-sp-letters]').checked = state.letters;
    $('[data-sp-hints]').checked = state.hints;
    bpmInput.value = state.bpm;
    root.setAttribute('data-mode', state.mode);
  }
  function renderScore() {
    if (state.mode === 'classic') {
      scoreEl.textContent = running ? (Math.min(stepIndex, song.steps.length) + ' / ' + song.steps.length) : '';
    } else {
      scoreEl.textContent = running || score ? 'Score ' + score : '';
    }
  }
  function say(text, kind) {
    feedback.textContent = text || '';
    feedback.className = 'song-feedback' + (kind ? ' is-' + kind : '');
    if (text) {
      feedback.classList.remove('is-pop');
      void feedback.offsetWidth;
      feedback.classList.add('is-pop');
    }
  }
  function hintFor(stepI) {
    var step = song.steps[stepI];
    if (!state.hints || !step) { piano.setHint(null); return; }
    var next = step.notes.filter(function (ev) { return !pressed[ev.id]; })[0] || step.notes[0];
    piano.setHint(next.noteId);
  }

  // ---- reset / start / stop ----
  function reset() {
    stop(true);
    stepIndex = 0;
    pressed = {};
    judged = {};
    counts = { perfect: 0, good: 0, miss: 0 };
    score = 0;
    wrong = 0;
    view.clearMarks();
    view.setBar(null);
    view.setStep(0, true);
    view.scrollToBeat(0, false);
    resultEl.hidden = true;
    say(state.mode === 'classic' ? 'Play the glowing note to start.' : 'Press Start, then play each note as the bar reaches it.');
    hintFor(0);
    renderScore();
    goBtn.textContent = 'Start';
  }

  function start() {
    reset();
    unlock().then(function (ctx) { ac = ctx; });
    running = true;
    startedAt = performance.now();
    goBtn.textContent = 'Stop';
    if (state.mode === 'classic') {
      say('');
      view.setStep(0);
      if (state.tick) {
        unlock().then(function (ctx) {
          ac = ctx;
          if (running && ac) startTicks(0, ac.currentTime + 0.1);
        });
      }
      renderScore();
      return;
    }
    // Timed modes: count in one measure, then the bar starts at beat 0. The clock
    // starts now (from the Start tap); clicks join once audio is running, mapped to
    // the same clock, so a blocked/slow audio start never stalls the song.
    view.setStep(-1, true);
    piano.setHint(null);
    var spb = secPerBeat();
    var countIn = song.perMeasure;
    var tickFrom = -countIn;
    if (state.mode === 'audio' && audioEl) {
      // The recording sets the time: beat 0 is at audio.offset seconds.
      audioEl.currentTime = 0;
      audioEl.volume = volume();
      audioEl.play().catch(function () {});
      t0 = performance.now() + song.audio.offset * 1000;
      tickFrom = -Math.floor(song.audio.offset / spb);
    } else {
      t0 = performance.now() + (0.15 + countIn * spb) * 1000;
    }
    var wantTicks = state.mode === 'metronome' || state.tick;
    unlock().then(function (ctx) {
      ac = ctx;
      if (!running || !ac || !wantTicks) return;
      var beatZeroAc = ac.currentTime + (t0 - performance.now()) / 1000;
      startTicks(Math.max(tickFrom, Math.ceil((ac.currentTime - beatZeroAc) / spb)), beatZeroAc);
    });
    say('Get ready…');
    raf = window.requestAnimationFrame(frame);
    renderScore();
  }

  function stop(silent) {
    running = false;
    window.cancelAnimationFrame(raf);
    window.clearTimeout(tickTimer);
    if (audioEl) { try { audioEl.pause(); } catch (err) {} }
    view.setBar(null);
    goBtn.textContent = 'Start';
    if (!silent) say('Stopped. Press Start to try again.');
  }

  function finish() {
    stop(true);
    piano.setHint(null);
    view.setStep(-1, true);
    var html;
    if (state.mode === 'classic') {
      var secs = Math.round((performance.now() - startedAt) / 1000);
      html = '<h3>Song complete!</h3><p>' + song.steps.length + ' notes in ' + secs + ' s' + (wrong ? ', ' + wrong + ' wrong key' + (wrong === 1 ? '' : 's') : ', no wrong keys!') + '</p>';
    } else {
      var total = song.steps.length;
      var acc = Math.round(((counts.perfect + counts.good * 0.5) / total) * 100);
      var key = 'song:' + song.id + ':' + state.mode;
      var best = getBestScore(key);
      var isBest = recordScore(key, score) && score > 0;
      html = '<h3>' + (isBest ? 'New best!' : 'Song complete!') + '</h3>' +
        '<p class="song-result-score">' + score + ' points · ' + acc + '% timing</p>' +
        '<p><span class="is-perfect">' + counts.perfect + ' Perfect</span> · <span class="is-good">' + counts.good + ' Good</span> · <span class="is-miss">' + counts.miss + ' Miss</span></p>' +
        (isBest ? '' : '<p class="song-result-best">Best: ' + Math.max(best, score) + '</p>');
    }
    resultEl.innerHTML = html + '<div class="song-result-actions"><button type="button" class="song-go" data-sp-again>Play Again</button></div>';
    resultEl.hidden = false;
    say('');
    renderScore();
  }

  // ---- timed play ----
  function nowBeat() {
    if (state.mode === 'audio' && audioEl && !audioEl.paused) {
      return (audioEl.currentTime - song.audio.offset) / secPerBeat();
    }
    return (performance.now() - t0) / 1000 / secPerBeat();
  }
  function judge(i, grade) {
    if (judged[i]) return;
    judged[i] = grade;
    counts[grade] += 1;
    score += POINTS[grade];
    song.steps[i].notes.forEach(function (ev) { view.mark(ev.id, 'is-' + grade); });
    say(grade === 'perfect' ? 'Perfect!' : grade === 'good' ? 'Good' : 'Miss', grade);
    renderScore();
  }
  function frame() {
    if (!running) return;
    var beat = nowBeat();
    var spb = secPerBeat();
    if (beat >= -0.05) {
      view.setBar(beat);
      view.followBeat(Math.max(0, beat));
      if (feedback.textContent === 'Get ready…') say('');
    }
    // Anything the bar has passed without a hit is a Miss.
    song.steps.forEach(function (step, i) {
      if (!judged[i] && (beat - step.beat) * spb > GOOD_S) judge(i, 'miss');
    });
    if (state.hints) {
      var upcoming = song.steps.filter(function (s, i) { return !judged[i]; })[0];
      piano.setHint(upcoming ? upcoming.notes[0].noteId : null);
    }
    if (beat > song.totalBeats + 0.5) { finish(); return; }
    raf = window.requestAnimationFrame(frame);
  }
  function timedPress(noteId) {
    var beat = nowBeat();
    var spb = secPerBeat();
    var best = -1;
    var bestErr = Infinity;
    song.steps.forEach(function (step, i) {
      if (judged[i]) return;
      if (!step.notes.some(function (ev) { return ev.noteId === noteId; })) return;
      var err = Math.abs(beat - step.beat) * spb;
      if (err < bestErr) { bestErr = err; best = i; }
    });
    if (best >= 0 && bestErr <= GOOD_S) {
      judge(best, bestErr <= PERFECT_S ? 'perfect' : 'good');
    } else {
      piano.flashWrong(noteId);
    }
  }

  // ---- classic play ----
  function classicPress(noteId) {
    var step = song.steps[stepIndex];
    if (!step) return;
    var hit = step.notes.filter(function (ev) { return ev.noteId === noteId && !pressed[ev.id]; })[0];
    if (!hit) {
      wrong += 1;
      piano.flashWrong(noteId);
      step.notes.forEach(function (ev) { view.flash(ev.id, 'is-wrong'); });
      say('Try again', 'miss');
      return;
    }
    pressed[hit.id] = true;
    view.mark(hit.id, 'is-right');
    if (step.notes.every(function (ev) { return pressed[ev.id]; })) {
      stepIndex += 1;
      say('');
      renderScore();
      if (stepIndex >= song.steps.length) { finish(); return; }
      view.setStep(stepIndex);
    }
    hintFor(stepIndex);
  }

  var offNote = onNote(function (noteId) {
    if (!resultEl.hidden) return;
    if (state.mode === 'classic') {
      if (!running) start();
      classicPress(noteId);
    } else if (running) {
      timedPress(noteId);
    }
  });

  // ---- controls ----
  function setBpm(v) {
    state.bpm = Math.max(30, Math.min(240, Math.round(Number(v) || song.bpm)));
    bpmInput.value = state.bpm;
    save({ bpm: state.bpm });
  }
  function onClick(event) {
    var t = event.target;
    if (t.closest('[data-sp-back]')) { if (cb.onExit) cb.onExit(); return; }
    var modeBtn = t.closest('[data-sp-mode]');
    if (modeBtn) {
      state.mode = modeBtn.getAttribute('data-sp-mode');
      save({ mode: state.mode });
      renderMode();
      reset();
      return;
    }
    var stepBtn = t.closest('[data-sp-bpm-step]');
    if (stepBtn) { setBpm(state.bpm + Number(stepBtn.getAttribute('data-sp-bpm-step'))); return; }
    if (t.closest('[data-sp-bpm-reset]')) { setBpm(song.bpm); return; }
    if (t.closest('[data-sp-go]')) { if (running) stop(); else start(); return; }
    if (t.closest('[data-sp-again]')) { start(); }
  }
  function onChange(event) {
    var t = event.target;
    if (t.matches('[data-sp-bpm-input]')) setBpm(t.value);
    if (t.matches('[data-sp-tick]')) { state.tick = t.checked; save({ tick: state.tick }); }
    if (t.matches('[data-sp-letters]')) { state.letters = t.checked; save({ letters: state.letters }); view.setLetters(state.letters); if (running && state.mode === 'classic') view.setStep(stepIndex, true); }
    if (t.matches('[data-sp-hints]')) { state.hints = t.checked; save({ hints: state.hints }); if (state.mode === 'classic') hintFor(stepIndex); else if (!state.hints) piano.setHint(null); }
  }
  function onVisibility() {
    if (document.visibilityState === 'hidden' && running && state.mode !== 'classic') stop();
  }
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  document.addEventListener('visibilitychange', onVisibility);
  // Settings drawer open: stop a timed run (the bar can't wait).
  function onSettings(event) { if (event.detail && event.detail.open && running && state.mode !== 'classic') stop(); }
  document.addEventListener('pogo:settings', onSettings);

  renderMode();
  reset();

  return {
    close: function () {
      stop(true);
      offNote();
      setSpeakOnPlay(true);
      piano.setHint(null);
      view.destroy();
      root.removeEventListener('click', onClick);
      root.removeEventListener('change', onChange);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pogo:settings', onSettings);
      if (audioEl) { try { audioEl.pause(); } catch (err) {} audioEl = null; }
      root.remove();
    }
  };
}
