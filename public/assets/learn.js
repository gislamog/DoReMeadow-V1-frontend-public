import { loadProgress, markLessonUnlocked, nodeStatus } from './progress.js?v=2';
import { SECTION_LESSONS, lessonPath } from './curriculum.js?v=23';

var PLAYABLE = {};
SECTION_LESSONS.forEach(function (ids) {
  ids.forEach(function (id) { PLAYABLE[id] = lessonPath(id); });
});

function squiggleBetween(a, b, flip) {
  var dx = b.x - a.x;
  var dy = b.y - a.y;
  var len = Math.hypot(dx, dy) || 1;
  var nx = -dy / len;
  var ny = dx / len;
  var amp = Math.min(20, Math.max(10, len * 0.22)) * (flip ? -1 : 1);
  var c1x = a.x + dx * 0.33 + nx * amp;
  var c1y = a.y + dy * 0.33 + ny * amp;
  var c2x = a.x + dx * 0.67 - nx * amp;
  var c2y = a.y + dy * 0.67 - ny * amp;
  return 'C ' + c1x + ' ' + c1y + ', ' + c2x + ' ' + c2y + ', ' + b.x + ' ' + b.y;
}

function drawRow(row) {
  var svg = row.querySelector('.lesson-squiggle');
  var samePath = svg && svg.querySelector('.squiggle-same');
  var wrapPath = svg && svg.querySelector('.squiggle-wrap');
  if (!svg || !samePath || !wrapPath) return;

  var circles = Array.prototype.slice.call(row.querySelectorAll('.node-circle'));
  if (circles.length < 2) {
    samePath.setAttribute('d', '');
    wrapPath.setAttribute('d', '');
    return;
  }

  var rowBox = row.getBoundingClientRect();
  var w = Math.max(1, Math.round(row.clientWidth));
  var h = Math.max(1, Math.round(row.clientHeight));
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));

  var points = circles.map(function (circle) {
    var box = circle.getBoundingClientRect();
    return {
      x: box.left + box.width / 2 - rowBox.left,
      y: box.top + box.height / 2 - rowBox.top
    };
  });

  var sameD = '';
  var wrapD = '';
  var wrapThreshold = 40;

  for (var i = 1; i < points.length; i += 1) {
    var a = points[i - 1];
    var b = points[i];
    var isWrap = Math.abs(b.y - a.y) > wrapThreshold;
    var segment = 'M ' + a.x + ' ' + a.y + ' ' + squiggleBetween(a, b, i % 2 === 0);
    if (isWrap) wrapD += segment + ' ';
    else sameD += segment + ' ';
  }

  samePath.setAttribute('d', sameD.trim());
  wrapPath.setAttribute('d', wrapD.trim());
}

function applyDashTexture() {
  var filterUrl = 'url("' + location.pathname + location.search + '#dash-paper")';
  Array.prototype.forEach.call(document.querySelectorAll('.lesson-squiggle path'), function (path) {
    path.setAttribute('filter', filterUrl);
  });
}

var scheduled = false;
function scheduleDraw() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(function () {
    scheduled = false;
    Array.prototype.forEach.call(document.querySelectorAll('.lesson-row'), drawRow);
  });
}

function tiltChecks() {
  Array.prototype.forEach.call(document.querySelectorAll('.check-mark'), function (mark) {
    var deg = (Math.random() * 46 - 28).toFixed(1);
    mark.style.setProperty('--check-rot', deg + 'deg');
  });
}

