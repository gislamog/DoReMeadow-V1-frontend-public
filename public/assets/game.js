// Runtime for /play/<game-id> (game.html). nav.js calls boot() on arrival and
// teardown() when leaving, like lesson.js.
import { startSealChase } from './seal-chase.js?v=24';
import { startBalloonPop } from './balloon-pop.js?v=14';
import { startStepSkipJump } from './step-skip-jump.js?v=18';
import { startStarCatcher } from './star-catcher.js?v=15';
import { startLilyHopper } from './lily-hopper.js?v=5';
import { onNote } from './input.js?v=8';
import { hasSeenIntro, markIntroSeen } from './progress.js?v=2';

var GAMES = {
  'seal-chase': { title: 'Seal Chase', start: startSealChase },
  'step-skip-jump': { title: 'Step, Skip, or Jump?', start: startStepSkipJump },
  'balloon-pop': { title: 'Balloon Pop', start: startBalloonPop },
  'star-catcher': { title: 'Star Catcher', start: startStarCatcher },
  'lily-hopper': { title: 'Lily Hopper', start: startLilyHopper }
};

var live = null;
var liveGame = null;      // GAMES entry of the running game (for Restart)
var offControls = null;

// Shared by every game: the Pause button, and "press any key" on popups that
// allow it (the game sets data-any-key on the overlay: Start / Resume / Play Again).
var SKIP_KEYS = ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'];
// Ignore key presses this soon after a popup opens, so a note played just as
// the game ends doesn't skip straight past "Game Over".
var ANY_KEY_GRACE_MS = 600;

