// The song factory. Every song (built-in library songs and songs kids make in
// "My Songs") is one plain object in the SONG SPEC format below; createSong()
// turns a spec into everything the player and the renderer need. Nothing else
// in the app should read a raw spec.
//
// SONG SPEC
// {
//   id: 'jolly-good-fellow',             // unique; user songs are 'my-<time>'
//   title: "For He's a Jolly Good Fellow",
//   credit: 'Trad., arr. Peter Edvinsson', // optional
//   source: { name, url },               // optional (where the sheet music came from)
//   level: 'beginner' | 'intermediate' | 'advanced',
//   category: 'classics' | 'fun' | 'holiday' | 'practice' | 'mine', // optional
//   art: { emoji: '🎉', tone: 'party' },  // optional card art
//   bpm: 100,                            // default speed (quarter notes per minute)
//   time: '3/4',                         // beats per measure / beat unit (unit is always 4)
//   pickup: 1,                           // optional: beats in a short first measure
//   staves: { treble: STAFF, bass: STAFF }, // one or both; only these are shown
//   audio: { src: 'assets/songs/x.mp3', offset: 0.5 } // optional: enables Audio mode
// }
//
// STAFF is either a string (handy for typing in songs) or an array of measures
// (what the song creator saves). In a string, measures are split by '|' and
// each note is PITCH:DURATION, e.g.  "G4:q | E4:h E4:q | F4:h. "
//   PITCH     C4..B4 (treble) or C3..B3 (bass), or r for a rest
//   DURATION  w whole, h. dotted half, h half, q. dotted quarter, q quarter, e eighth
//   suffix ~  tie into the next note (same pitch; it is held, not played again)
//   suffix ^  fermata
// As an array: [[{ pitch: 'G4', dur: 'q', tie?: true, fermata?: true } | { rest: true, dur: 'q' }, ...], ...]
//
// Pitches are limited to the two octaves the app's keyboards play (C3..B4).

import { NOTES } from './notes.js';

export var DURATIONS = {
  w: { beats: 4, glyph: 'whole', dot: false, label: 'Whole' },
  'h.': { beats: 3, glyph: 'half', dot: true, label: 'Dotted half' },
  h: { beats: 2, glyph: 'half', dot: false, label: 'Half' },
  'q.': { beats: 1.5, glyph: 'quarter', dot: true, label: 'Dotted quarter' },
  q: { beats: 1, glyph: 'quarter', dot: false, label: 'Quarter' },
  e: { beats: 0.5, glyph: 'eighth', dot: false, label: 'Eighth' }
};
export var DURATION_ORDER = ['w', 'h.', 'h', 'q.', 'q', 'e'];
export var TIME_SIGNATURES = ['2/4', '3/4', '4/4'];
export var STAFF_ORDER = ['treble', 'bass'];

// 'C4' -> 'treble_c', and the pitches each staff offers in the song creator.
var PITCH_TO_ID = {};
export var STAFF_PITCHES = { treble: [], bass: [] };
Object.keys(NOTES).forEach(function (id) {
  var n = NOTES[id];
  PITCH_TO_ID[n.pitch] = id;
});
['C', 'D', 'E', 'F', 'G', 'A', 'B'].forEach(function (l) {
  STAFF_PITCHES.treble.push(l + '4');
  STAFF_PITCHES.bass.push(l + '3');
});

export function pitchToNoteId(pitch) {
  return PITCH_TO_ID[pitch] || null;
}

// Diatonic step number (C0 = 0), used for staff placement.
var LETTER_STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
export function pitchStep(pitch) {
  var m = /^([A-G])(\d)$/.exec(pitch || '');
  return m ? Number(m[2]) * 7 + LETTER_STEP[m[1]] : null;
}

function parseToken(token, where) {
  var m = /^(r|[A-G]\d):(w|h\.|h|q\.|q|e)(~?)(\^?)$/.exec(token);
  if (!m) throw new Error(where + ': can\'t read "' + token + '" (use e.g. G4:q, r:h, C4:h.~)');
  var ev = { dur: m[2] };
  if (m[1] === 'r') ev.rest = true;
  else ev.pitch = m[1];
  if (m[3]) ev.tie = true;
  if (m[4]) ev.fermata = true;
  return ev;
}

