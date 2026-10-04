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

// --- Recorded piano: Salamander Grand Piano (Yamaha C5, by Alexander Holm,
// CC-BY 3.0), one sample every three semitones over the range the game plays;
// notes in between are the nearest sample, retuned. Until a sample has
// loaded (or if it's missing), that note falls back to the synth tone. ---
var SAMPLE_DIR = '/assets/audio/piano/';
var SAMPLES = [['C3', 48], ['Ds3', 51], ['Fs3', 54], ['A3', 57], ['C4', 60], ['Ds4', 63], ['Fs4', 66], ['A4', 69], ['C5', 72]];
var SAMPLE_LEVEL = 1.2;     // the recordings are quieter than the synth tone was
var RING_S = 2.5;          // how long a note rings before it's faded out
var buffers = {};          // by midi

// Loaded as the page opens, so even the first key press is the real piano. An
// offline context decodes without waiting for the tap that starts the sound,
// and its buffers play in any context.
function loadSamples() {
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (typeof fetch !== 'function' || !OAC) return;
  var ac = new OAC(1, 1, 44100);
  SAMPLES.forEach(function (s) {
    fetch(SAMPLE_DIR + s[0] + '.mp3')
      .then(function (res) {
        if (!res.ok) throw new Error(res.status);
        return res.arrayBuffer();
      })
      .then(function (data) {
        // The callback form: older Safari has no promise-returning decodeAudioData.
        ac.decodeAudioData(data, function (buffer) { buffers[s[1]] = buffer; }, function () {});
      })
      .catch(function () {});
  });
}

function nearestSample(midi) {
  var best = null;
  Object.keys(buffers).forEach(function (key) {
    var m = Number(key);
    if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
  });
  // Too far off, and a retuned sample sounds like a different instrument.
  return best !== null && Math.abs(best - midi) <= 3 ? best : null;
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
  // Ask every time: a resume() outside a tap or key press is refused and its
  // promise never settles, so waiting on that one would leave the piano
  // silent for good. A later call, made during a tap, gets through.
  ac.resume().catch(function () {});
  if (!resumeWait) {
    resumeWait = new Promise(function (resolve) {
      function started() {
        if (ac.state !== 'running') return;
        ac.removeEventListener('statechange', started);
        resumeWait = null;
        resolve(ac);
      }
      ac.addEventListener('statechange', started);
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
    var g = voice.gain.gain;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(at);
    else {
      g.cancelScheduledValues(at);
      g.setValueAtTime(0.12, at);
    }
    g.exponentialRampToValueAtTime(0.0001, at + 0.04);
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

  var midi = Math.round(69 + 12 * Math.log2(freq / 440));
  var sampleMidi = nearestSample(midi);
  if (sampleMidi !== null) {
    var src = ac.createBufferSource();
    var level = ac.createGain();
    src.buffer = buffers[sampleMidi];
    src.playbackRate.setValueAtTime(Math.pow(2, (midi - sampleMidi) / 12), now);
    var end = now + Math.min(RING_S, src.buffer.duration);
    level.gain.setValueAtTime(SAMPLE_LEVEL, now);
    level.gain.setValueAtTime(SAMPLE_LEVEL, end - 0.4);
    level.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(level);
    level.connect(master);
    src.start(now);
    src.stop(end + 0.02);
    voices.push({ osc: src, gain: level, freq: freq, stopAt: end + 0.02 });
    return;
  }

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
  // Played once the sound starts, unless that's a while off: notes pressed
  // before the browser allowed sound shouldn't all come out at once later.
  var asked = Date.now();
  unlock().then(function (ready) {
    if (ready && ready.state === 'running' && Date.now() - asked < 500) startVoice(ready, freq);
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
  loadSamples();
  document.addEventListener('pointerdown', function arm() {
    unlock();
    warmSpeech();
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') unlock();
  });
}