function bindControls(stage) {
  var overlay = stage.querySelector('[data-game-overlay]');
  var go = stage.querySelector('[data-game-overlay-go]');
  var pauseBtn = stage.querySelector('[data-game-pause]');
  var goLabel = stage.querySelector('[data-game-overlay-go-label]');
  var restartBtn = stage.querySelector('[data-game-overlay-restart]');
  var confirmEl = stage.querySelector('[data-game-confirm]');
  var confirmStay = stage.querySelector('[data-game-confirm-stay]');
  var confirmExit = stage.querySelector('[data-game-confirm-exit]');
  var shownAt = performance.now();
  // Every game opens its pause panel with a "Resume" button; tag it so the panel
  // shows Resume, Restart and Exit (CSS: .game-overlay[data-mode="paused"]).
  function markMode() {
    if (overlay.hidden) return;
    shownAt = performance.now();
    var paused = !!goLabel && goLabel.textContent.trim() === 'Resume';
    overlay.setAttribute('data-mode', paused ? 'paused' : 'start');
  }
  var watch = overlay && typeof MutationObserver === 'function' ? new MutationObserver(markMode) : null;
  if (watch) watch.observe(overlay, { attributes: true, attributeFilter: ['hidden'] });

  var settingsOpen = false;  // keys typed in Settings shouldn't press the popup button

  function anyKeyOpen() {
    return !settingsOpen && !stage.querySelector('.game-modal.is-open') && overlay && go && !overlay.hidden && overlay.hasAttribute('data-any-key') &&
      performance.now() - shownAt >= ANY_KEY_GRACE_MS;
  }
  function onKey(event) {
    if (!anyKeyOpen() || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (SKIP_KEYS.indexOf(event.key) !== -1) return;
    // Stops Enter/Space on the focused button from pressing it a second time.
    event.preventDefault();
    go.click();
  }
  // Piano keys (on screen or MIDI) count too. The overlay is hidden by the
  // first press, so a key that is also a note doesn't press it twice.
  var offNote = onNote(function () {
    if (anyKeyOpen()) go.click();
  });
  function onPause() {
    if (live && live.pause) live.pause();
  }
  // Opening Settings pauses the game for real: the pause panel is waiting
  // when Settings closes (Step, Skip, or Jump has no panel and resumes itself).
  function onSettings(event) {
    settingsOpen = !!(event.detail && event.detail.open);
    if (settingsOpen && live && live.pause) live.pause();
  }

  // Restart: a fresh round of the same game, no opening panel.
  function onRestart() {
    if (!liveGame) return;
    if (live) live.stop();
    overlay.hidden = true;
    live = liveGame.start(stage, { skipIntro: true });
  }

  // Back during a round asks first; the round is frozen while it asks.
  function playing() {
    return !!(live && live.isPlaying && live.isPlaying());
  }
  function openConfirm() {
    if (live && live.hold) live.hold();
    confirmEl.hidden = false;
    confirmStay.focus();
  }
  function closeConfirm() {
    confirmEl.hidden = true;
    if (live && live.release) live.release();
  }
  function onNavClick(event) {
    var back = event.target.closest && event.target.closest('#nav-mount .lesson-back');
    if (!back || !confirmEl || !confirmEl.hidden || !playing()) return;
    event.preventDefault();
    event.stopPropagation();
    openConfirm();
  }
  function onConfirmExit() {
    confirmEl.hidden = true;
    if (typeof window.pogoNavigate === 'function') window.pogoNavigate('/games');
    else window.location.href = '/games';
  }
  function onConfirmKey(event) {
    if (confirmEl && !confirmEl.hidden && event.key === 'Escape') {
      event.stopPropagation();
      closeConfirm();
    }
  }

  document.addEventListener('keydown', onConfirmKey, true);
  document.addEventListener('keydown', onKey);
  document.addEventListener('pogo:settings', onSettings);
  // Capture phase: runs before nav.js's own link handling.
  document.addEventListener('click', onNavClick, true);
  if (pauseBtn) pauseBtn.addEventListener('click', onPause);
  if (restartBtn) restartBtn.addEventListener('click', onRestart);
  if (confirmStay) confirmStay.addEventListener('click', closeConfirm);
  if (confirmExit) confirmExit.addEventListener('click', onConfirmExit);
  return function () {
    document.removeEventListener('keydown', onConfirmKey, true);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('pogo:settings', onSettings);
    document.removeEventListener('click', onNavClick, true);
    if (pauseBtn) pauseBtn.removeEventListener('click', onPause);
    if (restartBtn) restartBtn.removeEventListener('click', onRestart);
    if (confirmStay) confirmStay.removeEventListener('click', closeConfirm);
    if (confirmExit) confirmExit.removeEventListener('click', onConfirmExit);
    if (confirmEl) confirmEl.hidden = true;
    if (watch) watch.disconnect();
    offNote();
  };
}

// Keep in sync with the static copy in game.html.
var BACK_LINK_HTML =
  '<a class="lesson-back" href="/games" aria-label="Back to Games">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M14.5 6 8.5 12l6 6"></path>' +
    '</svg>' +
    '<span class="nav-label">Back to Games</span>' +
  '</a>';

// Swap the main nav for the game title, like lesson.js does for lessons.
function fillGameNav(title) {
  var nav = document.querySelector('#nav-mount .main-nav');
  if (!nav) return;
  nav.classList.add('is-lesson');
  nav.setAttribute('aria-label', 'Game');
  nav.innerHTML = '<h1 class="lesson-hud-title" data-hud-title></h1>';
  nav.querySelector('[data-hud-title]').textContent = title;

  var brand = document.querySelector('#nav-mount .brand');
  if (brand && !document.querySelector('#nav-mount .lesson-back')) {
    brand.insertAdjacentHTML('afterend', BACK_LINK_HTML);
  }
}

function removeBackLink() {
  var back = document.querySelector('#nav-mount .lesson-back');
  if (back) back.remove();
}

function gameIdFromPath() {
  var parts = window.location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  var i = parts.lastIndexOf('play');
  var id = i >= 0 ? parts[i + 1] : null;
  try { return id ? decodeURIComponent(id) : null; } catch (err) { return id; }
}

export function teardown() {
  removeBackLink();
  if (offControls) offControls();
  offControls = null;
  liveGame = null;
  if (!live) return;
  live.stop();
  live = null;
}

export function boot() {
  teardown();
  var id = gameIdFromPath();
  var game = GAMES[id];
  if (!game) {
    if (typeof window.pogoNavigate === 'function') window.pogoNavigate('/games');
    else window.location.replace('/games');
    return;
  }
  var stage = document.querySelector('[data-game-stage]');
  if (!stage) return;
  document.title = game.title + ' - Piano Pogo';
  fillGameNav(game.title);
  stage.setAttribute('data-game', id);
  // Each game's intro (Start popup, or Step/Skip/Jump's help) shows only the first
  // time; after that the game starts straight away and the popup comes back only on Pause.
  var introId = 'game:' + id;
  var skipIntro = hasSeenIntro(introId);
  if (!skipIntro) markIntroSeen(introId);
  liveGame = game;
  live = game.start(stage, { skipIntro: skipIntro });
  offControls = bindControls(stage);
}
