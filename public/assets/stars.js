export const STAR_COUNT = 3;
export const STAR_FULL = 'assets/Star_Full.png';
export const STAR_EMPTY = 'assets/Star_Empty.png';

export function isUngraded(lesson) {
  var id = lesson && lesson.id ? String(lesson.id) : '';
  if (id.indexOf('meet-') === 0) return true;
  if (lesson && lesson.penalizeStars === false) return true;
  return false;
}

export function starsFromYellows(yellowCount, totalNotes) {
  var yellows = Math.max(0, yellowCount || 0);
  var total = Math.max(1, totalNotes || 1);
  var lost = Math.floor((yellows * STAR_COUNT) / total);
  return Math.max(0, STAR_COUNT - lost);
}

export function lessonStars(lesson, yellowCount, totalNotes) {
  if (isUngraded(lesson)) return STAR_COUNT;
  return starsFromYellows(yellowCount, totalNotes);
}
