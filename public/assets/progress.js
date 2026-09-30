var KEY = 'piano-pogo-progress-v1';

function emptyState() {
  return { completed: [], unlocked: [], introsSeen: [], bestScores: {} };
}

function cleanScores(scores) {
  var out = {};
  if (!scores || typeof scores !== 'object') return out;
  Object.keys(scores).forEach(function (id) {
    var n = Number(scores[id]);
    if (isFinite(n) && n > 0) out[id] = Math.floor(n);
  });
  return out;
}

export function loadProgress() {
  try {
    var data = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (!data || typeof data !== 'object') return emptyState();
    return {
      completed: Array.isArray(data.completed) ? data.completed.slice() : [],
      unlocked: Array.isArray(data.unlocked) ? data.unlocked.slice() : [],
      introsSeen: Array.isArray(data.introsSeen) ? data.introsSeen.slice() : [],
      bestScores: cleanScores(data.bestScores)
    };
  } catch (err) {
    return emptyState();
  }
}

function saveProgress(state) {
  window.localStorage.setItem(KEY, JSON.stringify({
    completed: state.completed,
    unlocked: state.unlocked,
    introsSeen: state.introsSeen,
    bestScores: state.bestScores || {}
  }));
}

// Games: best score per game id (e.g. 'seal-chase').
export function getBestScore(gameId) {
  return loadProgress().bestScores[gameId] || 0;
}

// Saves score if it beats the best; returns true when it's a new best.
export function recordScore(gameId, score) {
  var state = loadProgress();
  if (!(score > (state.bestScores[gameId] || 0))) return false;
  state.bestScores[gameId] = Math.floor(score);
  saveProgress(state);
  return true;
}

function addId(list, id) {
  if (!id || list.indexOf(id) !== -1) return list;
  list.push(id);
  return list;
}

export function markLessonComplete(id) {
  var state = loadProgress();
  addId(state.completed, id);
  saveProgress(state);
  return state;
}

export function markLessonUnlocked(id) {
  var state = loadProgress();
  addId(state.unlocked, id);
  saveProgress(state);
  return state;
}

export function hasSeenIntro(id) {
  var state = loadProgress();
  return state.introsSeen.indexOf(id) !== -1;
}

export function markIntroSeen(id) {
  var state = loadProgress();
  addId(state.introsSeen, id);
  saveProgress(state);
  return state;
}

export function currentLessonId(orderedIds, completed) {
  var ids = orderedIds || [];
  var done = completed || [];
  for (var i = 0; i < ids.length; i += 1) {
    if (done.indexOf(ids[i]) === -1) return ids[i];
  }
  return null;
}

export function nodeStatus(id, orderedIds, progress) {
  if (!id) return 'locked';
  var state = progress || loadProgress();
  if (state.completed.indexOf(id) !== -1) return 'done';
  if (currentLessonId(orderedIds, state.completed) === id) return 'current';
  if (state.unlocked.indexOf(id) !== -1) return 'open';
  return 'locked';
}
