import test from 'node:test';
import assert from 'node:assert/strict';

import { noteSequence } from '../public/assets/activities/playNote.js';

var PLACE_POOL = ['treble_c', 'treble_e', 'treble_g'];

function consecutivePair(ids) {
  var i;
  for (i = 1; i < ids.length; i += 1) {
    if (ids[i] === ids[i - 1]) return ids[i];
  }
  return null;
}

test('place C/E/G never asks the same letter twice in a row', () => {
  var n;
  for (n = 0; n < 80; n += 1) {
    var ids = noteSequence({
      random: true,
      pool: PLACE_POOL,
      repeats: 6
    });
    assert.equal(ids.length, 6);
    assert.equal(
      consecutivePair(ids),
      null,
      'consecutive repeat in ' + ids.join(',')
    );
  }
});
