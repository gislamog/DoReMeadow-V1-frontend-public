(function () {
  var ROUTES = {
    learn: '/learn',
    games: '/games',
    songs: '/songs',
    store: '/store',
    home: '/home',
    settings: '/settings'
  };

  var navigating = false;
  var mainNavHtml = '';
  var lessonMod = null;
  var coveMod = null;
  var gameMod = null;
  var songsMod = null;

  function pageKeyFromPath(pathname) {
    var path = String(pathname || '').replace(/\/+$/, '').replace(/\.html$/, '');
    var keys = Object.keys(ROUTES);
    for (var i = 0; i < keys.length; i += 1) {
      if (path === ROUTES[keys[i]] || path.endsWith('/' + keys[i])) return keys[i];
    }
    return null;
  }

  function lessonIdFromPath(pathname) {
    var path = String(pathname || '').replace(/\/+$/, '');
    var parts = path.split('/').filter(Boolean);
    var learnIdx = parts.lastIndexOf('learn');
    if (learnIdx >= 0 && parts[learnIdx + 1]) {
      var after = parts[learnIdx + 1];
      if (after && after !== 'lesson' && after.indexOf('.html') === -1) {
        try { return decodeURIComponent(after); } catch (err) { return after; }
      }
    }
    return null;
  }

  // /play/<game-id> -> game.html (see nginx.conf)
  function gameIdFromPath(pathname) {
    var parts = String(pathname || '').replace(/\/+$/, '').split('/').filter(Boolean);
    var playIdx = parts.lastIndexOf('play');
    var after = playIdx >= 0 ? parts[playIdx + 1] : null;
    if (!after || after.indexOf('.html') !== -1) return null;
    try { return decodeURIComponent(after); } catch (err) { return after; }
  }

  function destFromPath(pathname) {
    var gameId = gameIdFromPath(pathname);
    if (gameId) return { kind: 'game', key: 'games', id: gameId };
    var lessonId = lessonIdFromPath(pathname);
    if (lessonId) return { kind: 'lesson', key: 'learn', id: lessonId };
    var key = pageKeyFromPath(pathname);
    if (key) return { kind: 'page', key: key };
    return null;
  }

  function setActive(mount, key) {
    mount.setAttribute('data-active', key || '');
    var links = mount.querySelectorAll('.main-nav a[data-nav], .account-nav a[data-nav]');
    Array.prototype.forEach.call(links, function (link) {
      var on = link.getAttribute('data-nav') === key;
      link.classList.toggle('active', on);
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  // The logo goes back to the Games list while a game is open, and to Learn everywhere else.
  function setBrandTarget(mount, dest) {
    var brand = mount.querySelector('.brand');
    if (!brand) return;
    var inGame = dest && dest.kind === 'game';
    brand.setAttribute('href', inGame ? '/games' : '/learn');
    brand.setAttribute('data-nav', inGame ? 'games' : 'learn');
  }

  function ensureStyles(doc, pageHref) {
    var baseNode = doc.querySelector('base');
    var baseHref = pageHref;
    if (baseNode && baseNode.getAttribute('href')) {
      baseHref = new URL(baseNode.getAttribute('href'), pageHref).href;
    }
    Array.prototype.forEach.call(doc.querySelectorAll('link[rel="stylesheet"]'), function (node) {
      var href = node.getAttribute('href');
      if (!href) return;
      var abs = new URL(href, baseHref).href;
      var exists = Array.prototype.some.call(document.querySelectorAll('link[rel="stylesheet"]'), function (link) {
        return link.href === abs || link.getAttribute('href') === href;
      });
      if (exists) return;
      var next = document.createElement('link');
      next.rel = 'stylesheet';
      next.href = abs;
      document.head.appendChild(next);
    });
  }

  function restoreMainNav(mount) {
    var nav = mount.querySelector('.main-nav');
    if (!nav || !mainNavHtml) return;
    nav.classList.remove('is-lesson');
    nav.setAttribute('aria-label', 'Main navigation');
    nav.innerHTML = mainNavHtml;
    ensureMenuSettings(mount);
  }

  // Settings lives in the hamburger menu on small screens (the top-bar gear is hidden there by CSS).
  function ensureMenuSettings(mount) {
    var nav = mount.querySelector('.main-nav');
    if (!nav || nav.classList.contains('is-lesson') || nav.querySelector('.menu-settings')) return;
    var link = document.createElement('a');
    link.className = 'menu-settings';
    link.href = '/settings';
    link.innerHTML =
      '<span class="nav-icon" aria-hidden="true"><img src="/assets/Settings.png" alt="" width="22" height="22"></span>' +
      '<span class="nav-label">Settings</span>';
    nav.appendChild(link);
  }

  function activatePage(dest) {
    if (gameMod && typeof gameMod.teardown === 'function') gameMod.teardown();
    if (songsMod && typeof songsMod.teardown === 'function') songsMod.teardown();
    if (coveMod && typeof coveMod.teardown === 'function' && (!dest || dest.key !== 'home')) {
      coveMod.teardown();
      coveMod = null;
    }
    if (dest && dest.kind === 'lesson') {
      import('./lesson.js?v=103').then(function (mod) {
        lessonMod = mod;
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
      return;
    }
    if (lessonMod && typeof lessonMod.teardown === 'function') lessonMod.teardown();
    if (dest && dest.kind === 'game') {
      import('./game.js?v=56').then(function (mod) {
        gameMod = mod;
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
      return;
    }
    if (dest && dest.key === 'learn') {
      import('./learn.js?v=31').then(function (mod) {
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
    }
    if (dest && dest.key === 'songs') {
      import('./songs.js?v=2').then(function (mod) {
        songsMod = mod;
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
    }
    if (dest && dest.key === 'games') {
      import('./games.js?v=7').then(function (mod) {
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
    }
    if (dest && dest.key === 'home') {
      import('./cove.js?v=3').then(function (mod) {
        coveMod = mod;
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
    }
  }

  function ensureNavSky(mount) {
    if (!mount || mount.querySelector('.nav-sky')) return;
    var sky = document.createElement('div');
    sky.className = 'nav-sky';
    sky.setAttribute('aria-hidden', 'true');
    mount.insertBefore(sky, mount.firstChild);
  }

  function hoistNav(mount) {
    if (!mount || mount.parentElement === document.body) return;
    document.body.appendChild(mount);
  }

  function ensureSettingsPanel() {
    var existing = document.querySelector('.settings-drawer');
    if (existing) return existing;
    var panel = document.createElement('aside');
    panel.className = 'settings-drawer';
    panel.setAttribute('aria-label', 'Settings');
    panel.setAttribute('aria-hidden', 'true');
    var iconPaths = {
      gear: '<path d="M10 2.8h4l.6 2.2a7.4 7.4 0 0 1 1.5.9l2.1-.8 2 3.5-1.6 1.6a7.4 7.4 0 0 1 0 1.8l1.6 1.6-2 3.5-2.1-.8a7.4 7.4 0 0 1-1.5.9L14 19h-4l-.6-2.2a7.4 7.4 0 0 1-1.5-.9l-2.1.8-2-3.5 1.6-1.6a7.4 7.4 0 0 1 0-1.8L3.8 8.2l2-3.5 2.1.8a7.4 7.4 0 0 1 1.5-.9L10 2.8Z"/><circle cx="12" cy="11.1" r="2.7"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
      piano: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8h3V5M13 5v8h3V5M9.5 13v6M14.5 13v6"/>',
      speaker: '<path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path d="M16 9a5 5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12"/>',
      volumeLow: '<path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path d="M16 9a5 5 0 0 1 0 6"/>',
      volumeMute: '<path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path class="settings-mute-x" d="m15.5 9.5 5 5m0-5-5 5" stroke="#e5484d" stroke-width="2.4"/>',
      volumeHigh: '<path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path d="M16 9a5 5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12"/>',
      bulb: '<path d="M9 18h6m-5 3h4m-4.6-6.2A6 6 0 1 1 14.6 15.8c-.7.6-1.1 1.3-1.1 2.2h-3c0-.9-.4-1.6-1.1-2.2Z"/><path d="M12 2v1M4.9 4.9l.7.7m12.8-.7-.7.7M3 12h1m16 0h1"/>',
      chat: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-5.2A7.5 7.5 0 1 1 20 11.5Z"/><circle cx="8" cy="11.5" r=".7"/><circle cx="12" cy="11.5" r=".7"/><circle cx="16" cy="11.5" r=".7"/>',
      gamepad: '<path d="M7 7h10a5 5 0 0 1 4.9 6l-.5 2.5a2.7 2.7 0 0 1-4.6 1.3l-1.3-1.4h-7l-1.3 1.4a2.7 2.7 0 0 1-4.6-1.3L2.1 13A5 5 0 0 1 7 7Z"/><path d="M7 10v4m-2-2h4m7-1h.1m2 2h.1"/>',
      phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M10 5h4m-2 13.5h.1"/>',
      laptop: '<rect x="5" y="4" width="14" height="11" rx="1.5"/><path d="M3 18.5h18l-1.5 2h-15L3 18.5Z"/>'
    };
    function icon(name) {
      return '<svg class="settings-svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + iconPaths[name] + '</svg>';
    }
    function volumeRow(kind, title, description, value) {
      var label = kind === 'piano' ? 'Piano notes' : 'Spoken letter audio';
      return '<div class="settings-volume-row">' +
        '<span class="settings-volume-copy"><strong>' + title + '</strong><small>' + description + '</small></span>' +
        '<button class="settings-volume-toggle" type="button" data-volume-toggle="' + kind + '" aria-label="Mute ' + label + '" title="Mute ' + label + '">' + icon('volumeHigh') + '</button>' +
        '<input class="settings-volume-range" type="range" min="0" max="100" value="' + value + '" data-volume="' + kind + '" aria-label="' + label + ' volume">' +
        '<input class="settings-volume-number" type="number" min="0" max="100" step="1" value="' + value + '" data-volume-number="' + kind + '" aria-label="' + label + ' volume from 0 to 100">' +
      '</div>';
    }
    function mappingBoard(hand, title) {
      var notes = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
      var keys = notes.map(function (letter) {
        var noteId = hand + '_' + letter;
        return '<button class="key-mapping-key" type="button" data-map-note="' + noteId + '" aria-label="Assign ' + title + ' ' + letter.toUpperCase() + '"><span class="key-mapping-cap" data-map-label>—</span><span class="key-mapping-note">' + letter.toUpperCase() + '</span></button>';
      }).join('');
      return '<section class="keyboard-config-hand"><h3>' + title + '</h3>' +
        '<div class="key-mapping-board">' +
          '<div class="key-mapping-black-keys" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' + keys +
        '</div>' +
      '</section>';
    }
    panel.innerHTML =
      '<div class="settings-drawer-backdrop" data-settings-close></div>' +
      '<div class="settings-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="settings-drawer-title">' +
        '<button class="settings-drawer-close" type="button" aria-label="Close settings" data-settings-close>' + icon('close') + '</button>' +
        '<div class="settings-drawer-heading"><span class="settings-drawer-gear">' + icon('gear') + '</span><h2 id="settings-drawer-title">Settings</h2></div>' +
        '<section class="settings-group settings-sound-group"><h3><span class="settings-section-icon">' + icon('music') + '</span> Sound</h3>' +
          '<div class="settings-card settings-sound-card">' +
            volumeRow('piano', 'Onscreen piano notes', 'Turn all the way down when you play on a real piano.', 80) +
          '</div>' +
          '<div class="settings-card settings-sound-card">' +
            volumeRow('voice', 'Spoken letter audio', 'Hear the note spoken.', 55) +
            '<p class="settings-note"><span>' + icon('bulb') + '</span> Spoken letter volume is available when Say the letter out loud is on.</p>' +
          '</div>' +
        '</section>' +
        '<section class="settings-group settings-help-group"><h3><span class="settings-section-icon">' + icon('bulb') + '</span> Help Me Learn</h3>' +
          '<div class="settings-card settings-help-card">' +
            '<button class="settings-choice" type="button" data-setting="sayLetter"><span class="settings-help-icon">' + icon('chat') + '</span><span class="settings-choice-copy"><strong>Say the letter out loud</strong><small>Speak the note during lessons, games, and songs.</small></span><span class="settings-switch" aria-hidden="true"></span></button>' +
            '<div class="settings-voice-row">' +
              '<label class="settings-choice-copy" for="settings-voice-select"><strong>Voice</strong><small>Voices come from this device.</small></label>' +
              '<select class="settings-voice-select" id="settings-voice-select" data-voice-select><option value="">Automatic</option></select>' +
            '</div>' +
            '<p class="settings-note"><span>' + icon('bulb') + '</span> Turn this on to hear the note during lessons.</p>' +
          '</div>' +
        '</section>' +
        '<section class="settings-group settings-input-group"><h3><span class="settings-section-icon">' + icon('gamepad') + '</span> Choose your input</h3>' +
          '<div class="settings-input-list" role="group" aria-label="Choose your input">' +
            '<button class="settings-input" type="button" data-input="touch" aria-pressed="false"><span class="settings-radio" aria-hidden="true"></span><span class="settings-input-icon">' + icon('phone') + '</span><span class="settings-input-copy"><strong>Touchscreen</strong><small>Tap the on-screen piano keys.</small></span></button>' +
            '<div class="settings-input settings-input-row"><button class="settings-input-choice" type="button" data-input="computer" aria-pressed="false"><span class="settings-radio" aria-hidden="true"></span><span class="settings-input-icon">' + icon('laptop') + '</span><span class="settings-input-copy"><strong>Computer keyboard</strong><small>Use your computer keyboard.</small></span></button><button class="settings-configure" type="button" data-keyboard-config-open>' + icon('gear') + '<span>Configure</span></button></div>' +
            '<button class="settings-input" type="button" data-input="piano" aria-pressed="false"><span class="settings-radio" aria-hidden="true"></span><span class="settings-input-icon">' + icon('piano') + '</span><span class="settings-input-copy"><strong>Piano keyboard</strong><small>Use a connected piano keyboard.</small></span></button>' +
          '</div>' +
          '<div class="settings-midi-card">' +
            '<div class="settings-midi-status"><span class="settings-midi-dot" aria-hidden="true"></span><span data-midi-status aria-live="polite">No piano connected</span><span class="settings-midi-badge" data-midi-connection hidden>MIDI</span></div>' +
            '<button class="settings-midi-detect" type="button" data-midi-detect>Detect piano</button>' +
            '<p class="settings-midi-help">Connect with USB or Bluetooth MIDI.</p>' +
          '</div>' +
        '</section>' +
      '</div>';
    panel.insertAdjacentHTML('beforeend',
      '<div class="keyboard-config-overlay" data-keyboard-config aria-hidden="true">' +
        '<div class="keyboard-config-backdrop" data-keyboard-config-close></div>' +
        '<section class="keyboard-config-dialog" role="dialog" aria-modal="true" aria-labelledby="keyboard-config-title">' +
          '<header class="keyboard-config-header"><div><h2 id="keyboard-config-title">Computer keyboard configuration</h2><p data-map-status aria-live="polite">Click a piano key, then press the computer key you want for it.</p></div><button class="keyboard-config-close" type="button" aria-label="Close keyboard configuration" data-keyboard-config-close>' + icon('close') + '</button></header>' +
          '<div class="keyboard-config-layout">' + mappingBoard('bass', 'Bass staff · Left hand') + mappingBoard('treble', 'Treble staff · Right hand') + '</div>' +
          '<footer class="keyboard-config-footer"><button class="keyboard-config-reset" type="button" data-map-reset>Reset to default</button><button class="keyboard-config-done" type="button" data-keyboard-config-close>Done</button></footer>' +
        '</section>' +
      '</div>');
    document.body.appendChild(panel);

    function saved(key, fallback) {
      try {
        var value = localStorage.getItem('piano-pogo-' + key);
        return value === null ? fallback : value === 'true';
      } catch (err) { return fallback; }
    }
    function save(key, value) {
      try { localStorage.setItem('piano-pogo-' + key, String(value)); } catch (err) {}
    }
    function savedNumber(key, fallback) {
      try {
        var value = Number(localStorage.getItem('piano-pogo-' + key));
        return isFinite(value) && localStorage.getItem('piano-pogo-' + key) !== null
          ? Math.max(0, Math.min(100, value))
          : fallback;
      } catch (err) { return fallback; }
    }
    var audioModule = import('./audio.js?v=10');
    var volumeControls = {};
    Array.prototype.forEach.call(panel.querySelectorAll('[data-volume]'), function (slider) {
      var kind = slider.getAttribute('data-volume');
      var key = kind === 'piano' ? 'volume-piano' : 'volume-voice';
      var fallback = kind === 'piano' ? 80 : 55;
      var previousKey = key + '-previous';
      var value = savedNumber(key, fallback);
      var previous = value > 0 ? value : savedNumber(previousKey, fallback);
      var numberInput = panel.querySelector('[data-volume-number="' + kind + '"]');
      var toggle = panel.querySelector('[data-volume-toggle="' + kind + '"]');
      var label = kind === 'piano' ? 'Piano notes' : 'Spoken letter audio';
      function updateVolume(raw, persist) {
        var next = Number(raw);
        if (!isFinite(next)) return;
        next = Math.max(0, Math.min(100, Math.round(next)));
        slider.value = String(next);
        numberInput.value = String(next);
        slider.style.setProperty('--range-value', next + '%');
        var iconName = next === 0 ? 'volumeMute' : next <= 50 ? 'volumeLow' : 'volumeHigh';
        toggle.innerHTML = icon(iconName);
        toggle.classList.toggle('is-muted', next === 0);
        toggle.setAttribute('aria-label', (next === 0 ? 'Unmute ' : 'Mute ') + label);
        toggle.title = (next === 0 ? 'Unmute ' : 'Mute ') + label;
        toggle.setAttribute('aria-pressed', next === 0 ? 'true' : 'false');
        if (persist) save(key, next);
        if (next > 0) {
          previous = next;
          if (persist) save(previousKey, next);
        }
        audioModule.then(function (mod) {
          if (kind === 'piano') mod.setPianoVolume(next);
          else mod.setVoiceVolume(next);
        });
      }
      updateVolume(value, false);
      slider.addEventListener('input', function () {
        updateVolume(slider.value, true);
      });
      numberInput.addEventListener('input', function () {
        if (numberInput.value !== '') updateVolume(numberInput.value, true);
      });
      numberInput.addEventListener('change', function () {
        updateVolume(numberInput.value, true);
      });
      toggle.addEventListener('click', function () {
        if (Number(slider.value) > 0) {
          previous = Number(slider.value);
          save(previousKey, previous);
          updateVolume(0, true);
        } else {
          updateVolume(savedNumber(previousKey, fallback) || fallback, true);
        }
      });
      volumeControls[kind] = {
        set: updateVolume,
        disable: function (disabled) {
          slider.disabled = disabled;
          numberInput.disabled = disabled;
          toggle.disabled = disabled;
        }
      };
    });
    var voiceSelect = panel.querySelector('[data-voice-select]');
    if (voiceSelect) {
      audioModule.then(function (mod) {
        function escapeHtml(text) {
          return String(text).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
          });
        }
        // "Microsoft Aria Online (Natural) - English (United States)" -> "Aria",
        // "Google UK English Female" -> "UK English Female".
        function voiceTitle(name) {
          return name
            .replace(/\s+-\s+.*$/, '')
            .replace(/^(Microsoft|Google)\s+/i, '')
            .replace(/\s*\(Natural\)/i, '')
            .replace(/\s+Online$/i, '')
            .replace(/\s*\(.*$/, '')
            .trim()
            .replace(/(^|\s)(\S)/g, function (match, space, first) {
              return space + first.toUpperCase();
            }) || name;
        }
        function optionHtml(voice) {
          return '<option value="' + escapeHtml(voice.name) + '">' + escapeHtml(voice.title) + '</option>';
        }
        function fillVoices() {
          var voices = mod.listVoices();
          var counts = {};
          voices.forEach(function (v) {
            v.title = voiceTitle(v.name);
            counts[v.title] = (counts[v.title] || 0) + 1;
          });
          // Same short name twice (e.g. two "Daniel"s): tell them apart by region.
          voices.forEach(function (v) {
            if (counts[v.title] > 1) v.title += ' (' + v.lang + ')';
          });
          var english = voices.filter(function (v) { return v.english; });
          var other = voices.filter(function (v) { return !v.english; });
          voiceSelect.innerHTML =
            '<option value="">Automatic</option>' +
            (english.length ? '<optgroup label="English">' + english.map(optionHtml).join('') + '</optgroup>' : '') +
            (other.length ? '<optgroup label="Other languages">' + other.map(optionHtml).join('') + '</optgroup>' : '');
          var current = mod.getVoiceName();
          voiceSelect.value = voices.some(function (v) { return v.name === current; }) ? current : '';
        }
        fillVoices();
        mod.onVoicesChanged(fillVoices);
        voiceSelect.addEventListener('change', function () {
          mod.setVoiceName(voiceSelect.value);
          mod.previewVoice(voiceSelect.value);
        });
      });
    }
    Array.prototype.forEach.call(panel.querySelectorAll('[data-setting]'), function (button) {
      var key = button.getAttribute('data-setting');
      var update = function () {
        var on = saved(key, true);
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
        var voiceControl = volumeControls.voice;
        if (voiceControl) {
          voiceControl.set(on ? savedNumber('volume-voice', 55) : 0, false);
          voiceControl.disable(!on);
        }
        // No spoken letters = no voice to pick.
        var voiceRow = panel.querySelector('.settings-voice-row');
        if (voiceRow) voiceRow.classList.toggle('is-disabled', !on);
        if (voiceSelect) voiceSelect.disabled = !on;
        audioModule.then(function (mod) { mod.setSpokenLettersEnabled(on); });
      };
      update();
      button.addEventListener('click', function () {
        var on = !button.classList.contains('is-on');
        save(key, on);
        update();
      });
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-input]'), function (button) {
      button.addEventListener('click', function () {
        var value = button.getAttribute('data-input');
        save('input', value);
        Array.prototype.forEach.call(panel.querySelectorAll('[data-input]'), function (item) {
          item.classList.toggle('is-selected', item === button);
          item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
        });
        if (value === 'piano') detectMidi();
      });
    });
    var input = localStorage.getItem('piano-pogo-input') || 'computer';
    var selected = panel.querySelector('[data-input="' + input + '"]') || panel.querySelector('[data-input="computer"]');
    if (selected) {
      selected.classList.add('is-selected');
      selected.setAttribute('aria-pressed', 'true');
    }

    var midiStatus = panel.querySelector('[data-midi-status]');
    var midiConnection = panel.querySelector('[data-midi-connection]');
    var midiButton = panel.querySelector('[data-midi-detect]');
    var midiAccess = null;
    var midiNotes = {};
    var inputModule = null;
    function updateMidiInputs() {
      if (!midiAccess || !inputModule) return;
      var inputs = [];
      midiAccess.inputs.forEach(function (port) {
        if (port.state !== 'connected') return;
        inputs.push(port);
        port.onmidimessage = function (event) {
          var data = event.data;
          if (!data || (data[0] & 0xf0) !== 0x90 || data[2] === 0) return;
          var note = midiNotes[data[1]];
          if (note) inputModule.emit(note.id, 'midi');
        };
      });
      var connected = inputs.length > 0;
      midiStatus.textContent = connected ? 'Connected ' + (inputs[0].name || 'MIDI piano') : 'No piano connected';
      midiConnection.hidden = !connected;
      midiButton.textContent = connected ? 'Detect another piano' : 'Detect piano';
      panel.classList.toggle('has-midi', connected);
    }
    function detectMidi() {
      if (!navigator.requestMIDIAccess) {
        midiStatus.textContent = 'MIDI is not supported in this browser.';
        midiConnection.hidden = true;
        return;
      }
      midiStatus.textContent = 'Looking for a piano...';
      navigator.requestMIDIAccess().then(function (access) {
        midiAccess = access;
        return Promise.all([import('./notes.js'), import('./input.js?v=8')]);
      }).then(function (modules) {
        Object.keys(modules[0].NOTES).forEach(function (key) {
          var note = modules[0].NOTES[key];
          midiNotes[note.midi] = note;
        });
        inputModule = modules[1];
        midiAccess.onstatechange = updateMidiInputs;
        updateMidiInputs();
      }).catch(function () {
        midiStatus.textContent = 'MIDI access was not granted.';
        midiConnection.hidden = true;
      });
    }
    midiButton.addEventListener('click', detectMidi);
    var keyboardConfig = panel.querySelector('[data-keyboard-config]');
    var keyboardConfigButton = panel.querySelector('[data-keyboard-config-open]');
    var keyboardConfigStatus = panel.querySelector('[data-map-status]');
    var currentKeyMap = null;
    var pendingMapNote = null;
    function renderKeyMap() {
      if (!currentKeyMap) return;
      Array.prototype.forEach.call(keyboardConfig.querySelectorAll('[data-map-note]'), function (button) {
        var noteId = button.getAttribute('data-map-note');
        var assignedKey = currentKeyMap[noteId] || '';
        var label = assignedKey === ' ' ? 'Space' : assignedKey ? assignedKey.toUpperCase() : '—';
        button.querySelector('[data-map-label]').textContent = label;
        button.classList.toggle('is-listening', noteId === pendingMapNote);
        button.setAttribute('aria-label', 'Assign ' + noteId.replace('_', ' ') + (assignedKey ? ', currently ' + label : ', unassigned'));
      });
    }
    function closeKeyboardConfig() {
      keyboardConfig.classList.remove('is-open');
      keyboardConfig.setAttribute('aria-hidden', 'true');
      pendingMapNote = null;
      renderKeyMap();
      keyboardConfigButton.focus();
    }
    function openKeyboardConfig() {
      import('./input.js?v=8').then(function (mod) {
        inputModule = mod;
        currentKeyMap = inputModule.getKeyMap();
        renderKeyMap();
        keyboardConfigStatus.textContent = 'Click a piano key, then press the computer key you want for it.';
        keyboardConfig.classList.add('is-open');
        keyboardConfig.setAttribute('aria-hidden', 'false');
        keyboardConfig.querySelector('.keyboard-config-close').focus();
      });
    }
    keyboardConfigButton.addEventListener('click', openKeyboardConfig);
    keyboardConfig.addEventListener('click', function (event) {
      var mapKey = event.target.closest('[data-map-note]');
      if (!mapKey) return;
      pendingMapNote = mapKey.getAttribute('data-map-note');
      renderKeyMap();
      var parts = pendingMapNote.split('_');
      var noteName = mapKey.querySelector('.key-mapping-note').textContent;
      keyboardConfigStatus.textContent = 'Press a computer key for ' + parts[0] + ' staff ' + noteName + '. Backspace clears it.';
    });
    keyboardConfig.addEventListener('keydown', function (event) {
      if (!keyboardConfig.classList.contains('is-open')) return;
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        closeKeyboardConfig();
        return;
      }
      if (!pendingMapNote || event.key === 'Tab') return;
      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        currentKeyMap[pendingMapNote] = '';
        currentKeyMap = inputModule.setKeyMap(currentKeyMap);
        pendingMapNote = null;
        keyboardConfigStatus.textContent = 'Key assignment cleared.';
        renderKeyMap();
        return;
      }
      if (event.ctrlKey || event.altKey || event.metaKey || event.key.length !== 1) {
        event.preventDefault();
        keyboardConfigStatus.textContent = 'Use a letter, number, punctuation, or Space key.';
        return;
      }
      event.preventDefault();
      var pressed = event.key.toLowerCase();
      Object.keys(currentKeyMap).forEach(function (noteId) {
        if (noteId !== pendingMapNote && currentKeyMap[noteId] === pressed) currentKeyMap[noteId] = '';
      });
      currentKeyMap[pendingMapNote] = pressed;
      currentKeyMap = inputModule.setKeyMap(currentKeyMap);
      pendingMapNote = null;
      keyboardConfigStatus.textContent = 'Key assigned. Select another piano key or choose Done.';
      renderKeyMap();
    });
    panel.querySelector('[data-map-reset]').addEventListener('click', function () {
      currentKeyMap = inputModule.resetKeyMap();
      pendingMapNote = null;
      keyboardConfigStatus.textContent = 'Default key assignments restored.';
      renderKeyMap();
    });
    Array.prototype.forEach.call(keyboardConfig.querySelectorAll('[data-keyboard-config-close]'), function (button) {
      button.addEventListener('click', closeKeyboardConfig);
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-settings-close]'), function (button) {
      button.addEventListener('click', function () { setSettingsOpen(false); });
    });
    return panel;
  }

  function setSettingsOpen(open) {
    var panel = ensureSettingsPanel();
    panel.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    // Lets pages react (games pause when Settings opens).
    document.dispatchEvent(new CustomEvent('pogo:settings', { detail: { open: open } }));
  }

  function enhance(mount) {
    var bar = mount.querySelector('.topbar');
    var btn = mount.querySelector('.nav-toggle');
    if (!bar || mount.dataset.navReady === '1') return;
    mount.dataset.navReady = '1';
    mount.dataset.navEpoch = String(Date.now());
    hoistNav(mount);
    ensureNavSky(mount);

    var nav = mount.querySelector('.main-nav');
    if (nav && !nav.classList.contains('is-lesson')) {
      mainNavHtml = nav.innerHTML;
    } else if (!mainNavHtml) {
      fetch('/assets/nav.html?v=6')
        .then(function (res) { return res.text(); })
        .then(function (html) {
          var wrap = document.createElement('div');
          wrap.innerHTML = html;
          var menu = wrap.querySelector('.main-nav');
          if (menu) mainNavHtml = menu.innerHTML;
        });
    }

    ensureMenuSettings(mount);

    var dest = destFromPath(location.pathname) || { kind: 'page', key: mount.getAttribute('data-active') };
    setActive(mount, dest.key);
    setBrandTarget(mount, dest);

    function isOpen() {
      return bar.classList.contains('is-open');
    }

    function setOpen(open) {
      bar.classList.toggle('is-open', open);
      if (btn) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      }
    }

    if (btn) {
      btn.addEventListener('click', function (event) {
        event.stopPropagation();
        setOpen(!isOpen());
      });
    }

    document.addEventListener('click', function (event) {
      if (!bar.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setOpen(false);
    });

    // Drop tab labels (icons only) when the full row would push the
    // account buttons past the bar's right padding.
    function fitNav() {
      bar.classList.remove('is-compact');
      var menu = bar.querySelector('.main-nav');
      var account = bar.querySelector('.account-nav');
      if (!menu || !account || menu.classList.contains('is-lesson')) return;
      if (getComputedStyle(menu).position === 'absolute') return;
      var limit = bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight);
      if (account.getBoundingClientRect().right > limit + 0.5) bar.classList.add('is-compact');
    }
    var fitQueued = false;
    function queueFit() {
      if (fitQueued) return;
      fitQueued = true;
      requestAnimationFrame(function () {
        fitQueued = false;
        fitNav();
      });
    }
    fitNav();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFit);

    window.addEventListener('resize', function () {
      if (window.matchMedia('(min-width: 993px)').matches) setOpen(false);
      queueFit();
    });

    function go(url, opts) {
      var push = !opts || opts.push !== false;
      var nextUrl = new URL(url, location.origin);
      var nextDest = destFromPath(nextUrl.pathname);
      if (!nextDest) {
        location.href = nextUrl.href;
        return;
      }

      var currentDest = destFromPath(location.pathname);
      if (
        push &&
        currentDest &&
        nextDest.kind === currentDest.kind &&
        nextDest.key === currentDest.key &&
        nextDest.id === currentDest.id &&
        nextUrl.pathname.replace(/\/+$/, '') === location.pathname.replace(/\/+$/, '')
      ) {
        setOpen(false);
        return;
      }

      if (navigating) return;
      navigating = true;

      // no-cache: always check with the server, so a page cached from an
      // earlier deploy can't pull in that deploy's CSS next to today's JS.
      fetch(nextUrl.pathname, { credentials: 'same-origin', cache: 'no-cache' })
        .then(function (res) {
          if (!res.ok) throw new Error('nav fetch');
          return res.text();
        })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var incoming = doc.getElementById('page-root');
          var currentRoot = document.getElementById('page-root');
          if (!incoming || !currentRoot) {
            location.href = nextUrl.href;
            return;
          }

          ensureStyles(doc, nextUrl.href);
          if (nextDest.kind !== 'lesson' && nextDest.kind !== 'game') restoreMainNav(mount);
          currentRoot.replaceWith(document.importNode(incoming, true));

          var screen = document.querySelector('.app-screen');
          var nextScreen = doc.querySelector('.app-screen');
          if (screen && nextScreen) screen.className = nextScreen.className;

          document.title = doc.title;
          setActive(mount, nextDest.key);
          setBrandTarget(mount, nextDest);
          setOpen(false);
          fitNav();
          if (push) history.pushState({ page: nextDest.key, lesson: nextDest.id || null }, '', nextUrl.pathname);
          window.scrollTo(0, 0);
          activatePage(nextDest);
        })
        .catch(function () {
          location.href = nextUrl.href;
        })
        .then(function () {
          navigating = false;
        });
    }

    window.pogoNavigate = function (url) {
      go(url, { push: true });
    };

    document.addEventListener('click', function (event) {
      if (event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var link = event.target.closest('a[href]');
      if (!link || link.target && link.target !== '_self') return;
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#') return;
      if (link.classList.contains('settings') || link.classList.contains('menu-settings')) {
        event.preventDefault();
        setOpen(false);
        setSettingsOpen(true);
        return;
      }
      var nextUrl = new URL(href, location.origin);
      if (nextUrl.origin !== location.origin) return;
      if (!destFromPath(nextUrl.pathname)) return;
      event.preventDefault();
      go(href, { push: true });
    });

    window.addEventListener('popstate', function () {
      go(location.href, { push: false });
    });

    history.replaceState({ page: dest.key, lesson: dest.id || null }, '', location.href);
    activatePage(dest);
  }

  function ensureAppBg() {
    if (document.querySelector('.app-bg')) return;
    var bg = document.createElement('div');
    bg.className = 'app-bg';
    bg.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(bg, document.body.firstChild);
  }

  function init() {
    ensureAppBg();
    var mount = document.getElementById('nav-mount');
    if (!mount) return;
    if (mount.querySelector('.topbar')) {
      enhance(mount);
      return;
    }

    fetch('/assets/nav.html?v=6')
      .then(function (res) { return res.text(); })
      .then(function (html) {
        mount.innerHTML = html;
        enhance(mount);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