function pickSectionNotes() {
  var glyphs = ['♪', '♫', '♩', '♬', '𝄞', '♭', '♯'];
  var colors = ['n-teal', 'n-lime', 'n-sky', 'n-blue', 'n-lilac', 'n-violet', 'n-coral', 'n-gold'];
  var usedGlyph = {};
  var usedColor = {};
  Array.prototype.forEach.call(document.querySelectorAll('.section-notes .big-note'), function (note) {
    var glyph;
    var color;
    var tries = 0;
    do {
      glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
      tries += 1;
    } while (usedGlyph[glyph] && tries < 20);
    tries = 0;
    do {
      color = colors[Math.floor(Math.random() * colors.length)];
      tries += 1;
    } while (usedColor[color] && tries < 20);
    usedGlyph[glyph] = true;
    usedColor[color] = true;
    note.textContent = glyph;
    note.className = 'big-note ' + color;
  });
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function assignLessonIds() {
  var sections = document.querySelectorAll('.lesson-section');
  Array.prototype.forEach.call(sections, function (section, sectionIndex) {
    var nodes = section.querySelectorAll('.lesson-node');
    Array.prototype.forEach.call(nodes, function (node, nodeIndex) {
      if (node.getAttribute('data-lesson')) return;
      var sectionIds = SECTION_LESSONS[sectionIndex];
      if (sectionIds && sectionIds[nodeIndex]) {
        node.setAttribute('data-lesson', sectionIds[nodeIndex]);
        return;
      }
      var label = node.querySelector('.node-label');
      node.setAttribute('data-lesson', 's' + (sectionIndex + 1) + '-' + slugify(label && label.textContent));
    });
  });
}

function orderedLessonIds() {
  return Array.prototype.map.call(document.querySelectorAll('.lesson-node'), function (node) {
    return node.getAttribute('data-lesson');
  }).filter(Boolean);
}

function circleOf(node) {
  return node.querySelector('.node-circle');
}

function ensureLock(node) {
  var circle = circleOf(node);
  if (!circle || circle.querySelector('.lock-badge')) return;
  var badge = document.createElement('span');
  badge.className = 'lock-badge';
  badge.setAttribute('aria-hidden', 'true');
  circle.appendChild(badge);
}

function removeLock(node) {
  var badge = node.querySelector('.lock-badge');
  if (badge) badge.remove();
}

function ensureCheck(node) {
  var circle = circleOf(node);
  if (!circle || circle.querySelector('.check-mark')) return;
  var mark = document.createElement('span');
  mark.className = 'check-mark';
  mark.setAttribute('aria-hidden', 'true');
  circle.appendChild(mark);
}

function removeCheck(node) {
  var mark = node.querySelector('.check-mark');
  if (mark) mark.remove();
}

// Unlocked lessons that haven't been completed show 0/3 (empty) stars.
function ensureStars(node, earned) {
  var stars = node.querySelector('.node-stars');
  if (!stars) {
    stars = document.createElement('span');
    stars.className = 'node-stars';
    stars.setAttribute('aria-hidden', 'true');
    stars.innerHTML = '<span class="star"></span><span class="star"></span><span class="star"></span>';
    var label = node.querySelector('.node-label');
    node.insertBefore(stars, label);
  }
  Array.prototype.forEach.call(stars.querySelectorAll('.star'), function (star, i) {
    star.classList.toggle('is-empty', i >= earned);
  });
}

function removeStars(node) {
  var stars = node.querySelector('.node-stars');
  if (stars) stars.remove();
}

function ensureCurrentTag(node) {
  if (node.querySelector('.current-tag')) return;
  var tag = document.createElement('span');
  tag.className = 'current-tag';
  tag.textContent = 'Current Lesson';
  node.appendChild(tag);
}

function removeCurrentTag(node) {
  var tag = node.querySelector('.current-tag');
  if (tag) tag.remove();
}

function lessonHref(id, node) {
  return PLAYABLE[id] || node.getAttribute('data-href') || '';
}

function applyNodeState(node, status) {
  if (node.classList.contains('is-unlocking')) return;
  var id = node.getAttribute('data-lesson');
  node.classList.remove('locked', 'current', 'open', 'done');
  node.classList.add(status);
  node.setAttribute('data-state', status);

  if (status === 'locked') {
    ensureLock(node);
    removeCheck(node);
    removeStars(node);
    removeCurrentTag(node);
  } else if (status === 'current') {
    removeLock(node);
    removeCheck(node);
    ensureStars(node, 0);
    ensureCurrentTag(node);
  } else if (status === 'open') {
    removeLock(node);
    removeCheck(node);
    ensureStars(node, 0);
    removeCurrentTag(node);
  } else if (status === 'done') {
    removeLock(node);
    ensureCheck(node);
    ensureStars(node, 3);
    removeCurrentTag(node);
  }

  var href = lessonHref(id, node);
  if (href && status !== 'locked') {
    if (node.tagName === 'A') node.setAttribute('href', href);
    else node.setAttribute('data-href', href);
  }
}

function updateSectionProgress(section) {
  var nodes = section.querySelectorAll('.lesson-node');
  var total = nodes.length;
  var done = 0;
  Array.prototype.forEach.call(nodes, function (node) {
    if (node.classList.contains('done')) done += 1;
  });
  var fill = section.querySelector('.progress-fill');
  var label = section.querySelector('.progress-label');
  if (fill) fill.style.width = (total ? (done / total) * 100 : 0) + '%';
  // " complete" is its own span so phones can show just "3 / 10" (learn.css).
  if (label) label.innerHTML = done + ' / ' + total + '<span class="progress-word"> complete</span>';
}

function applyAllStates() {
  var progress = loadProgress();
  var ordered = orderedLessonIds();
  Array.prototype.forEach.call(document.querySelectorAll('.lesson-node'), function (node) {
    applyNodeState(node, nodeStatus(node.getAttribute('data-lesson'), ordered, progress));
  });
  Array.prototype.forEach.call(document.querySelectorAll('.lesson-section'), updateSectionProgress);
  tiltChecks();
  scheduleDraw();
}

function isSectionComplete(section) {
  var nodes = section.querySelectorAll('.lesson-node');
  if (!nodes.length) return false;
  for (var i = 0; i < nodes.length; i += 1) {
    if (!nodes[i].classList.contains('done')) return false;
  }
  return true;
}

function sectionHasStarted(section) {
  var nodes = section.querySelectorAll('.lesson-node');
  for (var i = 0; i < nodes.length; i += 1) {
    if (!nodes[i].classList.contains('locked')) return true;
  }
  return false;
}

function shouldCollapseSection(section) {
  if (isSectionComplete(section)) return true;
  return !sectionHasStarted(section);
}

function setSectionCollapsed(section, collapsed) {
  var chevron = section.querySelector('.progress-chevron');
  section.classList.toggle('is-collapsed', collapsed);
  if (chevron) {
    chevron.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    chevron.setAttribute(
      'aria-label',
      collapsed ? 'Expand section lessons' : 'Collapse section lessons'
    );
  }
  if (!collapsed) scheduleDraw();
}

function wireSectionToggles() {
  Array.prototype.forEach.call(document.querySelectorAll('.lesson-section'), function (section) {
    var chevron = section.querySelector('.progress-chevron');
    if (!chevron) return;
    setSectionCollapsed(section, shouldCollapseSection(section));
    chevron.addEventListener('click', function () {
      setSectionCollapsed(section, !section.classList.contains('is-collapsed'));
    });
  });
}

var unlockTarget = null;
var unlockTimer = 0;

function modalEls() {
  return {
    root: document.querySelector('[data-unlock-modal]'),
    confirm: document.querySelector('[data-unlock-confirm]')
  };
}

function closeUnlockModal() {
  var modal = modalEls().root;
  if (!modal) return;
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
  unlockTarget = null;
}

function openUnlockModal(node) {
  var modal = modalEls().root;
  if (!modal) return;
  unlockTarget = node;
  modal.hidden = false;
  modal.removeAttribute('aria-hidden');
  var confirm = modalEls().confirm;
  if (confirm) confirm.focus();
}

function animateUnlock(node, done) {
  var badge = node.querySelector('.lock-badge');
  if (!badge) {
    if (done) done();
    return;
  }
  node.classList.add('is-unlocking', 'open');
  node.classList.remove('locked');
  var finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    if (unlockTimer) {
      window.clearTimeout(unlockTimer);
      unlockTimer = 0;
    }
    if (badge.parentNode) badge.remove();
    node.classList.remove('is-unlocking');
    if (done) done();
  }
  badge.addEventListener('animationend', function onEnd(event) {
    if (event.target !== badge) return;
    badge.removeEventListener('animationend', onEnd);
    finish();
  });
  unlockTimer = window.setTimeout(finish, 1400);
}

