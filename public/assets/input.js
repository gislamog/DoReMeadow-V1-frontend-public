import { play } from './audio.js?v=10';

var listeners = [];
var DEFAULT_KEY_MAP = {
  bass_c: 'a', bass_d: 's', bass_e: 'd', bass_f: 'f', bass_g: 'v', bass_a: '', bass_b: '',
  treble_c: 'n', treble_d: 'j', treble_e: 'k', treble_f: 'l', treble_g: ';', treble_a: '', treble_b: ''
};
var KEY_MAP_STORAGE_KEY = 'piano-pogo-keyboard-map';

function normalizedKeyMap(candidate) {
  var result = {};
  var used = {};
  Object.keys(DEFAULT_KEY_MAP).forEach(function (noteId) {
    var value = candidate && Object.prototype.hasOwnProperty.call(candidate, noteId)
      ? candidate[noteId]
      : DEFAULT_KEY_MAP[noteId];
    value = typeof value === 'string' ? value.toLowerCase() : '';
    if (value.length !== 1 || used[value]) value = '';
    if (value) used[value] = true;
    result[noteId] = value;
  });
  return result;
}

function loadKeyMap() {
  try {
    var saved = localStorage.getItem(KEY_MAP_STORAGE_KEY);
    return saved ? normalizedKeyMap(JSON.parse(saved)) : normalizedKeyMap(null);
  } catch (err) { return normalizedKeyMap(null); }
}

var keyMap = loadKeyMap();

export function getKeyMap() {
  return Object.assign({}, keyMap);
}

export function setKeyMap(nextMap) {
  keyMap = normalizedKeyMap(nextMap);
  try { localStorage.setItem(KEY_MAP_STORAGE_KEY, JSON.stringify(keyMap)); } catch (err) {}
  return getKeyMap();
}

export function resetKeyMap() {
  return setKeyMap(DEFAULT_KEY_MAP);
}

export function onNote(handler) {
  listeners.push(handler);
  return function off() {
    listeners = listeners.filter(function (fn) { return fn !== handler; });
  };
}

export function emit(noteId, source) {
  var src = source || 'piano';
  listeners.slice().forEach(function (fn) {
    fn(noteId, src);
  });
}

function computerKeyDown(event) {
  if (!listeners.length || event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (document.querySelector('.settings-drawer.is-open')) return;
  var target = event.target;
  if (target && (target.isContentEditable || target.closest('input, textarea, select, [data-keyboard-config]'))) return;
  try {
    if ((localStorage.getItem('piano-pogo-input') || 'computer') !== 'computer') return;
  } catch (err) {}
  var pressed = String(event.key || '').toLowerCase();
  var noteId = Object.keys(keyMap).filter(function (id) { return keyMap[id] === pressed; })[0];
  if (!noteId) return;
  event.preventDefault();
  play(noteId);
  emit(noteId, 'computer');
}

if (typeof document !== 'undefined') document.addEventListener('keydown', computerKeyDown);
