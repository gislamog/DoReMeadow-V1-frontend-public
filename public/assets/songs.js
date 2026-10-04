// Songs page: the song list (library + My Songs), filters, and the player /
// song creator, which open in place of the list. nav.js calls boot() when the
// page shows and teardown() when it leaves.

import { SONG_LIBRARY } from './song-library.js?v=1';
import { createSong, loadMySongs, deleteMySong, getFavorites, toggleFavorite } from './song-model.js?v=1';
import { mountSongView } from './song-view.js?v=1';
import { openSongPlayer } from './song-player.js?v=2';
import { openSongEditor } from './song-editor.js?v=1';

var LEVEL_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
var CHIP_FILTER = { All: 'all', Beginner: 'beginner', Intermediate: 'intermediate', Favorites: 'favorites' };

var page = null;        // live state while the page is up

function esc(s) {
  return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}

function allSpecs() {
  return SONG_LIBRARY.concat(loadMySongs());
}

function matches(spec, filters, favorites) {
  var cat = filters.cat;
  if (cat === 'mine' && spec.category !== 'mine') return false;
  if (cat !== 'mine' && spec.category === 'mine' && cat !== 'all' && cat !== 'favorites') return false;
  if (cat === 'favorites' && favorites.indexOf(spec.id) === -1) return false;
  if (cat === 'easy' && spec.level !== 'beginner') return false;
  if (['classics', 'fun', 'holiday', 'practice'].indexOf(cat) !== -1 && spec.category !== cat) return false;
  if (filters.chip === 'favorites' && favorites.indexOf(spec.id) === -1) return false;
  if ((filters.chip === 'beginner' || filters.chip === 'intermediate') && spec.level !== filters.chip) return false;
  if (filters.query && String(spec.title || '').toLowerCase().indexOf(filters.query) === -1) return false;
  return true;
}

