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

  function destFromPath(pathname) {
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
  }

  function activatePage(dest) {
    if (coveMod && typeof coveMod.teardown === 'function' && (!dest || dest.key !== 'home')) {
      coveMod.teardown();
      coveMod = null;
    }
    if (dest && dest.kind === 'lesson') {
      import('./lesson.js?v=71').then(function (mod) {
        lessonMod = mod;
        if (mod && typeof mod.boot === 'function') mod.boot();
      });
      return;
    }
    if (lessonMod && typeof lessonMod.teardown === 'function') lessonMod.teardown();
    if (dest && dest.key === 'learn') {
      import('./learn.js?v=23').then(function (mod) {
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

    var dest = destFromPath(location.pathname) || { kind: 'page', key: mount.getAttribute('data-active') };
    setActive(mount, dest.key);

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

    window.addEventListener('resize', function () {
      if (window.matchMedia('(min-width: 1051px)').matches) setOpen(false);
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

      fetch(nextUrl.pathname, { credentials: 'same-origin' })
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
          if (nextDest.kind !== 'lesson') restoreMainNav(mount);
          currentRoot.replaceWith(document.importNode(incoming, true));

          var screen = document.querySelector('.app-screen');
          var nextScreen = doc.querySelector('.app-screen');
          if (screen && nextScreen) screen.className = nextScreen.className;

          document.title = doc.title;
          setActive(mount, nextDest.key);
          setOpen(false);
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
