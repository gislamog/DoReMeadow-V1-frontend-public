export const LEARN_PATH = '/learn';

// Sections 4-6 repeat sections 1-3 on the bass staff (ids end in "-bass");
// section 7 mixes both staffs on a grand staff (ids end in "-both").
export const SECTION_LESSONS = [
  ['meet-c', 'meet-e', 'find-c-e', 'c-or-e', 'copy-c-e', 'meet-g', 'find-c-e-g', 'c-e-or-g', 'place-c-e-g', 'copy-c-e-g'],
  ['meet-d', 'meet-f', 'find-d-f', 'd-or-f', 'copy-d-f'],
  ['copy-c-d-e-f-g', 'find-c-d-e-f-g', 'c-d-e-f-or-g', 'place-c-d-e-f-g'],
  ['meet-c-bass', 'meet-e-bass', 'find-c-e-bass', 'c-or-e-bass', 'copy-c-e-bass', 'meet-g-bass', 'find-c-e-g-bass', 'c-e-or-g-bass', 'place-c-e-g-bass', 'copy-c-e-g-bass'],
  ['meet-d-bass', 'meet-f-bass', 'find-d-f-bass', 'd-or-f-bass', 'copy-d-f-bass'],
  ['copy-c-d-e-f-g-bass', 'find-c-d-e-f-g-bass', 'c-d-e-f-or-g-bass', 'place-c-d-e-f-g-bass'],
  ['find-c-e-g-both', 'find-d-f-both', 'c-d-e-f-or-g-both', 'place-c-d-e-f-g-both', 'copy-c-d-e-f-g-both']
];

var SECTION_1_TOTAL = SECTION_LESSONS[0].length;
var SECTION_2_TOTAL = SECTION_LESSONS[1].length;
var SECTION_3_TOTAL = SECTION_LESSONS[2].length;
var SECTION_7_TOTAL = SECTION_LESSONS[6].length;

var C_TO_G = ['C', 'D', 'E', 'F', 'G'];

// Subtitle for the "Find X" step of each Meet lesson: where the note sits.
var MEET_FIND_HELP = {
  treble: {
    C: 'Middle C sits on a short line below the staff.',
    D: 'D sits in the space just below the staff.',
    E: 'E sits on the 1st line from the bottom.',
    F: 'F sits in the 1st space from the bottom.',
    G: 'G sits on the 2nd line from the bottom.'
  },
  bass: {
    C: 'This C sits in the 2nd space from the bottom.',
    D: 'D sits on the 3rd line from the bottom.',
    E: 'E sits in the 3rd space from the bottom.',
    F: 'F sits on the 4th line from the bottom.',
    G: 'G sits in the 4th space from the bottom.'
  }
};

// The staff guide a Meet lesson draws (staff.js lineGuide).
var MEET_LINE_GUIDE = {
  treble: { C: 'c', D: 'd', E: 'e', F: 'f', G: 'g' },
  bass: { C: { space: 2 }, D: { line: 3 }, E: { space: 3 }, F: { line: 4 }, G: { space: 4 } }
};

// clef: 'treble' (default), 'bass', or 'both' (bass and treble, low to high).
function clefOf(options) {
  return options.clef || 'treble';
}

function noteIds(letters, clef) {
  var clefs = clef === 'both' ? ['bass', 'treble'] : [clef];
  var out = [];
  clefs.forEach(function (c) {
    letters.forEach(function (letter) { out.push(c + '_' + letter.toLowerCase()); });
  });
  return out;
}

// Treble lessons keep their plain ids; the others get "-bass" / "-both".
function withClef(id, clef) {
  return clef === 'treble' ? id : id + '-' + clef;
}

