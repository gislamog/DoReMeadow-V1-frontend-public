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
