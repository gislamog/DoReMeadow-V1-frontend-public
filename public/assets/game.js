// Runtime for /play/<game-id> (game.html). nav.js calls boot() on arrival and
// teardown() when leaving, like lesson.js.
import { startSealChase } from './seal-chase.js?v=21';
import { startBalloonPop } from './balloon-pop.js?v=11';
import { startStepSkipJump } from './step-skip-jump.js?v=14';
import { startStarCatcher } from './star-catcher.js?v=4';
import { onNote } from './input.js?v=7';
import { hasSeenIntro, markIntroSeen } from './progress.js?v=2';

var GAMES = {
  'seal-chase': { title: 'Seal Chase', start: startSealChase },
  'step-skip-jump': { title: 'Step, Skip, or Jump?', start: startStepSkipJump },
  'balloon-pop': { title: 'Balloon Pop', start: startBalloonPop },
  'star-catcher': { title: 'Star Catcher', start: startStarCatcher }
};

var live = null;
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
  var shownAt = performance.now();
  var watch = overlay && typeof MutationObserver === 'function'
    ? new MutationObserver(function () { if (!overlay.hidden) shownAt = performance.now(); })
    : null;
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
  // Opening Settings freezes the game quietly (no Paused popup) and closing it
  // carries on. Games without hold/release pause the usual way.
  function onSettings(event) {
    settingsOpen = !!(event.detail && event.detail.open);
    if (!live) return;
    if (settingsOpen) {
      if (live.hold) live.hold();
      else if (live.pause) live.pause();
    } else if (live.release) {
      live.release();
    }
  }

  document.addEventListener('keydown', onKey);
  document.addEventListener('pogo:settings', onSettings);
  if (pauseBtn) pauseBtn.addEventListener('click', onPause);
  return function () {
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('pogo:settings', onSettings);
    if (pauseBtn) pauseBtn.removeEventListener('click', onPause);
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
  live = game.start(stage, { skipIntro: skipIntro });
  offControls = bindControls(stage);
}
