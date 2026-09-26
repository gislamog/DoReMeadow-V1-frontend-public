export var HAND_LETTERS = ['C', 'D', 'E', 'F', 'G'];

/** Right-hand finger art per white-key letter (C = thumb). */
export var HAND_FINGERS = {
  C: 'assets/piano-hand-thumb.png?v=1',
  D: 'assets/piano-hand-index.png?v=1',
  E: 'assets/piano-hand-middle.png?v=1',
  F: 'assets/piano-hand-ring.png?v=1',
  G: 'assets/piano-hand-pinky.png?v=1'
};

export var HAND = {
  src: HAND_FINGERS.C,
  width: 734,
  height: 1488,
  tips: [
    { x: 121.3, y: 164.4 },
    { x: 248.5, y: 34.6 },
    { x: 377.1, y: 60.8 },
    { x: 516.9, y: 123.3 },
    { x: 639.3, y: 184.4 }
  ]
};

export function fingerSrcForLetter(letter) {
  return 'assets/piano-hand.png?v=3';
}

export function layoutHand(hand, keys) {
  var tips = hand.tips;
  var thumb = tips[0];
  var pinky = tips[tips.length - 1];
  var scale = (keys[keys.length - 1].x - keys[0].x) / (pinky.x - thumb.x);
  var left = keys[0].x - thumb.x * scale;
  var tipY = 0;
  var keyY = 0;
  var i;
  for (i = 0; i < tips.length; i += 1) {
    tipY += tips[i].y;
    keyY += keys[i].y;
  }
  tipY /= tips.length;
  keyY /= keys.length;
  var top = keyY - tipY * scale;
  return {
    left: left,
    top: top,
    width: hand.width * scale,
    height: hand.height * scale,
    scale: scale
  };
}

export function mappedTips(box, tips) {
  return tips.map(function (tip) {
    return {
      x: box.left + tip.x * box.scale,
      y: box.top + tip.y * box.scale
    };
  });
}
