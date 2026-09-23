import { getNote } from './notes.js';

var ctx = null;
var master = null;
var resumeWait = null;
var voices = [];

function ensure() {
  if (ctx) return ctx;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 1;
  master.connect(ctx.destination);
  return ctx;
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

export function play(noteId) {
  var note = getNote(noteId);
  if (!note) return;
  playFreq(note.freq);
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', function arm() {
    unlock();
  }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') unlock();
  });
}
