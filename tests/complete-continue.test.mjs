import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isCompleteContinueClick,
  isCompleteContinueKey
} from '../public/assets/complete-continue.js';

function node(options) {
  var kids = (options && options.kids) || [];
  return {
    contains: function (other) {
      return other === this || kids.indexOf(other) !== -1;
    }
  };
}

test('clicking the complete panel continues after it is ready', () => {
  var panel = node();
  assert.equal(isCompleteContinueClick({ target: panel }, { panel: panel, replay: node(), ready: true }), true);
});

test('clicking the complete panel does nothing until ready', () => {
  var panel = node();
  assert.equal(isCompleteContinueClick({ target: panel }, { panel: panel, replay: node(), ready: false }), false);
});

test('clicking replay does not continue', () => {
  var icon = {};
  var replay = node({ kids: [icon] });
  var panel = node({ kids: [replay, icon] });
  var opts = { panel: panel, replay: replay, ready: true };
  assert.equal(isCompleteContinueClick({ target: replay }, opts), false);
  assert.equal(isCompleteContinueClick({ target: icon }, opts), false);
});

test('clicking outside the panel does not continue', () => {
  var panel = node();
  var outside = node();
  assert.equal(isCompleteContinueClick({ target: outside }, { panel: panel, replay: node(), ready: true }), false);
});

test('a normal key continues after ready, Tab and replay keys do not', () => {
  var replay = node();
  var opts = { replay: replay, ready: true };
  assert.equal(isCompleteContinueKey({ key: 'Enter', target: {} }, opts), true);
  assert.equal(isCompleteContinueKey({ key: 'a', target: {} }, opts), true);
  assert.equal(isCompleteContinueKey({ key: 'Tab', target: {} }, opts), false);
  assert.equal(isCompleteContinueKey({ key: 'Enter', target: replay }, opts), false);
  assert.equal(isCompleteContinueKey({ key: 'Enter', ctrlKey: true, target: {} }, opts), false);
  assert.equal(isCompleteContinueKey({ key: 'Enter', target: {} }, { replay: replay, ready: false }), false);
});