// String or measure-array STAFF -> array of measures of event objects (copied).
export function parseStaff(staff, staffName) {
  if (Array.isArray(staff)) {
    return staff.map(function (measure) {
      return (measure || []).map(function (ev) { return Object.assign({}, ev); });
    });
  }
  return String(staff || '').split('|').map(function (chunk, mi) {
    return chunk.trim().split(/\s+/).filter(Boolean).map(function (tok) {
      return parseToken(tok, staffName + ' measure ' + (mi + 1));
    });
  }).filter(function (measure, i, all) {
    return measure.length || (i > 0 && i < all.length - 1);
  });
}

// Measures array -> compact string (for copying a user song into the library).
export function formatStaff(measures) {
  return measures.map(function (measure) {
    return measure.map(function (ev) {
      return (ev.rest ? 'r' : ev.pitch) + ':' + ev.dur + (ev.tie ? '~' : '') + (ev.fermata ? '^' : '');
    }).join(' ');
  }).join(' | ');
}

function measureBeats(measure) {
  return measure.reduce(function (sum, ev) { return sum + (DURATIONS[ev.dur] ? DURATIONS[ev.dur].beats : 0); }, 0);
}

// Spec -> playable song. Throws on a spec that can't be played; returns
// warnings for things that are allowed but odd.
export function createSong(spec) {
  if (!spec || !spec.staves) throw new Error('A song needs at least one staff.');
  var parts = String(spec.time || '4/4').split('/');
  var perMeasure = Number(parts[0]) || 4;
  var beatUnit = Number(parts[1]) || 4;
  var pickup = Number(spec.pickup) || 0;
  var staves = STAFF_ORDER.filter(function (s) { return spec.staves[s] !== undefined && spec.staves[s] !== null; });
  if (!staves.length) throw new Error('A song needs a treble or bass staff.');

  var parsed = {};
  var measureCount = 0;
  staves.forEach(function (s) {
    parsed[s] = parseStaff(spec.staves[s], s);
    measureCount = Math.max(measureCount, parsed[s].length);
  });
  if (!measureCount) throw new Error('This song has no notes yet.');

  var warnings = [];
  var measures = [];
  var events = [];
  var beat = 0;
  for (var mi = 0; mi < measureCount; mi += 1) {
    var full = mi === 0 && pickup ? pickup : perMeasure;
    var length = 0;
    var byStaff = {};
    staves.forEach(function (s) {
      var list = parsed[s][mi] || [];
      var got = measureBeats(list);
      var isLast = mi === measureCount - 1;
      if (got > full + 1e-6) throw new Error(s + ' measure ' + (mi + 1) + ' has ' + got + ' beats; it fits ' + full + '.');
      if (got < full - 1e-6 && !isLast) {
        // Fill a short measure with a rest so every staff lines up.
        warnings.push(s + ' measure ' + (mi + 1) + ' was short; padded with a rest.');
        var gap = full - got;
        DURATION_ORDER.forEach(function (d) {
          while (gap >= DURATIONS[d].beats - 1e-6) { list = list.concat([{ rest: true, dur: d }]); gap -= DURATIONS[d].beats; }
        });
        got = full;
      }
      length = Math.max(length, got);
      byStaff[s] = list;
    });
    var m = { index: mi, number: pickup ? mi : mi + 1, startBeat: beat, beats: Math.max(length, mi === measureCount - 1 ? length : full), full: full, staves: {} };
    staves.forEach(function (s) {
      var at = beat;
      m.staves[s] = byStaff[s].map(function (raw, ei) {
        var d = DURATIONS[raw.dur];
        if (!d) throw new Error(s + ' measure ' + (mi + 1) + ': unknown duration "' + raw.dur + '".');
        var ev = {
          id: s + '-' + mi + '-' + ei,
          staff: s,
          measure: mi,
          beat: at,
          beats: d.beats,
          dur: raw.dur,
          rest: !!raw.rest,
          pitch: raw.rest ? null : raw.pitch,
          noteId: raw.rest ? null : pitchToNoteId(raw.pitch),
          step: raw.rest ? null : pitchStep(raw.pitch),
          tie: !!raw.tie,
          fermata: !!raw.fermata,
          tiedFrom: false
        };
        if (!ev.rest && !ev.noteId) throw new Error(s + ' measure ' + (mi + 1) + ': ' + raw.pitch + ' is outside the keyboard (C3..B4).');
        at += d.beats;
        events.push(ev);
        return ev;
      });
    });
    measures.push(m);
    beat += m.beats;
  }

  // Ties: the next note on the same staff is held, not played again.
  staves.forEach(function (s) {
    var list = events.filter(function (e) { return e.staff === s; });
    list.forEach(function (ev, i) {
      if (!ev.tie) return;
      var next = list[i + 1];
      if (next && !next.rest && next.pitch === ev.pitch) next.tiedFrom = true;
      else ev.tie = false;
    });
  });

  // Steps: the moments the player presses keys (rests and held notes skipped).
  var byBeat = {};
  events.forEach(function (ev) {
    if (ev.rest || ev.tiedFrom) return;
    var key = ev.beat.toFixed(4);
    (byBeat[key] = byBeat[key] || []).push(ev);
  });
  var steps = Object.keys(byBeat).map(Number).sort(function (a, b) { return a - b; }).map(function (b, i) {
    var notes = byBeat[b.toFixed(4)];
    notes.forEach(function (ev) { ev.stepIndex = i; });
    return { index: i, beat: b, notes: notes, measure: notes[0].measure };
  });
  if (!steps.length) throw new Error('This song has no notes to play yet.');

  return {
    id: spec.id,
    title: spec.title || 'Untitled song',
    credit: spec.credit || '',
    source: spec.source || null,
    level: spec.level || 'beginner',
    category: spec.category || '',
    art: spec.art || null,
    bpm: Math.max(30, Math.min(240, Number(spec.bpm) || 100)),
    time: perMeasure + '/' + beatUnit,
    perMeasure: perMeasure,
    beatUnit: beatUnit,
    pickup: pickup,
    staves: staves,
    measures: measures,
    events: events,
    steps: steps,
    totalBeats: beat,
    audio: spec.audio && spec.audio.src ? { src: spec.audio.src, offset: Number(spec.audio.offset) || 0 } : null,
    warnings: warnings,
    spec: spec
  };
}

