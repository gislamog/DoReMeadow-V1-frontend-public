// "Create a New Song" (My Songs). Builds a SONG SPEC (song-model.js), the same
// format as the built-in songs, so a kid's song plays exactly like a library song.
// Notes are added one at a time per staff; they fill measures in order and a
// note that won't fit in what's left of the measure is refused (no overfull bars).

import { createSong, saveMySong, pitchToNoteId, DURATIONS, DURATION_ORDER, TIME_SIGNATURES, STAFF_PITCHES } from './song-model.js?v=1';
import { mountSongView } from './song-view.js?v=1';
import { play, unlock } from './audio.js?v=10';

function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}
var DUR_SHORT = { w: 'Whole', 'h.': 'Dotted ½', h: 'Half', 'q.': 'Dotted ¼', q: 'Quarter', e: 'Eighth' };

// Spec staves (measures) -> flat event lists the editor edits.
function flatten(spec) {
  var out = {};
  ['treble', 'bass'].forEach(function (s) {
    if (!spec || !spec.staves || !spec.staves[s]) return;
    var measures = Array.isArray(spec.staves[s]) ? spec.staves[s] : null;
    if (!measures) return;
    out[s] = [];
    measures.forEach(function (m) { m.forEach(function (ev) { out[s].push(Object.assign({}, ev)); }); });
  });
  return out;
}

