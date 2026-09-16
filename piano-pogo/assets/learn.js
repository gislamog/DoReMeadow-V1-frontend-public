(function () {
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
    // Nodes on a new row when their vertical center jumps by roughly half a node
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

  function drawAll() {
    Array.prototype.forEach.call(document.querySelectorAll('.lesson-row'), drawRow);
  }

  var scheduled = false;
  function scheduleDraw() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      drawAll();
    });
  }

  function tiltChecks() {
    Array.prototype.forEach.call(document.querySelectorAll('.check-mark'), function (mark) {
      // Whole badge wobble: roughly -28deg to +18deg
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

  function isSectionComplete(section) {
    var nodes = section.querySelectorAll('.lesson-node');
    if (!nodes.length) return false;
    for (var i = 0; i < nodes.length; i += 1) {
      if (!nodes[i].classList.contains('done')) return false;
    }
    return true;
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

      // Completed sections start collapsed
      setSectionCollapsed(section, isSectionComplete(section));

      chevron.addEventListener('click', function () {
        setSectionCollapsed(section, !section.classList.contains('is-collapsed'));
      });
    });
  }

  function unlockLesson(node) {
    if (!node || !node.classList.contains('locked')) return;
    var badge = node.querySelector('.lock-badge');
    if (!badge || node.classList.contains('is-unlocking')) return;

    node.classList.add('is-unlocking');
    node.classList.remove('locked');

    function finish() {
      if (badge && badge.parentNode) badge.remove();
      node.classList.remove('is-unlocking');
    }

    badge.addEventListener('animationend', function onEnd(event) {
      if (event.target !== badge) return;
      badge.removeEventListener('animationend', onEnd);
      finish();
    });
  }

  window.PianoPogoLearn = window.PianoPogoLearn || {};
  window.PianoPogoLearn.unlockLesson = unlockLesson;

  function boot() {
    pickSectionNotes();
    tiltChecks();
    wireSectionToggles();
    scheduleDraw();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.addEventListener('resize', scheduleDraw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleDraw);
  }

  if (typeof ResizeObserver !== 'undefined') {
    var observer = new ResizeObserver(scheduleDraw);
    Array.prototype.forEach.call(document.querySelectorAll('.lesson-row'), function (row) {
      observer.observe(row);
    });
  }
})();
