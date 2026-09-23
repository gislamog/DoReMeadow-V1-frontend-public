var listeners = [];

export function onNote(handler) {
  listeners.push(handler);
  return function off() {
    listeners = listeners.filter(function (fn) { return fn !== handler; });
  };
}

export function emit(noteId, source) {
  var src = source || 'piano';
  listeners.slice().forEach(function (fn) {
    fn(noteId, src);
  });
}