function confirmUnlock() {
  var node = unlockTarget;
  closeUnlockModal();
  if (!node) return;
  var id = node.getAttribute('data-lesson');
  markLessonUnlocked(id);
  // Clickable right away; the lock animation is just decoration.
  node.setAttribute('data-state', 'open');
  animateUnlock(node, applyAllStates);
}

function nodeClicked(event) {
  var node = event.currentTarget;
  var status = node.getAttribute('data-state') || 'locked';
  if (status === 'locked') {
    event.preventDefault();
    openUnlockModal(node);
    return;
  }
  var id = node.getAttribute('data-lesson');
  var href = lessonHref(id, node);
  if (!href) {
    event.preventDefault();
    return;
  }
  if (node.tagName !== 'A') {
    event.preventDefault();
    if (typeof window.pogoNavigate === 'function') window.pogoNavigate(href);
    else window.location.href = href;
  }
}

function wireNodes() {
  Array.prototype.forEach.call(document.querySelectorAll('.lesson-node'), function (node) {
    if (node.dataset.wired === '1') return;
    node.dataset.wired = '1';
    node.addEventListener('click', nodeClicked);
    if (node.tagName !== 'A' && node.tagName !== 'BUTTON') {
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          node.click();
        }
      });
    }
  });
}

function wireUnlockModal() {
  var modal = modalEls().root;
  if (!modal) return;
  Array.prototype.forEach.call(modal.querySelectorAll('[data-unlock-dismiss]'), function (el) {
    el.addEventListener('click', closeUnlockModal);
  });
  var confirm = modalEls().confirm;
  if (confirm) confirm.addEventListener('click', confirmUnlock);
}

