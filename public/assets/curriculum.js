export const LEARN_PATH = '/learn';

export const SECTION_TOTAL = 10;

export const SECTION_LESSONS = [
  ['meet-c', 'meet-e', 'find-c-e', 'c-or-e', 'copy-c-e', 'meet-g', 'find-c-e-g', 'c-e-or-g', 'place-c-e-g', 'copy-c-e-g']
];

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
    sectionTotal: SECTION_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    penalizeStars: false,
    next: options.next || null,
    steps: [
      {
        id: 'find-' + lower,
        title: 'Find ' + letter,
        help: "Let's listen to the note " + letter + ' and find it on the piano.',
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

function findCELesson() {
  var C = 'treble_c';
  var E = 'treble_e';
  return {
    id: 'find-c-e',
    letter: 'C',
    title: '3. Find C and E',
    cardTitle: 'Find C and E',
    completeMessage: 'You found C and E!',
    sectionIndex: 3,
    sectionTotal: SECTION_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: 'c-or-e',
    steps: [
      {
        id: 'find-c-e-1',
        title: 'Find C and E',
        help: 'Find each C and E on the piano.',
        pool: [C, E],
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: true,
        hideLettersFrom: 3
      },
      {
        id: 'find-c-e-2',
        title: 'Play C and E',
        help: 'Play each C and E on the staff.',
        pool: [C, E],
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

function cOrELesson() {
  var C = 'treble_c';
  var E = 'treble_e';
  return {
    id: 'c-or-e',
    letter: 'C',
    title: '4. C or E?',
    cardTitle: 'C or E?',
    completeMessage: 'You told C from E!',
    sectionIndex: 4,
    sectionTotal: SECTION_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: 'copy-c-e',
    steps: [
      {
        id: 'c-or-e-1',
        title: 'C or E?',
        help: 'Which is it, C or E? Play each note.',
        pool: [C, E],
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        showLetters: false
      },
      {
        id: 'c-or-e-2',
        title: 'Play C or E',
        help: 'Play each C or E on the staff.',
        pool: [C, E],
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

function findCEGLesson() {
  var C = 'treble_c';
  var E = 'treble_e';
  var G = 'treble_g';
  return {
    id: 'find-c-e-g',
    letter: 'C',
    title: '7. Find C, E, and G',
    cardTitle: 'Find C, E, and G',
    completeMessage: 'You found C, E, and G!',
    sectionIndex: 7,
    sectionTotal: SECTION_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: 'c-e-or-g',
    steps: [
      {
        id: 'find-c-e-g-1',
        title: 'Find C, E, and G',
        help: 'Find each C, E, and G on the piano.',
        pool: [C, E, G],
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: true,
        showLetters: true
      },
      {
        id: 'find-c-e-g-2',
        title: 'Play C, E, and G',
        help: 'Play each C, E, and G on the staff.',
        pool: [C, E, G],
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

function cEOrGLesson() {
  var C = 'treble_c';
  var E = 'treble_e';
  var G = 'treble_g';
  return {
    id: 'c-e-or-g',
    letter: 'C',
    title: '8. C, E, or G?',
    cardTitle: 'C, E, or G?',
    completeMessage: 'You told C, E, and G apart!',
    sectionIndex: 8,
    sectionTotal: SECTION_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: 'place-c-e-g',
    steps: [
      {
        id: 'c-e-or-g-1',
        title: 'C, E, or G?',
        help: 'Which is it, C, E, or G? Play each note.',
        pool: [C, E, G],
        random: true,
        repeats: 6,
        visible: 6,
        duration: 'quarter',
        hintKey: false,
        hideLettersFrom: 3,
        showKeyLetters: true
      },
      {
        id: 'c-e-or-g-2',
        title: 'Play C, E, or G',
        help: 'Play each C, E, or G on the staff.',
        pool: [C, E, G],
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

function placeCEGLesson() {
  var C = 'treble_c';
  var E = 'treble_e';
  var G = 'treble_g';
  return {
    id: 'place-c-e-g',
    letter: 'C',
    title: '9. Place C, E, and G',
    cardTitle: 'Place C, E, and G',
    completeMessage: 'You placed C, E, and G!',
    sectionIndex: 9,
    sectionTotal: SECTION_TOTAL,
    staff: 'treble',
    piano: 'treble',
    coins: 10,
    next: 'copy-c-e-g',
    steps: [
      {
        id: 'place-c-e-g-1',
        activity: 'place',
        title: 'Place C, E, and G',
        help: 'Use the arrows to move the note, then tap the check.',
        pool: [C, E, G],
        ladder: [C, E, G],
        startNote: C,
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
    letter: 'C',
    title: options.title,
    cardTitle: options.cardTitle,
    completeMessage: options.completeMessage,
    sectionIndex: options.index,
    sectionTotal: SECTION_TOTAL,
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
  'find-c-e': findCELesson(),
  'c-or-e': cOrELesson(),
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
  'find-c-e-g': findCEGLesson(),
  'c-e-or-g': cEOrGLesson(),
  'place-c-e-g': placeCEGLesson(),
  'copy-c-e-g': copyLesson({
    id: 'copy-c-e-g',
    title: '10. Copy C, E, and G',
    cardTitle: 'Copy C, E, and G',
    completeMessage: 'You copied C, E, and G!',
    index: 10,
    pool: ['treble_c', 'treble_e', 'treble_g']
  })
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
