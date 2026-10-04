import { NOTE_LETTERS, SPEEDS, getGameSettings, saveGameSettings } from './game-settings.js?v=4';
import { getBestScore } from './progress.js?v=2';

var SPEED_LABELS = { slow: 'Slow', normal: 'Normal', fast: 'Fast' };

function noteRow(staff, title, help) {
  var chips = NOTE_LETTERS.map(function (letter) {
    return '<button type="button" class="game-note-chip" data-staff="' + staff + '" data-letter="' + letter + '" aria-pressed="false" aria-label="' + title.replace(' notes', '') + ' ' + letter + '">' + letter + '</button>';
  }).join('');
  return '<div class="game-settings-row">' +
    '<div class="game-settings-copy"><strong>' + title + '</strong><small>' + help + '</small></div>' +
    '<div class="game-note-chips" role="group" aria-label="' + title + '">' + chips + '</div>' +
  '</div>';
}

function toggleRow(key, title, help) {
  return '<div class="game-settings-row">' +
    '<div class="game-settings-copy"><strong>' + title + '</strong><small>' + help + '</small></div>' +
    '<button type="button" class="game-toggle" data-helper="' + key + '" role="switch" aria-checked="false" aria-label="' + title + '"><span class="game-toggle-knob" aria-hidden="true"></span></button>' +
  '</div>';
}

// Same line icons as the top-nav Settings drawer (nav.js).
var ICONS = {
  gear: '<path d="M10 2.8h4l.6 2.2a7.4 7.4 0 0 1 1.5.9l2.1-.8 2 3.5-1.6 1.6a7.4 7.4 0 0 1 0 1.8l1.6 1.6-2 3.5-2.1-.8a7.4 7.4 0 0 1-1.5.9L14 19h-4l-.6-2.2a7.4 7.4 0 0 1-1.5-.9l-2.1.8-2-3.5 1.6-1.6a7.4 7.4 0 0 1 0-1.8L3.8 8.2l2-3.5 2.1.8a7.4 7.4 0 0 1 1.5-.9L10 2.8Z"/><circle cx="12" cy="11.1" r="2.7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  bulb: '<path d="M9 18h6m-5 3h4m-4.6-6.2A6 6 0 1 1 14.6 15.8c-.7.6-1.1 1.3-1.1 2.2h-3c0-.9-.4-1.6-1.1-2.2Z"/><path d="M12 2v1M4.9 4.9l.7.7m12.8-.7-.7.7M3 12h1m16 0h1"/>'
};

function icon(name) {
  return '<svg class="game-settings-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
}

function group(iconName, title, rows) {
  return '<section class="game-settings-group">' +
    '<h3><span class="game-settings-group-icon">' + icon(iconName) + '</span>' + title + '</h3>' +
    '<div class="game-settings-panel">' + rows + '</div>' +
  '</section>';
}

function dialogHtml() {
  var speeds = SPEEDS.map(function (speed) {
    return '<button type="button" class="game-speed-option" data-speed="' + speed + '" aria-pressed="false">' + SPEED_LABELS[speed] + '</button>';
  }).join('');
  return '<div class="game-settings-backdrop" data-game-settings-close></div>' +
    '<section class="game-settings-card" role="dialog" aria-modal="true" aria-labelledby="game-settings-title">' +
      '<header class="game-settings-header">' +
        '<span class="game-settings-gear">' + icon('gear') + '</span>' +
        '<h2 id="game-settings-title" data-game-settings-title>Game Settings</h2>' +
        '<button type="button" class="game-settings-close" data-game-settings-close aria-label="Close settings">' + icon('close') + '</button>' +
      '</header>' +
      group('music', 'Round Settings',
        noteRow('treble', 'Treble notes', 'Which letters can show up on the treble staff') +
        noteRow('bass', 'Bass notes', 'Which letters can show up on the bass staff') +
        '<div class="game-settings-row">' +
          '<div class="game-settings-copy"><strong>Speed</strong><small>How fast the notes come at you</small></div>' +
          '<div class="game-speed" role="group" aria-label="Speed">' + speeds + '</div>' +
        '</div>'
      ) +
      group('bulb', 'Helpers',
        toggleRow('showLetters', 'Letter on the note', 'Show the letter name on each note') +
        toggleRow('showKeys', 'Show the piano keys', 'Light up the correct key on the onscreen piano') +
        toggleRow('showKeyLetters', 'Letter on the piano key', 'Show the letter name on each onscreen piano key')
      ) +
      '<p class="game-settings-hint" data-game-settings-hint aria-live="polite"></p>' +
      '<footer class="game-settings-footer"><button type="button" class="game-settings-done" data-game-settings-close>Done</button></footer>' +
    '</section>';
}