function meetLesson(options) {
  var letter = options.letter;
  var lower = letter.toLowerCase();
  var clef = clefOf(options);
  var learned = options.learned || letter;
  var note = clef + '_' + lower;
  return {
    id: withClef('meet-' + lower, clef),
    letter: letter,
    title: options.index + '. Meet ' + letter,
    cardTitle: 'Meet ' + letter,
    completeMessage: 'You learned ' + learned + '!',
    sectionIndex: options.index,
    sectionTotal: options.total || SECTION_1_TOTAL,
    staff: clef,
    piano: clef,
    lineGuide: MEET_LINE_GUIDE[clef][letter] || false,
    coins: 10,
    penalizeStars: false,
    steps: [
      {
        id: 'find-' + lower,
        title: 'Find ' + letter,
        help: MEET_FIND_HELP[clef][letter] || "Let's listen to the note " + letter + ' and find it on the piano.',
        note: note,
        repeats: 1,
        visible: 1,
        duration: 'quarter',
        hintKey: true
      },
      {
        id: 'play-' + lower,
        title: 'Play ' + letter,
        help: 'Play each ' + letter + ' on the staff.',
        note: note,
        repeats: 3,
        visible: 3,
        duration: 'quarter',
        hintKey: true
      }
    ]
  };
}

function findPairLesson(options) {
  var a = options.a;
  var b = options.b;
  var clef = clefOf(options);
  var id = withClef('find-' + a.toLowerCase() + '-' + b.toLowerCase(), clef);
  var pool = noteIds([a, b], clef);
  var pair = a + ' and ' + b;
  return {
    id: id,
    letter: a,
    title: options.index + '. Find ' + pair,
    cardTitle: 'Find ' + pair,
    completeMessage: 'You found ' + pair + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: clef,
    piano: clef,
    coins: 10,
    steps: [
      {
        id: id + '-1',
        title: 'Find ' + pair,
        help: 'Find each ' + pair + ' on the piano.',
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: true,
        hideLettersFrom: 3
      },
      {
        id: id + '-2',
        title: 'Play ' + pair,
        help: 'Play each ' + pair + ' on the staff.',
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: true,
        hideLettersFrom: 3
      }
    ]
  };
}

function pairOrLesson(options) {
  var a = options.a;
  var b = options.b;
  var clef = clefOf(options);
  var id = withClef(a.toLowerCase() + '-or-' + b.toLowerCase(), clef);
  var pool = noteIds([a, b], clef);
  var either = a + ' or ' + b;
  return {
    id: id,
    letter: a,
    title: options.index + '. ' + either + '?',
    cardTitle: either + '?',
    completeMessage: 'You told ' + a + ' from ' + b + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: clef,
    piano: clef,
    coins: 10,
    steps: [
      {
        id: id + '-1',
        title: either + '?',
        help: 'Which is it, ' + either + '? Play each note.',
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        showLetters: false
      },
      {
        id: id + '-2',
        title: 'Play ' + either,
        help: 'Play each ' + either + ' on the staff.',
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        showLetters: false
      }
    ]
  };
}

// 'C, E, and G' / 'C, E, or G'
function letterList(letters, conj) {
  if (letters.length < 3) return letters.join(' ' + conj + ' ');
  return letters.slice(0, -1).join(', ') + ', ' + conj + ' ' + letters[letters.length - 1];
}

function slug(letters) {
  return letters.join('-').toLowerCase();
}

// Help line for a step: "on the piano" / "on the staff", plus a nudge to use
// both hands on a grand staff.
function onBoth(text, clef) {
  return clef === 'both' ? text + ' Use both hands!' : text;
}

function findManyLesson(options) {
  var letters = options.letters;
  var clef = clefOf(options);
  var id = withClef('find-' + slug(letters), clef);
  var pool = noteIds(letters, clef);
  var all = letterList(letters, 'and');
  return {
    id: id,
    letter: letters[0],
    title: options.index + '. Find ' + all,
    cardTitle: 'Find ' + all,
    completeMessage: 'You found ' + all + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: clef,
    piano: clef,
    coins: 10,
    steps: [
      {
        id: id + '-1',
        title: 'Find ' + all,
        help: onBoth('Find each ' + all + ' on the piano.', clef),
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: true,
        showLetters: true
      },
      {
        id: id + '-2',
        title: 'Play ' + all,
        help: onBoth('Play each ' + all + ' on the staff.', clef),
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: true,
        showLetters: true
      }
    ]
  };
}