export function openSongEditor(container, existing, hooks) {
  var cb = hooks || {};
  var draft = {
    id: existing ? existing.id : 'my-' + Date.now(),
    title: existing ? existing.title : '',
    bpm: existing ? existing.bpm : 90,
    time: existing ? existing.time : '4/4',
    staves: existing ? Object.keys(existing.staves) : ['treble']
  };
  var events = existing ? flatten(existing) : { treble: [] };
  draft.staves.forEach(function (s) { events[s] = events[s] || []; });
  var activeStaff = draft.staves[0];
  var dur = 'q';
  var tieNext = false;

  var root = document.createElement('section');
  root.className = 'song-editor';
  root.innerHTML =
    '<header class="song-player-head">' +
      '<button type="button" class="song-player-back" data-se-cancel aria-label="Back to My Songs">' +
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>' +
      '</button>' +
      '<div class="song-player-title"><h2>' + (existing ? 'Edit Song' : 'Create a New Song') + '</h2></div>' +
      '<button type="button" class="song-go" data-se-save>Save</button>' +
    '</header>' +
    '<div class="song-editor-fields">' +
      '<label class="song-field song-field-name"><span>Song name</span><input type="text" maxlength="60" data-se-title placeholder="My amazing song"></label>' +
      '<label class="song-field"><span>Speed (BPM)</span><input type="number" min="30" max="240" data-se-bpm></label>' +
      '<label class="song-field"><span>Time</span><select data-se-time>' + TIME_SIGNATURES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label>' +
      '<label class="song-field"><span>Staffs</span><select data-se-staves>' +
        '<option value="treble">Treble</option><option value="bass">Bass</option><option value="both">Treble + Bass</option>' +
      '</select></label>' +
    '</div>' +
    '<div class="song-editor-pad">' +
      '<div class="song-seg" data-se-staff-tabs></div>' +
      '<div class="song-seg song-durs" role="group" aria-label="Note length">' +
        DURATION_ORDER.map(function (d) { return '<button type="button" data-se-dur="' + d + '">' + DUR_SHORT[d] + '</button>'; }).join('') +
      '</div>' +
      '<div class="song-keys" data-se-keys role="group" aria-label="Add a note"></div>' +
      '<div class="song-editor-actions">' +
        '<button type="button" class="song-chip" data-se-rest>Add rest</button>' +
        '<label class="song-toggle"><input type="checkbox" data-se-tie> <span>Tie to next</span></label>' +
        '<button type="button" class="song-chip" data-se-undo>Undo</button>' +
        '<button type="button" class="song-chip" data-se-clear>Clear staff</button>' +
      '</div>' +
      '<p class="song-editor-msg" data-se-msg aria-live="polite"></p>' +
    '</div>' +
    '<div class="song-scroll song-editor-preview" data-se-preview></div>';
  container.appendChild(root);

  var $ = function (sel) { return root.querySelector(sel); };
  var msg = $('[data-se-msg]');
  var preview = $('[data-se-preview]');
  var view = null;

  $('[data-se-title]').value = draft.title;
  $('[data-se-bpm]').value = draft.bpm;
  $('[data-se-time]').value = draft.time;
  $('[data-se-staves]').value = draft.staves.length > 1 ? 'both' : draft.staves[0];

  function perMeasure() { return Number(draft.time.split('/')[0]) || 4; }

  // Flat list -> measures, splitting at each full measure.
  function toMeasures(list) {
    var measures = [[]];
    var used = 0;
    list.forEach(function (ev) {
      if (used >= perMeasure() - 1e-6) { measures.push([]); used = 0; }
      measures[measures.length - 1].push(ev);
      used += DURATIONS[ev.dur].beats;
    });
    return measures;
  }
  function beatsLeft(list) {
    var used = list.reduce(function (s, ev) { return s + DURATIONS[ev.dur].beats; }, 0) % perMeasure();
    return used < 1e-6 ? perMeasure() : perMeasure() - used;
  }
  function spec() {
    var staves = {};
    draft.staves.forEach(function (s) { staves[s] = toMeasures(events[s] || []); });
    return { id: draft.id, title: draft.title.trim() || 'My Song', level: 'beginner', category: 'mine', art: { emoji: '🎹', tone: 'mine' }, bpm: draft.bpm, time: draft.time, staves: staves };
  }

  function renderPad() {
    $('[data-se-staff-tabs]').innerHTML = draft.staves.length > 1
      ? draft.staves.map(function (s) { return '<button type="button" data-se-staff="' + s + '" class="' + (s === activeStaff ? 'is-active' : '') + '">' + (s === 'treble' ? 'Treble' : 'Bass') + '</button>'; }).join('')
      : '';
    $('[data-se-staff-tabs]').hidden = draft.staves.length < 2;
    Array.prototype.forEach.call(root.querySelectorAll('[data-se-dur]'), function (b) { b.classList.toggle('is-active', b.getAttribute('data-se-dur') === dur); });
    $('[data-se-keys]').innerHTML = STAFF_PITCHES[activeStaff].map(function (p) {
      return '<button type="button" class="song-key" data-se-pitch="' + p + '">' + p.charAt(0) + '<small>' + p.charAt(1) + '</small></button>';
    }).join('');
    $('[data-se-tie]').checked = tieNext;
  }

  function renderPreview() {
    if (view) { view.destroy(); view = null; }
    preview.innerHTML = '';
    var hasNotes = draft.staves.some(function (s) { return (events[s] || []).length; });
    if (!hasNotes) {
      preview.innerHTML = '<p class="song-editor-empty">Pick a note length, then tap keys to add notes. They fill each measure in order.</p>';
      return;
    }
    try {
      view = mountSongView(preview, createSong(spec()), { showLetters: true });
      preview.scrollTop = preview.scrollHeight;
    } catch (err) {
      preview.innerHTML = '<p class="song-editor-empty">' + esc(err.message) + '</p>';
    }
  }

  function say(text, bad) {
    msg.textContent = text || '';
    msg.classList.toggle('is-bad', !!bad);
  }
  function add(ev) {
    var list = events[activeStaff];
    var left = beatsLeft(list);
    if (DURATIONS[ev.dur].beats > left + 1e-6) {
      say('Only ' + left + ' beat' + (left === 1 ? '' : 's') + ' left in this measure. Pick a shorter note.', true);
      return;
    }
    if (tieNext && list.length) {
      var prev = list[list.length - 1];
      if (!prev.rest && !ev.rest && prev.pitch === ev.pitch) prev.tie = true;
    }
    list.push(ev);
    tieNext = false;
    var nowLeft = beatsLeft(list);
    say(nowLeft === perMeasure() ? 'Measure full. Next note starts a new measure.' : nowLeft + ' beat' + (nowLeft === 1 ? '' : 's') + ' left in this measure.');
    renderPad();
    renderPreview();
  }

  function onClick(event) {
    var t = event.target;
    var b;
    if (t.closest('[data-se-cancel]')) { if (cb.onCancel) cb.onCancel(); return; }
    if (t.closest('[data-se-save]')) { doSave(); return; }
    if ((b = t.closest('[data-se-staff]'))) { activeStaff = b.getAttribute('data-se-staff'); renderPad(); say(''); return; }
    if ((b = t.closest('[data-se-dur]'))) { dur = b.getAttribute('data-se-dur'); renderPad(); return; }
    if ((b = t.closest('[data-se-pitch]'))) {
      var pitch = b.getAttribute('data-se-pitch');
      unlock();
      play(pitchToNoteId(pitch));
      add({ pitch: pitch, dur: dur });
      return;
    }
    if (t.closest('[data-se-rest]')) { add({ rest: true, dur: dur }); return; }
    if (t.closest('[data-se-undo]')) {
      var list = events[activeStaff];
      list.pop();
      if (list.length) delete list[list.length - 1].tie;
      say('');
      renderPreview();
      return;
    }
    if (t.closest('[data-se-clear]')) {
      if (events[activeStaff].length && window.confirm('Remove every note on this staff?')) { events[activeStaff] = []; say(''); renderPreview(); }
    }
  }
  function onChange(event) {
    var t = event.target;
    if (t.matches('[data-se-title]')) draft.title = t.value;
    if (t.matches('[data-se-bpm]')) draft.bpm = Math.max(30, Math.min(240, Math.round(Number(t.value) || 90)));
    if (t.matches('[data-se-tie]')) tieNext = t.checked;
    if (t.matches('[data-se-time]')) {
      draft.time = t.value;
      // Re-flow is automatic; warn if notes now cross a barline.
      var bad = draft.staves.some(function (s) { return !fits(events[s]); });
      say(bad ? 'Some notes no longer fit the new measures. Undo or change the time back.' : '', bad);
      renderPreview();
    }
    if (t.matches('[data-se-staves]')) {
      draft.staves = t.value === 'both' ? ['treble', 'bass'] : [t.value];
      draft.staves.forEach(function (s) { events[s] = events[s] || []; });
      if (draft.staves.indexOf(activeStaff) === -1) activeStaff = draft.staves[0];
      renderPad();
      renderPreview();
    }
  }
  function onInput(event) {
    if (event.target.matches('[data-se-title]')) draft.title = event.target.value;
  }
  function fits(list) {
    var used = 0;
    return (list || []).every(function (ev) {
      var b = DURATIONS[ev.dur].beats;
      if (used + b > perMeasure() + 1e-6) return false;
      used = (used + b) % perMeasure();
      return true;
    });
  }

  function doSave() {
    var s = spec();
    if (!draft.title.trim()) { say('Give your song a name first.', true); $('[data-se-title]').focus(); return; }
    if (!draft.staves.every(function (st) { return fits(events[st]); })) { say('Some notes cross a barline. Fix them before saving.', true); return; }
    try {
      createSong(s);
    } catch (err) {
      say(err.message, true);
      return;
    }
    saveMySong(s);
    if (cb.onSaved) cb.onSaved(s);
  }

  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('input', onInput);
  renderPad();
  renderPreview();

  return {
    close: function () {
      if (view) view.destroy();
      root.removeEventListener('click', onClick);
      root.removeEventListener('change', onChange);
      root.removeEventListener('input', onInput);
      root.remove();
    }
  };
}