function cardHtml(spec, favorites) {
  var fav = favorites.indexOf(spec.id) !== -1;
  var art = spec.art || { emoji: '🎵', tone: 'ode' };
  var mine = spec.category === 'mine';
  return '<article class="song-card' + (spec.comingSoon ? ' is-soon' : '') + '" data-song="' + esc(spec.id) + '">' +
    '<div class="song-art is-' + esc(art.tone || 'ode') + '" aria-hidden="true">' + esc(art.emoji || '🎵') + '</div>' +
    '<div class="song-meta"><h2>' + esc(spec.title || 'Untitled') + '</h2>' +
      '<span class="song-level is-' + esc(spec.level || 'beginner') + '">' + (LEVEL_LABEL[spec.level] || 'Beginner') + '</span>' +
      (spec.comingSoon ? '<span class="song-soon">Coming soon</span>' : '') +
    '</div>' +
    (spec.comingSoon ? '' : '<div class="song-staff song-preview" data-song-preview aria-hidden="true"></div>') +
    '<div class="song-actions">' +
      (spec.comingSoon ? '' :
        '<button type="button" class="song-play" data-song-play aria-label="Play ' + esc(spec.title) + '">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5L8 5.5Z"/></svg></button>') +
      (mine
        ? '<button type="button" class="song-icon-btn" data-song-edit aria-label="Edit ' + esc(spec.title) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/></svg></button>' +
          '<button type="button" class="song-icon-btn" data-song-delete aria-label="Delete ' + esc(spec.title) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3"/></svg></button>'
        : '<button type="button" class="song-fav' + (fav ? ' is-on' : '') + '" data-song-fav aria-pressed="' + fav + '" aria-label="Favorite ' + esc(spec.title) + '">' +
          '<svg viewBox="0 0 24 24" width="22" height="22" fill="' + (fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg></button>') +
    '</div>' +
  '</article>';
}

function renderList() {
  if (!page) return;
  page.previews.forEach(function (v) { v.destroy(); });
  page.previews = [];
  var favorites = getFavorites();
  var specs = allSpecs().filter(function (s) { return matches(s, page.filters, favorites); });
  var html = '';
  if (page.filters.cat === 'mine') {
    html += '<button type="button" class="song-create" data-song-create>' +
      '<span class="song-create-plus" aria-hidden="true">+</span><span>Create a New Song</span></button>';
  }
  html += specs.map(function (s) { return cardHtml(s, favorites); }).join('');
  if (!specs.length && page.filters.cat !== 'mine') html += '<p class="songs-empty">No songs match yet.</p>';
  if (!specs.length && page.filters.cat === 'mine') html += '<p class="songs-empty">Songs you make show up here.</p>';
  page.list.innerHTML = html;
  // Tiny sheet-music preview: the first measures of each playable song.
  Array.prototype.forEach.call(page.list.querySelectorAll('[data-song-preview]'), function (host) {
    var id = host.closest('[data-song]').getAttribute('data-song');
    var spec = findSpec(id);
    try {
      page.previews.push(mountSongView(host, createSong(spec), { compact: true, maxMeasures: 3, gap: 4.6 }));
    } catch (err) { host.remove(); }
  });
}

function findSpec(id) {
  return allSpecs().filter(function (s) { return s.id === id; })[0] || null;
}

// ---- player / editor take over the page ----
function fitStage() {
  if (!page || page.stage.hidden) return;
  var top = page.stage.getBoundingClientRect().top + window.scrollY;
  page.stage.style.height = Math.max(420, window.innerHeight - top - 10) + 'px';
}
function showStage(on) {
  page.root.classList.toggle('is-playing', on);
  page.stage.hidden = !on;
  window.scrollTo(0, 0);
  if (on) fitStage();
}
function closeOverlay() {
  if (page.player) { page.player.close(); page.player = null; }
  if (page.editor) { page.editor.close(); page.editor = null; }
  showStage(false);
}
function openPlayer(id) {
  var spec = findSpec(id);
  if (!spec || spec.comingSoon) return;
  var song;
  try { song = createSong(spec); } catch (err) { window.alert('This song can\'t be played: ' + err.message); return; }
  closeOverlay();
  showStage(true);
  page.player = openSongPlayer(page.stage, song, { onExit: function () { closeOverlay(); renderList(); } });
}
function openEditor(id) {
  closeOverlay();
  showStage(true);
  page.editor = openSongEditor(page.stage, id ? findSpec(id) : null, {
    onCancel: function () { closeOverlay(); renderList(); },
    onSaved: function (spec) { closeOverlay(); setCat('mine'); openPlayer(spec.id); }
  });
}

function setCat(cat) {
  page.filters.cat = cat;
  Array.prototype.forEach.call(page.root.querySelectorAll('[data-cat]'), function (b) {
    b.classList.toggle('is-active', b.getAttribute('data-cat') === cat);
  });
  renderList();
}

function onClick(event) {
  var t = event.target;
  var b;
  if ((b = t.closest('[data-cat]'))) { setCat(b.getAttribute('data-cat')); return; }
  if ((b = t.closest('.songs-chip'))) {
    page.filters.chip = CHIP_FILTER[b.textContent.trim()] || 'all';
    Array.prototype.forEach.call(page.root.querySelectorAll('.songs-chip'), function (c) { c.classList.toggle('is-active', c === b); });
    renderList();
    return;
  }
  if (t.closest('[data-song-create]')) { openEditor(null); return; }
  var card = t.closest('[data-song]');
  if (!card) return;
  var id = card.getAttribute('data-song');
  if (t.closest('[data-song-play]')) { openPlayer(id); return; }
  if (t.closest('[data-song-edit]')) { openEditor(id); return; }
  if (t.closest('[data-song-delete]')) {
    var spec = findSpec(id);
    if (spec && window.confirm('Delete "' + spec.title + '"?')) { deleteMySong(id); renderList(); }
    return;
  }
  if ((b = t.closest('[data-song-fav]'))) { toggleFavorite(id); renderList(); return; }
  // Tapping the card itself plays it too.
  if (!t.closest('button') && !card.classList.contains('is-soon')) openPlayer(id);
}
function onInput(event) {
  if (event.target.matches('.songs-search input')) {
    page.filters.query = event.target.value.trim().toLowerCase();
    renderList();
  }
}

export function boot() {
  teardown();
  var root = document.querySelector('#page-root[data-page="songs"]');
  if (!root) return;
  page = {
    root: root,
    list: root.querySelector('[data-songs-list]'),
    stage: root.querySelector('[data-song-stage]'),
    filters: { cat: 'all', chip: 'all', query: '' },
    previews: [],
    player: null,
    editor: null
  };
  if (!page.list || !page.stage) { page = null; return; }
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  window.addEventListener('resize', fitStage);
  renderList();
}

export function teardown() {
  if (!page) return;
  closeOverlay();
  page.previews.forEach(function (v) { v.destroy(); });
  page.root.removeEventListener('click', onClick);
  page.root.removeEventListener('input', onInput);
  window.removeEventListener('resize', fitStage);
  page = null;
}