function whichManyLesson(options) {
  var letters = options.letters;
  var clef = clefOf(options);
  var id = withClef(slug(letters.slice(0, -1)) + '-or-' + letters[letters.length - 1].toLowerCase(), clef);
  var pool = noteIds(letters, clef);
  var any = letterList(letters, 'or');
  return {
    id: id,
    letter: letters[0],
    title: options.index + '. ' + any + '?',
    cardTitle: any + '?',
    completeMessage: 'You told ' + letterList(letters, 'and') + ' apart!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: clef,
    piano: clef,
    coins: 10,
    steps: [
      {
        id: id + '-1',
        title: any + '?',
        help: onBoth('Which is it, ' + any + '? Play each note.', clef),
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        hideLettersFrom: 3,
        showKeyLetters: true
      },
      {
        id: id + '-2',
        title: 'Play ' + any,
        help: onBoth('Play each ' + any + ' on the staff.', clef),
        pool: pool,
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        hideLettersFrom: 3,
        showKeyLetters: true
      }
    ]
  };
}

function placeManyLesson(options) {
  var letters = options.letters;
  var clef = clefOf(options);
  var id = withClef('place-' + slug(letters), clef);
  // Low to high, so on a grand staff "up" from bass G carries on to treble C.
  var pool = noteIds(letters, clef);
  var all = letterList(letters, 'and');
  return {
    id: id,
    letter: letters[0],
    title: options.index + '. Place ' + all,
    cardTitle: 'Place ' + all,
    completeMessage: 'You placed ' + all + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: clef,
    piano: clef,
    coins: 10,
    steps: [
      {
        id: id + '-1',
        activity: 'place',
        title: 'Place ' + all,
        help: 'Use the arrows to move the note, then tap the check.',
        pool: pool,
        ladder: pool,
        startNote: pool[0],
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        showLetters: false,
        showKeyLetters: true
      }
    ]
  };
}

function copyLesson(options) {
  var clef = clefOf(options);
  var all = letterList(options.letters, 'and');
  var id = withClef('copy-' + slug(options.letters), clef);
  return {
    id: id,
    letter: options.letters[0],
    title: options.index + '. Copy ' + all,
    cardTitle: 'Copy ' + all,
    completeMessage: 'You copied ' + all + '!',
    sectionIndex: options.index,
    sectionTotal: options.total || SECTION_1_TOTAL,
    staff: clef,
    piano: clef,
    coins: 10,
    steps: [
      {
        id: id + '-1',
        activity: 'echo',
        title: 'Copy ' + all,
        help: onBoth('Listen to the tune, then play it back.', clef),
        pool: noteIds(options.letters, clef),
        random: true,
        repeats: 3,
        visible: 3,
        phraseLength: 3,
        duration: 'quarter',
        hintKey: false,
        showLetters: false,
        showKeyLetters: true
      }
    ]
  };
}

// Sections 1-3 (treble) and 4-6 (bass) are the same lessons on a different staff.
function cegSection(clef) {
  var o = { clef: clef, total: SECTION_1_TOTAL };
  var c = clef === 'treble' ? 'middle C' : 'C on the bass staff';
  return [
    meetLesson(Object.assign({ letter: 'C', index: 1, learned: c }, o)),
    meetLesson(Object.assign({ letter: 'E', index: 2 }, o)),
    findPairLesson(Object.assign({ a: 'C', b: 'E', index: 3 }, o)),
    pairOrLesson(Object.assign({ a: 'C', b: 'E', index: 4 }, o)),
    copyLesson(Object.assign({ letters: ['C', 'E'], index: 5 }, o)),
    meetLesson(Object.assign({ letter: 'G', index: 6 }, o)),
    findManyLesson(Object.assign({ letters: ['C', 'E', 'G'], index: 7 }, o)),
    whichManyLesson(Object.assign({ letters: ['C', 'E', 'G'], index: 8 }, o)),
    placeManyLesson(Object.assign({ letters: ['C', 'E', 'G'], index: 9 }, o)),
    copyLesson(Object.assign({ letters: ['C', 'E', 'G'], index: 10 }, o))
  ];
}

