import { getNote } from './notes.js';

var ctx = null;
var master = null;
var resumeWait = null;
var voices = [];
var pianoVolume = savedVolume('volume-piano', 75);
var voiceVolume = savedVolume('volume-voice', 55);
var spokenLettersEnabled = savedBoolean('sayLetter', true);

function savedVolume(key, fallback) {
  try {
    var value = localStorage.getItem('piano-pogo-' + key);
    var volume = Number(value);
    return value !== null && isFinite(volume) ? Math.max(0, Math.min(100, volume)) : fallback;
  } catch (err) { return fallback; }
}

function savedBoolean(key, fallback) {
  try {
    var value = localStorage.getItem('piano-pogo-' + key);
    return value === null ? fallback : value === 'true';
  } catch (err) { return fallback; }
}

function clampVolume(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

function ensure() {
  if (ctx) return ctx;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = pianoVolume / 100;
  master.connect(ctx.destination);
  return ctx;
}

export function setPianoVolume(value) {
  pianoVolume = clampVolume(value);
  if (master && ctx) master.gain.setTargetAtTime(pianoVolume / 100, ctx.currentTime, 0.025);
}

export function setVoiceVolume(value) {
  voiceVolume = clampVolume(value);
}

export function setSpokenLettersEnabled(enabled) {
  spokenLettersEnabled = !!enabled;
}

var speechVoice = null;
var speechWarm = false;

function canSpeak() {
  return typeof window !== 'undefined' && !!window.speechSynthesis && typeof SpeechSynthesisUtterance === 'function';
}

var chosenVoiceName = savedString('voiceName', '');
var voiceListeners = [];

function savedString(key, fallback) {
  try {
    var value = localStorage.getItem('piano-pogo-' + key);
    return value === null ? fallback : value;
  } catch (err) { return fallback; }
}

// Voices we never offer or pick automatically.
var HIDDEN_VOICES = /\bDavid\b/i;

function deviceVoices() {
  if (!canSpeak()) return [];
  return (window.speechSynthesis.getVoices() || []).filter(function (v) {
    return !HIDDEN_VOICES.test(v.name);
  });
}

function isEnglish(voice) {
  return /^en(-|_|$)/i.test(voice.lang || '');
}

// The voice picked in Settings wins. Otherwise prefer an on-device English
// voice: network voices (e.g. Chrome's "Google US English") add a
// round-trip before every letter.
function pickVoice() {
  if (!canSpeak()) return;
  var list = deviceVoices();
  var chosen = chosenVoiceName && list.find(function (v) { return v.name === chosenVoiceName; });
  if (chosen) {
    speechVoice = chosen;
    return;
  }
  var english = list.filter(isEnglish);
  speechVoice =
    english.find(function (v) { return v.localService && /^en[-_]US/i.test(v.lang); }) ||
    english.find(function (v) { return v.localService; }) ||
    english[0] || null;
}

export function listVoices() {
  return deviceVoices().map(function (v) {
    return { name: v.name, lang: v.lang, local: !!v.localService, english: isEnglish(v) };
  });
}

export function getVoiceName() {
  return chosenVoiceName;
}

// '' means automatic.
export function setVoiceName(name) {
  chosenVoiceName = name || '';
  try { localStorage.setItem('piano-pogo-voiceName', chosenVoiceName); } catch (err) {}
  pickVoice();
}

export function onVoicesChanged(callback) {
  voiceListeners.push(callback);
}

export function previewVoice(name) {
  if (!canSpeak()) return;
  var voice = name
    ? deviceVoices().find(function (v) { return v.name === name; })
    : speechVoice;
  var synth = window.speechSynthesis;
  var utterance = new SpeechSynthesisUtterance('C, D, E');
  utterance.volume = (voiceVolume || savedVolume('volume-voice', 55)) / 100;
  utterance.rate = 1.1;
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  window.clearTimeout(speakTimer);
  if (synth.speaking || synth.pending) synth.cancel();
  synth.speak(utterance);
}

// The first utterance pays the engine's start-up cost; spend it on a
// silent word at the first tap instead of on the first real letter.
function warmSpeech() {
  if (speechWarm || !spokenLettersEnabled || !canSpeak()) return;
  speechWarm = true;
  var warm = new SpeechSynthesisUtterance(' ');
  warm.volume = 0;
  if (speechVoice) warm.voice = speechVoice;
  window.speechSynthesis.speak(warm);
}

// Let the piano tone land before the letter is spoken.
var SPEAK_DELAY_MS = 150;
var speakTimer = 0;

function speakLetter(letter) {
  if (!spokenLettersEnabled || !canSpeak()) return;
  window.clearTimeout(speakTimer);
  speakTimer = window.setTimeout(function () {
    speakNow(letter);
  }, SPEAK_DELAY_MS);
}

function speakNow(letter) {
  if (!spokenLettersEnabled) return;
  var synth = window.speechSynthesis;
  var utterance = new SpeechSynthesisUtterance(letter);
  utterance.volume = voiceVolume / 100;
  utterance.rate = 1.1;
  if (speechVoice) {
    utterance.voice = speechVoice;
    utterance.lang = speechVoice.lang;
  }
  // cancel() is slow in Chrome; only pay for it when something is queued.
  if (synth.speaking || synth.pending) synth.cancel();
  synth.speak(utterance);
}

if (canSpeak()) {
  pickVoice();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', function () {
      pickVoice();
      voiceListeners.forEach(function (callback) { callback(); });
    });
  }
}

