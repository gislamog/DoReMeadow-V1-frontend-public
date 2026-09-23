import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WORLD,
  ELLIPSE,
  START,
  SPEED,
  ARRIVE,
  isFloorColor,
  headingRad,
  depthScale,
  clampEllipse,
  createFloorFromRgba
} from '../public/assets/cove-floor.js';

test('world constants match cove-v1', () => {
  assert.deepEqual(WORLD, { w: 1448, h: 1086 });
  assert.deepEqual(ELLIPSE, { cx: 724, cy: 668, rx: 430, ry: 208 });
  assert.deepEqual(START, { x: 724, y: 704 });
  assert.equal(SPEED, 170);
  assert.equal(ARRIVE, 5);
});

test('heading 0 is south (down the painting)', () => {
  assert.equal(headingRad(0, 1), 0);
  assert.ok(Math.abs(headingRad(1, 0) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(Math.abs(headingRad(0, -1)) - Math.PI) < 1e-9);
  assert.ok(Math.abs(headingRad(-1, 0) + Math.PI / 2) < 1e-9);
  assert.equal(headingRad(0, 0), 0);
});

test('depth scale grows toward the front of the cave', () => {
  const top = ELLIPSE.cy - ELLIPSE.ry;
  const bottom = ELLIPSE.cy + ELLIPSE.ry;
  assert.ok(Math.abs(depthScale(top, top, bottom) - 0.76) < 1e-9);
  assert.ok(Math.abs(depthScale(bottom, top, bottom) - 1.08) < 1e-9);
  assert.ok(depthScale((top + bottom) / 2, top, bottom) > 0.9);
  assert.ok(depthScale(top - 40, top, bottom) === 0.76);
});

test('ellipse clamp keeps points inside the sand oval', () => {
  const inside = clampEllipse(724, 668);
  assert.deepEqual(inside, { x: 724, y: 668 });
  const out = clampEllipse(724, 0);
  const dx = (out.x - ELLIPSE.cx) / ELLIPSE.rx;
  const dy = (out.y - ELLIPSE.cy) / ELLIPSE.ry;
  assert.ok(Math.abs(Math.hypot(dx, dy) - 1) < 1e-6);
});

test('orange pixels are floor, purple and green are not', () => {
  assert.equal(isFloorColor(251, 132, 51), true);
  assert.equal(isFloorColor(114, 62, 222), false);
  assert.equal(isFloorColor(125, 236, 107), false);
});

test('mask floor snaps off-sand clicks to nearest orange pixel', () => {
  const w = 8;
  const h = 8;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    data[i * 4] = 114;
    data[i * 4 + 1] = 62;
    data[i * 4 + 2] = 222;
    data[i * 4 + 3] = 255;
  }
  const floorIndex = 3 * w + 4;
  data[floorIndex * 4] = 251;
  data[floorIndex * 4 + 1] = 132;
  data[floorIndex * 4 + 2] = 51;
  const floor = createFloorFromRgba(data, w, h);
  assert.equal(floor.isFloor(4, 3), true);
  assert.equal(floor.isFloor(0, 0), false);
  const snapped = floor.clamp(0, 0);
  assert.deepEqual(snapped, { x: 4, y: 3 });
});