function dfSection(clef) {
  var o = { clef: clef, total: SECTION_2_TOTAL };
  return [
    meetLesson(Object.assign({ letter: 'D', index: 1 }, o)),
    meetLesson(Object.assign({ letter: 'F', index: 2 }, o)),
    findPairLesson(Object.assign({ a: 'D', b: 'F', index: 3 }, o)),
    pairOrLesson(Object.assign({ a: 'D', b: 'F', index: 4 }, o)),
    copyLesson(Object.assign({ letters: ['D', 'F'], index: 5 }, o))
  ];
}

function cdefgSection(clef) {
  var o = { clef: clef, total: SECTION_3_TOTAL };
  return [
    copyLesson(Object.assign({ letters: C_TO_G, index: 1 }, o)),
    findManyLesson(Object.assign({ letters: C_TO_G, index: 2 }, o)),
    whichManyLesson(Object.assign({ letters: C_TO_G, index: 3 }, o)),
    placeManyLesson(Object.assign({ letters: C_TO_G, index: 4 }, o))
  ];
}

// Section 7: both staffs at once. Find the notes in each hand first, then
// tell all ten apart, place them, and copy tunes that move between hands.
function bothSection() {
  var o = { clef: 'both', total: SECTION_7_TOTAL };
  return [
    findManyLesson(Object.assign({ letters: ['C', 'E', 'G'], index: 1 }, o)),
    findPairLesson(Object.assign({ a: 'D', b: 'F', index: 2 }, o)),
    whichManyLesson(Object.assign({ letters: C_TO_G, index: 3 }, o)),
    placeManyLesson(Object.assign({ letters: C_TO_G, index: 4 }, o)),
    copyLesson(Object.assign({ letters: C_TO_G, index: 5 }, o))
  ];
}

export const LESSONS = {};
[].concat(
  cegSection('treble'), dfSection('treble'), cdefgSection('treble'),
  cegSection('bass'), dfSection('bass'), cdefgSection('bass'),
  bothSection()
).forEach(function (lesson) { LESSONS[lesson.id] = lesson; });

export function getLesson(id) {
  return LESSONS[id] || null;
}

export function lessonPath(id) {
  return LEARN_PATH + '/' + id;
}

export function sectionLessons(id) {
  for (var i = 0; i < SECTION_LESSONS.length; i += 1) {
    if (SECTION_LESSONS[i].indexOf(id) !== -1) return SECTION_LESSONS[i];
  }
  return null;
}

export function nextLessonId(id) {
  var section = sectionLessons(id);
  if (!section) return null;
  var i = section.indexOf(id) + 1;
  if (i <= 0 || i >= section.length) return null;
  var nextId = section[i];
  return LESSONS[nextId] ? nextId : null;
}

export function nextPath(lesson) {
  var nextId = lesson && nextLessonId(lesson.id);
  if (nextId) return lessonPath(nextId);
  return LEARN_PATH;
}

export function lessonSteps(lesson) {
  if (lesson && lesson.steps && lesson.steps.length) return lesson.steps;
  return [{
    id: 'play',
    title: lesson && lesson.cardTitle ? lesson.cardTitle : 'Play',
    help: lesson && lesson.help,
    note: lesson && lesson.note,
    repeats: (lesson && lesson.repeats) || 4,
    visible: 1,
    hintKey: !lesson || lesson.hintKey !== false
  }];
}
