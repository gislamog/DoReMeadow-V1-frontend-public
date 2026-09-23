const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

function hz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function buildClef(clef, midiC) {
  var notes = {};
  LETTERS.forEach(function (letter, i) {
    var id = clef + '_' + letter.toLowerCase();
    notes[id] = {
      id: id,
      letter: letter,
      clef: clef,
      pitch: letter + (clef === 'treble' ? '4' : '3'),
      midi: midiC + (letter === 'C' ? 0 : letter === 'D' ? 2 : letter === 'E' ? 4 : letter === 'F' ? 5 : letter === 'G' ? 7 : letter === 'A' ? 9 : 11),
      freq: 0,
      stepsFromC: i
    };
    notes[id].freq = hz(notes[id].midi);
  });
  return notes;
}

export const NOTES = Object.assign({}, buildClef('bass', 48), buildClef('treble', 60));

export function getNote(id) {
  return NOTES[id] || null;
}

export function noteId(clef, letter) {
  return clef + '_' + String(letter).toLowerCase();
}
