export var HAND_LETTERS = ['C', 'D', 'E', 'F', 'G'];

/** Right-hand finger art per white-key letter (C = thumb). */
// Each letter's finger is drawn in orange and split out so it alone can pulse
// (built by .spark-verify/build-long-hand.py):
//   piano-hand-<name>.png              hand outline, minus the finger
//   piano-hand-<name>-finger.png       finger outline
//   piano-hand-<name>-fill.png         hand fill, minus the finger (solid)
//   piano-hand-<name>-finger-fill.png  finger fill (solid)
var FINGER_NAMES = { C: 'thumb', D: 'index', E: 'middle', F: 'ring', G: 'pinky' };
var FINGER_VERSION = 5;

// The solid fills are shown together at this opacity (FILL alpha 90/255 in the
// build script), so overlapping pieces never stack darker.
export var HAND_FILL_OPACITY = 0.353;

// Each finger's base line (where it was cut from the hand), as the line's y at
// the image's left and right edges, in HAND px. Printed as BASE by
// .spark-verify/build-long-hand.py. The moving finger is clipped to above it.
var FINGER_BASE = {
  C: [530.9, 20.8],
  D: [309.7, 251.2],
  E: [182.4, 409.7],
  F: [2.6, 504.8],
  G: [-6.2, 507.6]
};

// CSS clip-path keeping only what's above the finger's base line.
export function fingerClipForLetter(letter) {
  var base = FINGER_BASE[String(letter || '').toUpperCase()];
  if (!base) return 'none';
  var left = (base[0] / HAND.height) * 100;
  var right = (base[1] / HAND.height) * 100;
  return 'polygon(0% -10%, 100% -10%, 100% ' + right + '%, 0% ' + left + '%)';
}

export var HAND_FINGERS = {};
Object.keys(FINGER_NAMES).forEach(function (letter) {
  HAND_FINGERS[letter] = 'assets/piano-hand-' + FINGER_NAMES[letter] + '.png?v=' + FINGER_VERSION;
});

// The three extra layers for a letter's finger, or null for other letters
// (which get the plain hand from fingerSrcForLetter, fill included).
export function fingerLayersForLetter(letter) {
  var name = FINGER_NAMES[String(letter || '').toUpperCase()];
  if (!name) return null;
  var base = 'assets/piano-hand-' + name;
  var v = '.png?v=' + FINGER_VERSION;
  return {
    finger: base + '-finger' + v,
    fill: base + '-fill' + v,
    fingerFill: base + '-finger-fill' + v
  };
}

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

// The finger to press is outlined in orange; other letters get the plain hand.
export function fingerSrcForLetter(letter) {
  var key = String(letter || '').toUpperCase();
  return HAND_FINGERS[key] || 'assets/piano-hand.png?v=5';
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
