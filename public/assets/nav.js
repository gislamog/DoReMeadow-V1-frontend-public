(function () {
  var mount = document.getElementById('nav-mount');
  if (!mount) return;

  fetch('/piano-pogo/assets/nav.html?v=3')
    .then(function (res) { return res.text(); })
    .then(function (html) {
      mount.innerHTML = html;

      var current = mount.getAttribute('data-active');
      if (current) {
        var link = mount.querySelector('a[data-nav="' + current + '"]');
        if (link) {
          link.classList.add('active');
          link.setAttribute('aria-current', 'page');
        }
      }

      var bar = mount.querySelector('.topbar');
      var btn = mount.querySelector('.nav-toggle');
      if (!bar || !btn) return;

      function isOpen() {
        return bar.classList.contains('is-open');
      }

      function setOpen(open) {
        bar.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      }

      btn.addEventListener('click', function (event) {
        event.stopPropagation();
        setOpen(!isOpen());
      });

      document.addEventListener('click', function (event) {
        if (!bar.contains(event.target)) setOpen(false);
      });

      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') setOpen(false);
      });

      window.addEventListener('resize', function () {
        if (window.matchMedia('(min-width: 1051px)').matches) setOpen(false);
      });
    });
})();
