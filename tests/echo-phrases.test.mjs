import test from 'node:test';
import assert from 'node:assert/strict';

import { echoPhrases } from '../public/assets/activities/echoNote.js';
import { LESSONS, SECTION_LESSONS, nextLessonId } from '../public/assets/curriculum.js';

var CE = ['treble_c', 'treble_e'];
var CEG = ['treble_c', 'treble_e', 'treble_g'];

function flatten(phrases) {
  return phrases.reduce(function (all, phrase) {
    return all.concat(phrase);
  }, []);
}

function allSame(ids) {
  return ids.every(function (id) { return id === ids[0]; });
}

test('echo phrases are three 3-note jingles from the pool', () => {
  var phrases = echoPhrases({ pool: CE, repeats: 3, phraseLength: 3 });
  assert.equal(phrases.length, 3);
  phrases.forEach(function (phrase) {
    assert.equal(phrase.length, 3);
    phrase.forEach(function (id) {
      assert.ok(CE.indexOf(id) !== -1, id);
    });
  });
});

test('CE jingles must reuse a note in each 3-key phrase', () => {
  var n;
  for (n = 0; n < 40; n += 1) {
    echoPhrases({ pool: CE, repeats: 3, phraseLength: 3 }).forEach(function (phrase) {
      var unique = {};
      phrase.forEach(function (id) { unique[id] = true; });
      assert.ok(Object.keys(unique).length < 3);
    });
  }
});

test('echo phrases include every pool note and skip all-same jingles', () => {
  var n;
  for (n = 0; n < 40; n += 1) {
    var phrases = echoPhrases({ pool: CEG, repeats: 3, phraseLength: 3 });
    var used = {};
    flatten(phrases).forEach(function (id) { used[id] = true; });
    CEG.forEach(function (id) {
      assert.ok(used[id], 'missing ' + id);
    });
    phrases.forEach(function (phrase) {
      assert.equal(allSame(phrase), false, phrase.join(','));
    });
    assert.notDeepEqual(phrases[0], phrases[1]);
    assert.notDeepEqual(phrases[1], phrases[2]);
  }
});

test('section 1 path inserts CE copy after C or E and CEG copy after Place', () => {
  assert.deepEqual(SECTION_LESSONS[0], [
    'meet-c', 'meet-e', 'find-c-e', 'c-or-e', 'copy-c-e',
    'meet-g', 'find-c-e-g', 'c-e-or-g', 'place-c-e-g', 'copy-c-e-g'
  ]);
  assert.equal(nextLessonId('c-or-e'), 'copy-c-e');
  assert.equal(nextLessonId('copy-c-e'), 'meet-g');
  assert.equal(nextLessonId('place-c-e-g'), 'copy-c-e-g');
  assert.equal(nextLessonId('copy-c-e-g'), null);
  assert.equal(LESSONS['copy-c-e'].sectionIndex, 5);
  assert.equal(LESSONS['meet-g'].sectionIndex, 6);
  assert.equal(LESSONS['place-c-e-g'].sectionIndex, 9);
  assert.equal(LESSONS['copy-c-e-g'].sectionIndex, 10);
  assert.equal(LESSONS['copy-c-e'].steps[0].activity, 'echo');
  assert.equal(LESSONS['copy-c-e-g'].steps[0].activity, 'echo');
});

test('section 2 mirrors the C/E lessons for D and F', () => {
  assert.deepEqual(SECTION_LESSONS[1], ['meet-d', 'meet-f', 'find-d-f', 'd-or-f', 'copy-d-f']);
  SECTION_LESSONS[1].forEach(function (id, i) {
    assert.ok(LESSONS[id], id + ' exists');
    assert.equal(LESSONS[id].sectionIndex, i + 1);
    assert.equal(LESSONS[id].sectionTotal, 5);
  });
  assert.equal(nextLessonId('d-or-f'), 'copy-d-f');
  assert.equal(nextLessonId('copy-d-f'), null);
  assert.deepEqual(LESSONS['find-d-f'].steps[0].pool, ['treble_d', 'treble_f']);
  assert.deepEqual(LESSONS['copy-d-f'].steps[0].pool, ['treble_d', 'treble_f']);
  assert.equal(LESSONS['copy-d-f'].steps[0].activity, 'echo');
  assert.equal(LESSONS['c-or-e'].title, '4. C or E?');
  assert.equal(LESSONS['c-or-e'].sectionTotal, 10);
});

test('section 3 practices C through G with the section 1 lesson styles', () => {
  var CDEFG = ['treble_c', 'treble_d', 'treble_e', 'treble_f', 'treble_g'];
  assert.deepEqual(SECTION_LESSONS[2], ['copy-c-d-e-f-g', 'find-c-d-e-f-g', 'c-d-e-f-or-g', 'place-c-d-e-f-g']);
  SECTION_LESSONS[2].forEach(function (id, i) {
    assert.ok(LESSONS[id], id + ' exists');
    assert.equal(LESSONS[id].sectionIndex, i + 1);
    assert.equal(LESSONS[id].sectionTotal, 4);
  });
  assert.equal(LESSONS['copy-c-d-e-f-g'].steps[0].activity, 'echo');
  assert.deepEqual(LESSONS['copy-c-d-e-f-g'].steps[0].pool, CDEFG);
  LESSONS['find-c-d-e-f-g'].steps.forEach(function (step) {
    assert.equal(step.showLetters, true);
    assert.equal(step.hintKey, true);
  });
  assert.equal(LESSONS['c-d-e-f-or-g'].title, '3. C, D, E, F, or G?');
  LESSONS['c-d-e-f-or-g'].steps.forEach(function (step) {
    assert.equal(step.hideLettersFrom, 3);
    assert.equal(step.visible, 6);
  });
  assert.equal(LESSONS['place-c-d-e-f-g'].steps[0].activity, 'place');
  assert.deepEqual(LESSONS['place-c-d-e-f-g'].steps[0].ladder, CDEFG);
  // Section 1 lessons built by the same helpers keep their old shape.
  assert.equal(LESSONS['c-e-or-g'].title, '8. C, E, or G?');
  assert.equal(LESSONS['c-e-or-g'].completeMessage, 'You told C, E, and G apart!');
  assert.equal(LESSONS['find-c-e-g'].steps[1].help, 'Play each C, E, and G on the staff.');
  assert.deepEqual(LESSONS['place-c-e-g'].steps[0].ladder, ['treble_c', 'treble_e', 'treble_g']);
});
