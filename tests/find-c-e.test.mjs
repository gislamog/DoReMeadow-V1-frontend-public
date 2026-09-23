import test from 'node:test';
import assert from 'node:assert/strict';

import { LESSONS } from '../public/assets/curriculum.js';
import { noteSequence } from '../public/assets/activities/playNote.js';
import { showLetterAt } from '../public/assets/staff.js';

var CE = ['treble_c', 'treble_e'];

function hasEvery(ids, pool) {
  return pool.every(function (id) {
    return ids.indexOf(id) !== -1;
  });
}

test('Find C and E hides letters after the first three notes', () => {
  LESSONS['find-c-e'].steps.forEach(function (step) {
    assert.equal(step.hideLettersFrom, 3);
    assert.equal(step.groupSize, 3);
  });
});

test('Find C and E sequences put C and E in both halves', () => {
  var n;
  for (n = 0; n < 80; n += 1) {
    var ids = noteSequence({
      random: true,
      pool: CE,
      repeats: 6,
      groupSize: 3
    });
    assert.equal(ids.length, 6);
    assert.equal(hasEvery(ids.slice(0, 3), CE), true, ids.slice(0, 3).join(','));
    assert.equal(hasEvery(ids.slice(3, 6), CE), true, ids.slice(3, 6).join(','));
  }
});

test('staff letters hide from hideLettersFrom onward', () => {
  var state = { hideLettersFrom: 3 };
  assert.equal(showLetterAt(state, 0), true);
  assert.equal(showLetterAt(state, 2), true);
  assert.equal(showLetterAt(state, 3), false);
  assert.equal(showLetterAt(state, 5), false);
});