export function unlock() {
  var ac = ensure();
  if (!ac) return Promise.resolve(null);
  if (ac.state === 'running') return Promise.resolve(ac);
  if (!resumeWait) {
    resumeWait = ac.resume().then(function () {
      resumeWait = null;
      return ac;
    }).catch(function () {
      resumeWait = null;
      return ac;
    });
  }
  return resumeWait;
}

function pruneVoices(now) {
  voices = voices.filter(function (voice) {
    if (voice.stopAt <= now) {
      try { voice.osc.disconnect(); } catch (err) {}
      try { voice.gain.disconnect(); } catch (err) {}
      return false;
    }
    return true;
  });
}

function fadeVoice(voice, at) {
  try {
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setValueAtTime(0.12, at);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    voice.osc.stop(at + 0.05);
    voice.stopAt = at + 0.05;
  } catch (err) {}
}

function startVoice(ac, freq) {
  var now = ac.currentTime + 0.008;
  pruneVoices(now);

  voices.forEach(function (voice) {
    if (voice.freq === freq) fadeVoice(voice, now);
  });
  if (voices.length > 6) fadeVoice(voices[0], now);

  var osc = ac.createOscillator();
  var gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.75);
  voices.push({ osc: osc, gain: gain, freq: freq, stopAt: now + 0.75 });
}

function playFreq(freq) {
  var ac = ensure();
  if (!ac || !freq) return;
  if (ac.state === 'running') {
    startVoice(ac, freq);
    return;
  }
  unlock().then(function (ready) {
    if (ready && ready.state === 'running') startVoice(ready, freq);
  });
}

// Lessons say the letter on every key press. A game can turn that off and
// call sayLetter() itself at the right moment (e.g. Seal Chase on eat/miss).
var speakOnPlay = true;

export function setSpeakOnPlay(on) {
  speakOnPlay = on !== false;
}

// Says a letter if "Say the letter out loud" is on (at the voice volume).
export function sayLetter(letter) {
  if (letter) speakLetter(letter);
}

export function play(noteId) {
  var note = getNote(noteId);
  if (!note) return;
  playFreq(note.freq);
  if (speakOnPlay) speakLetter(note.letter);
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', function arm() {
    unlock();
    warmSpeech();
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') unlock();
  });
}
