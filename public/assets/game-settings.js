// Game settings, shared by every game and saved in the browser. Games read
// them with getGameSettings() when a round starts:
//   treble, bass   letters that can appear on each staff
//   speed          'slow' | 'normal' | 'fast'
//   showLetters    letter name drawn on each note
//   showKeys       correct key lit up on the onscreen piano
//   showKeyLetters letter name on each onscreen piano key

export var NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export var SPEEDS = ['slow', 'normal', 'fast'];

// (The earlier per-game version used 'piano-pogo-game-settings'.)
var KEY = 'piano-pogo-games-settings';

export var DEFAULT_GAME_SETTINGS = {
  treble: ['C', 'D', 'E', 'F', 'G'],
  bass: ['F', 'A'],
  speed: 'normal',
  showLetters: true,
  showKeys: true,
  showKeyLetters: true
};

function flag(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function loadSaved() {
  try {
    var data = JSON.parse(localStorage.getItem(KEY) || '{}');
    return data && typeof data === 'object' ? data : {};
  } catch (err) {
    return {};
  }
}

function cleanLetters(list, fallback) {
  if (!Array.isArray(list)) return fallback.slice();
  return NOTE_LETTERS.filter(function (letter) { return list.indexOf(letter) !== -1; });
}

export function getGameSettings() {
  var saved = loadSaved();
  var settings = {
    treble: cleanLetters(saved.treble, DEFAULT_GAME_SETTINGS.treble),
    bass: cleanLetters(saved.bass, DEFAULT_GAME_SETTINGS.bass),
    speed: SPEEDS.indexOf(saved.speed) !== -1 ? saved.speed : DEFAULT_GAME_SETTINGS.speed,
    showLetters: flag(saved.showLetters, DEFAULT_GAME_SETTINGS.showLetters),
    showKeys: flag(saved.showKeys, DEFAULT_GAME_SETTINGS.showKeys),
    showKeyLetters: flag(saved.showKeyLetters, DEFAULT_GAME_SETTINGS.showKeyLetters)
  };
  if (!settings.treble.length && !settings.bass.length) {
    settings.treble = DEFAULT_GAME_SETTINGS.treble.slice();
  }
  return settings;
}

export function saveGameSettings(settings) {
  var clean = {
    treble: cleanLetters(settings.treble, []),
    bass: cleanLetters(settings.bass, []),
    speed: settings.speed,
    showLetters: !!settings.showLetters,
    showKeys: !!settings.showKeys,
    showKeyLetters: !!settings.showKeyLetters
  };
  try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch (err) {}
}