// ---- Saved data (this device) ----
var MY_SONGS_KEY = 'piano-pogo-my-songs-v1';
var PREFS_KEY = 'piano-pogo-song-prefs-v1';
var FAVORITES_KEY = 'piano-pogo-song-favorites-v1';

function readJson(key, fallback) {
  try {
    var v = JSON.parse(localStorage.getItem(key) || 'null');
    return v === null ? fallback : v;
  } catch (err) { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) {}
}

export function loadMySongs() {
  var list = readJson(MY_SONGS_KEY, []);
  return Array.isArray(list) ? list : [];
}
export function saveMySong(spec) {
  var list = loadMySongs().filter(function (s) { return s.id !== spec.id; });
  list.unshift(Object.assign({}, spec, { category: 'mine', updatedAt: Date.now() }));
  writeJson(MY_SONGS_KEY, list);
}
export function deleteMySong(id) {
  writeJson(MY_SONGS_KEY, loadMySongs().filter(function (s) { return s.id !== id; }));
}

// Per-song player settings (the last metronome speed, etc.).
export function getSongPrefs(id) {
  var all = readJson(PREFS_KEY, {});
  return (all && all[id]) || {};
}
export function setSongPrefs(id, patch) {
  var all = readJson(PREFS_KEY, {}) || {};
  all[id] = Object.assign({}, all[id] || {}, patch);
  writeJson(PREFS_KEY, all);
}

export function getFavorites() {
  var list = readJson(FAVORITES_KEY, []);
  return Array.isArray(list) ? list : [];
}
export function toggleFavorite(id) {
  var list = getFavorites();
  var on = list.indexOf(id) === -1;
  writeJson(FAVORITES_KEY, on ? list.concat([id]) : list.filter(function (x) { return x !== id; }));
  return on;
}
