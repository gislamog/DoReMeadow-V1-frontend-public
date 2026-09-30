export const LEARN_PATH = '/learn';

export const SECTION_LESSONS = [
  ['meet-c', 'meet-e', 'find-c-e', 'c-or-e', 'copy-c-e', 'meet-g', 'find-c-e-g', 'c-e-or-g', 'place-c-e-g', 'copy-c-e-g'],
  ['meet-d', 'meet-f', 'find-d-f', 'd-or-f', 'copy-d-f'],
  ['copy-c-d-e-f-g', 'find-c-d-e-f-g', 'c-d-e-f-or-g', 'place-c-d-e-f-g']
];

var SECTION_1_TOTAL = SECTION_LESSONS[0].length;
var SECTION_2_TOTAL = SECTION_LESSONS[1].length;
var SECTION_3_TOTAL = SECTION_LESSONS[2].length;

var C_TO_G = ['treble_c', 'treble_d', 'treble_e', 'treble_f', 'treble_g'];

// Subtitle for the "Find X" step of each Meet lesson: where the note sits.
var MEET_FIND_HELP = {
  C: 'Middle C sits on a short line below the staff.',
  D: 'D sits in the space just below the staff.',
  E: 'E sits on the 1st line from the bottom.',
  F: 'F sits in the 1st space from the bottom.',
  G: 'G sits on the 2nd line from the bottom.'
};

