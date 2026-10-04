// Built-in songs, in the SONG SPEC format documented in song-model.js.
// Open-licence sheet music source: https://www.capotastomusic.com/piano-sheet-music/beginners.htm
// (Capotasto Music, free beginner piano arrangements). Transcribe one staff at a time;
// keep pitches within C3..B4.

export var SONG_SOURCES = [
  { name: 'Capotasto Music: beginner piano sheet music', url: 'https://www.capotastomusic.com/piano-sheet-music/beginners.htm' }
];

export var SONG_LIBRARY = [
  {
    id: 'jolly-good-fellow',
    title: "For He's a Jolly Good Fellow",
    credit: 'Traditional, arr. Peter Edvinsson',
    source: { name: 'Capotasto Music', url: 'https://www.capotastomusic.com/piano-sheet-music/beginners.htm' },
    level: 'beginner',
    category: 'classics',
    art: { emoji: '🎉', tone: 'party' },
    bpm: 100,
    time: '3/4',
    pickup: 1,
    // Treble staff only (the bass part is left out for now).
    staves: {
      treble:
        'G4:q | E4:h E4:q | E4:q D4:q E4:q | F4:h. | E4:h E4:q | D4:h D4:q | D4:q C4:q D4:q | E4:h. | ' +
        'C4:h C4:q | E4:h E4:q | E4:q D4:q E4:q | F4:h G4:q | A4:h A4:q | G4:h G4:q | F4:h D4:q | ' +
        'C4:h.~ | C4:h E4:q | G4:h G4:q | A4:h A4:q | G4:h.~ | G4:h E4:q | G4:h G4:q | A4:h A4:q | ' +
        'G4:h.~ | G4:h F4:q | E4:h E4:q | E4:q D4:q E4:q | F4:h. | E4:h E4:q | D4:h D4:q | ' +
        'D4:q C4:q D4:q | E4:h. | C4:h C4:q | E4:h E4:q | E4:q D4:q E4:q | ' +
        'F4:h G4:q | A4:h^ A4:q | G4:h G4:q | F4:h D4:q | C4:h.~ | C4:h'
    }
  },
  // Shown as "Coming soon" until they are transcribed.
  { id: 'twinkle', title: 'Twinkle Twinkle Little Star', level: 'beginner', category: 'classics', art: { emoji: '⭐', tone: 'star' }, comingSoon: true },
  { id: 'hot-cross-buns', title: 'Hot Cross Buns', level: 'beginner', category: 'practice', art: { emoji: '🐶', tone: 'buns' }, comingSoon: true },
  { id: 'ode-to-joy', title: 'Ode to Joy', level: 'intermediate', category: 'classics', art: { emoji: '🎵', tone: 'ode' }, comingSoon: true },
  { id: 'mary-had-a-little-lamb', title: 'Mary Had a Little Lamb', level: 'beginner', category: 'fun', art: { emoji: '🐑', tone: 'lamb' }, comingSoon: true },
  { id: 'jingle-bells', title: 'Jingle Bells', level: 'intermediate', category: 'holiday', art: { emoji: '🔔', tone: 'jingle' }, comingSoon: true }
];