var rowObserver = null;
var globalsBound = false;

function bindGlobals() {
  if (globalsBound) return;
  globalsBound = true;
  window.addEventListener('resize', scheduleDraw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleDraw);
  }
  document.addEventListener('keydown', function (event) {
    var modal = modalEls().root;
    if (event.key === 'Escape' && modal && !modal.hidden) closeUnlockModal();
  });
}

var AUTO_SCROLL_AFTER_SECTIONS = 2;

function scrollToCurrentLesson() {
  var current = document.querySelector('.lesson-node.current');
  if (!current) return;
  var section = current.closest('.lesson-section');
  if (section) setSectionCollapsed(section, false);
  var sections = document.querySelectorAll('.lesson-section');
  var index = section ? Array.prototype.indexOf.call(sections, section) : -1;
  if (index < AUTO_SCROLL_AFTER_SECTIONS) return;
  var target = section || current;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      target.scrollIntoView({
        block: 'start',
        inline: 'nearest',
        behavior: reduce ? 'auto' : 'smooth'
      });
    });
  });
}

export function boot() {
  assignLessonIds();
  applyAllStates();
  pickSectionNotes();
  wireSectionToggles();
  wireNodes();
  wireUnlockModal();
  applyDashTexture();
  scheduleDraw();
  bindGlobals();
  if (rowObserver) rowObserver.disconnect();
  if (typeof ResizeObserver !== 'undefined') {
    rowObserver = new ResizeObserver(scheduleDraw);
    Array.prototype.forEach.call(document.querySelectorAll('.lesson-row'), function (row) {
      rowObserver.observe(row);
    });
  }
  scrollToCurrentLesson();
}