function meetLesson(options) {
  var letter = options.letter;
  var lower = letter.toLowerCase();
  var learned = options.learned || letter;
  return {
    id: 'meet-' + lower,
    letter: letter,
    title: options.index + '. Meet ' + letter,
    cardTitle: 'Meet ' + letter,
    completeMessage: 'You learned ' + learned + '!',
    sectionIndex: options.index,
    sectionTotal: options.total || SECTION_1_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    penalizeStars: false,
    next: options.next || null,
    steps: [
      {
        id: 'find-' + lower,
        title: 'Find ' + letter,
        help: MEET_FIND_HELP[letter] || "Let's listen to the note " + letter + ' and find it on the piano.',
        note: 'treble_' + lower,
        repeats: 1,
        visible: 1,
        duration: 'quarter',
        hintKey: true
      },
      {
        id: 'play-' + lower,
        title: 'Play ' + letter,
        help: 'Play each ' + letter + ' on the staff.',
        note: 'treble_' + lower,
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
  var id = 'find-' + a.toLowerCase() + '-' + b.toLowerCase();
  var pool = ['treble_' + a.toLowerCase(), 'treble_' + b.toLowerCase()];
  var pair = a + ' and ' + b;
  return {
    id: id,
    letter: a,
    title: options.index + '. Find ' + pair,
    cardTitle: 'Find ' + pair,
    completeMessage: 'You found ' + pair + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: options.next || null,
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
  var id = a.toLowerCase() + '-or-' + b.toLowerCase();
  var pool = ['treble_' + a.toLowerCase(), 'treble_' + b.toLowerCase()];
  var either = a + ' or ' + b;
  return {
    id: id,
    letter: a,
    title: options.index + '. ' + either + '?',
    cardTitle: either + '?',
    completeMessage: 'You told ' + a + ' from ' + b + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: options.next || null,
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

function trebleIds(letters) {
  return letters.map(function (letter) { return 'treble_' + letter.toLowerCase(); });
}

function slug(letters) {
  return letters.join('-').toLowerCase();
}

function findManyLesson(options) {
  var letters = options.letters;
  var id = 'find-' + slug(letters);
  var pool = trebleIds(letters);
  var all = letterList(letters, 'and');
  return {
    id: id,
    letter: letters[0],
    title: options.index + '. Find ' + all,
    cardTitle: 'Find ' + all,
    completeMessage: 'You found ' + all + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: options.next || null,
    steps: [
      {
        id: id + '-1',
        title: 'Find ' + all,
        help: 'Find each ' + all + ' on the piano.',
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
        help: 'Play each ' + all + ' on the staff.',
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
  var id = slug(letters.slice(0, -1)) + '-or-' + letters[letters.length - 1].toLowerCase();
  var pool = trebleIds(letters);
  var any = letterList(letters, 'or');
  return {
    id: id,
    letter: letters[0],
    title: options.index + '. ' + any + '?',
    cardTitle: any + '?',
    completeMessage: 'You told ' + letterList(letters, 'and') + ' apart!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: options.next || null,
    steps: [
      {
        id: id + '-1',
        title: any + '?',
        help: 'Which is it, ' + any + '? Play each note.',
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
        help: 'Play each ' + any + ' on the staff.',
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
  var id = 'place-' + slug(letters);
  var pool = trebleIds(letters);
  var all = letterList(letters, 'and');
  return {
    id: id,
    letter: letters[0],
    title: options.index + '. Place ' + all,
    cardTitle: 'Place ' + all,
    completeMessage: 'You placed ' + all + '!',
    sectionIndex: options.index,
    sectionTotal: options.total,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: options.next || null,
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
  return {
    id: options.id,
    letter: options.letter || 'C',
    title: options.title,
    cardTitle: options.cardTitle,
    completeMessage: options.completeMessage,
    sectionIndex: options.index,
    sectionTotal: options.total || SECTION_1_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: options.next || null,
    steps: [
      {
        id: options.id + '-1',
        activity: 'echo',
        title: options.cardTitle,
        help: 'Listen to the tune, then play it back.',
        pool: options.pool,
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

export const LESSONS = {
  'meet-c': meetLesson({ letter: 'C', index: 1, next: 'meet-e', learned: 'middle C' }),
  'meet-e': meetLesson({ letter: 'E', index: 2, next: 'find-c-e' }),
  'find-c-e': findPairLesson({ a: 'C', b: 'E', index: 3, total: SECTION_1_TOTAL, next: 'c-or-e' }),
  'c-or-e': pairOrLesson({ a: 'C', b: 'E', index: 4, total: SECTION_1_TOTAL, next: 'copy-c-e' }),
  'copy-c-e': copyLesson({
    id: 'copy-c-e',
    title: '5. Copy C and E',
    cardTitle: 'Copy C and E',
    completeMessage: 'You copied C and E!',
    index: 5,
    next: 'meet-g',
    pool: ['treble_c', 'treble_e']
  }),
  'meet-g': meetLesson({ letter: 'G', index: 6, next: 'find-c-e-g' }),
  'find-c-e-g': findManyLesson({ letters: ['C', 'E', 'G'], index: 7, total: SECTION_1_TOTAL, next: 'c-e-or-g' }),
  'c-e-or-g': whichManyLesson({ letters: ['C', 'E', 'G'], index: 8, total: SECTION_1_TOTAL, next: 'place-c-e-g' }),
  'place-c-e-g': placeManyLesson({ letters: ['C', 'E', 'G'], index: 9, total: SECTION_1_TOTAL, next: 'copy-c-e-g' }),
  'copy-c-e-g': copyLesson({
    id: 'copy-c-e-g',
    title: '10. Copy C, E, and G',
    cardTitle: 'Copy C, E, and G',
    completeMessage: 'You copied C, E, and G!',
    index: 10,
    pool: ['treble_c', 'treble_e', 'treble_g']
  }),
  'meet-d': meetLesson({ letter: 'D', index: 1, total: SECTION_2_TOTAL, next: 'meet-f' }),
  'meet-f': meetLesson({ letter: 'F', index: 2, total: SECTION_2_TOTAL, next: 'find-d-f' }),
  'find-d-f': findPairLesson({ a: 'D', b: 'F', index: 3, total: SECTION_2_TOTAL, next: 'd-or-f' }),
  'd-or-f': pairOrLesson({ a: 'D', b: 'F', index: 4, total: SECTION_2_TOTAL, next: 'copy-d-f' }),
  'copy-d-f': copyLesson({
    id: 'copy-d-f',
    letter: 'D',
    title: '5. Copy D and F',
    cardTitle: 'Copy D and F',
    completeMessage: 'You copied D and F!',
    index: 5,
    total: SECTION_2_TOTAL,
    pool: ['treble_d', 'treble_f']
  }),
  'copy-c-d-e-f-g': copyLesson({
    id: 'copy-c-d-e-f-g',
    title: '1. Copy C, D, E, F, and G',
    cardTitle: 'Copy C, D, E, F, and G',
    completeMessage: 'You copied C, D, E, F, and G!',
    index: 1,
    total: SECTION_3_TOTAL,
    next: 'find-c-d-e-f-g',
    pool: C_TO_G
  }),
  'find-c-d-e-f-g': findManyLesson({ letters: ['C', 'D', 'E', 'F', 'G'], index: 2, total: SECTION_3_TOTAL, next: 'c-d-e-f-or-g' }),
  'c-d-e-f-or-g': whichManyLesson({ letters: ['C', 'D', 'E', 'F', 'G'], index: 3, total: SECTION_3_TOTAL, next: 'place-c-d-e-f-g' }),
  'place-c-d-e-f-g': placeManyLesson({ letters: ['C', 'D', 'E', 'F', 'G'], index: 4, total: SECTION_3_TOTAL })
};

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