// One popup, attached to <body> so it sits above the fixed top nav, created
// once and reused across in-app page changes.
var dialog = null;
var settings = null;  // settings being edited; null while the popup is closed
var opener = null;    // button to return focus to

function el(selector) {
  return dialog.querySelector(selector);
}

function render() {
  Array.prototype.forEach.call(dialog.querySelectorAll('.game-note-chip'), function (chip) {
    var on = settings[chip.dataset.staff].indexOf(chip.dataset.letter) !== -1;
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  Array.prototype.forEach.call(dialog.querySelectorAll('.game-speed-option'), function (button) {
    var on = button.dataset.speed === settings.speed;
    button.classList.toggle('is-on', on);
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  Array.prototype.forEach.call(dialog.querySelectorAll('.game-toggle'), function (toggle) {
    var on = !!settings[toggle.dataset.helper];
    toggle.classList.toggle('is-on', on);
    toggle.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}

function open(button) {
  ensureDialog();
  settings = getGameSettings();
  opener = button;
  el('[data-game-settings-hint]').textContent = '';
  render();
  dialog.hidden = false;
  el('.game-settings-close').focus();
}

function close() {
  if (!dialog || dialog.hidden) return;
  dialog.hidden = true;
  settings = null;
  if (opener && document.contains(opener)) opener.focus();
}

function onDialogClick(event) {
  if (!settings) return;
  var chip = event.target.closest('.game-note-chip');
  if (chip) {
    var list = settings[chip.dataset.staff];
    var index = list.indexOf(chip.dataset.letter);
    if (index !== -1) {
      if (settings.treble.length + settings.bass.length === 1) {
        el('[data-game-settings-hint]').textContent = 'Keep at least one note on.';
        return;
      }
      list.splice(index, 1);
    } else {
      list.push(chip.dataset.letter);
    }
    el('[data-game-settings-hint]').textContent = '';
    saveGameSettings(settings);
    render();
    return;
  }
  var toggle = event.target.closest('.game-toggle');
  if (toggle) {
    settings[toggle.dataset.helper] = !settings[toggle.dataset.helper];
    saveGameSettings(settings);
    render();
    return;
  }
  var speed = event.target.closest('.game-speed-option');
  if (speed) {
    settings.speed = speed.dataset.speed;
    saveGameSettings(settings);
    render();
    return;
  }
  if (event.target.closest('[data-game-settings-close]')) close();
}

function ensureDialog() {
  if (dialog) return;
  dialog = document.createElement('div');
  dialog.className = 'game-settings-modal';
  dialog.hidden = true;
  dialog.innerHTML = dialogHtml();
  dialog.addEventListener('click', onDialogClick);
  document.body.appendChild(dialog);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') close();
  });
  window.addEventListener('popstate', close);
}

export function boot() {
  close();
  // Real best scores for games that are playable (others show placeholders).
  Array.prototype.forEach.call(document.querySelectorAll('[data-best-score]'), function (el) {
    el.textContent = getBestScore(el.getAttribute('data-best-score')).toLocaleString();
  });
  var button = document.querySelector('[data-game-settings-open]');
  if (!button || button.dataset.wired === '1') return;
  button.dataset.wired = '1';
  button.addEventListener('click', function () { open(button); });
}
