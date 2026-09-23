import test from 'node:test';
import assert from 'node:assert/strict';

import { HAND, HAND_LETTERS, layoutHand, mappedTips } from '../public/assets/piano-hand.js';

test('right-hand fingers are thumb through pinky on C D E F G', () => {
  assert.deepEqual(HAND_LETTERS, ['C', 'D', 'E', 'F', 'G']);
  assert.equal(HAND.tips.length, 5);
  for (var i = 1; i < HAND.tips.length; i += 1) {
    assert.ok(HAND.tips[i].x > HAND.tips[i - 1].x);
  }
});

test('layout places each fingertip center on its white-key center', () => {
  var keys = [
    { x: 37, y: 85 },
    { x: 108, y: 85 },
    { x: 179, y: 85 },
    { x: 250, y: 85 },
    { x: 321, y: 85 }
  ];
  var box = layoutHand(HAND, keys);
  var tips = mappedTips(box, HAND.tips);
  var halfKey = 37;

  assert.equal(tips.length, 5);
  assert.ok(Math.abs(tips[0].x - keys[0].x) < 0.5, 'thumb on C');
  assert.ok(Math.abs(tips[4].x - keys[4].x) < 0.5, 'pinky on G');

  tips.forEach(function (tip, i) {
    assert.ok(Math.abs(tip.x - keys[i].x) < halfKey, HAND_LETTERS[i] + ' stays on its key');
    assert.ok(tip.y > 0 && tip.y < 154, HAND_LETTERS[i] + ' sits on the key vertically');
  });

  assert.ok(box.width > 0 && box.height > 0);
});
