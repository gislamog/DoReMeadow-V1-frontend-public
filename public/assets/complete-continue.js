function isInside(root, node) {
  if (!root || !node) return false;
  if (root === node) return true;
  if (typeof root.contains === 'function') return root.contains(node);
  return false;
}

function isReady(options) {
  return !options || options.ready !== false;
}

export function isCompleteContinueClick(event, options) {
  if (!isReady(options)) return false;
  var target = event && event.target;
  if (!target) return false;
  var panel = options && options.panel;
  var replay = options && options.replay;
  if (!isInside(panel, target)) return false;
  if (isInside(replay, target)) return false;
  return true;
}

export function isCompleteContinueKey(event, options) {
  if (!isReady(options)) return false;
  if (!event) return false;
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.key === 'Tab' || event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') {
    return false;
  }
  var replay = options && options.replay;
  if (isInside(replay, event.target)) return false;
  return true;
}
